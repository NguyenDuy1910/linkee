import "server-only";
import { setTimeout as sleep } from "node:timers/promises";
import { z } from "zod";
import { aiModel } from "@/lib/data/settings";
import { env } from "@/lib/env";

/**
 * OpenAI Chat Completions over `fetch` (no SDK). GPT-5 family models take `max_completion_tokens`,
 * only the default temperature, and `reasoning_effort` ("none" = no reasoning tokens, cheapest).
 */
const ENDPOINT = "https://api.openai.com/v1/chat/completions";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatCompletionResult {
  content: string;
  /** Model that served the request (a dated snapshot of the configured one). */
  model: string;
  promptTokens: number | null;
  completionTokens: number | null;
  /** OpenAI doesn't report a price per request. */
  costUsd: number | null;
  latencyMs: number;
}

export class AiError extends Error {
  constructor(
    message: string,
    /** HTTP status; 0 for network failures and timeouts. */
    readonly status: number,
    readonly kind: "auth" | "credits" | "rate_limit" | "timeout" | "network" | "upstream" | "bad_request" | "empty",
    /** Usage numbers when the provider charged for a request that produced no usable reply. */
    readonly usage?: { model: string; promptTokens: number | null; completionTokens: number | null; costUsd: number | null },
  ) {
    super(message);
    this.name = "AiError";
  }

  /** Worth retrying later (rate limit, provider outage, timeout, network). */
  get isTransient(): boolean {
    return this.kind === "rate_limit" || this.kind === "timeout" || this.kind === "network" || this.kind === "upstream";
  }
}

const responseSchema = z.object({
  model: z.string().optional(),
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullish(),
        message: z.object({ content: z.string().nullish(), refusal: z.string().nullish() }).optional(),
      }),
    )
    .default([]),
  usage: z.object({ prompt_tokens: z.number().optional(), completion_tokens: z.number().optional() }).optional(),
});

/**
 * Non-streaming chat completion with a timeout and one retry for transient failures. `model`
 * defaults to the one in Admin › Settings (else OPENAI_MODEL).
 */
export async function chatCompletion(opts: { messages: ChatMessage[]; maxTokens?: number; model?: string }): Promise<ChatCompletionResult> {
  const e = env();
  if (!e.OPENAI_API_KEY) throw new AiError("AI replies are not configured (OPENAI_API_KEY is missing).", 0, "auth");

  const model = opts.model ?? (await aiModel());
  const effort = e.OPENAI_REASONING_EFFORT.trim();
  const body = JSON.stringify({
    model,
    messages: opts.messages,
    max_completion_tokens: opts.maxTokens ?? e.OPENAI_MAX_TOKENS,
    ...(effort ? { reasoning_effort: effort } : {}),
    // Comments are other people's words: don't keep them on OpenAI's side.
    store: false,
  });

  const started = Date.now();
  let lastError: AiError | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await attemptOnce(body, e.OPENAI_API_KEY, e.OPENAI_TIMEOUT_MS, model, started);
    } catch (err) {
      if (!(err instanceof AiError)) throw err;
      lastError = err;
      // Timeouts are not retried: a second full wait would exceed what a person will sit through.
      const retryable = err.kind === "rate_limit" || err.kind === "upstream" || err.kind === "network";
      if (!retryable || attempt === 1) throw err;
      await sleep(err.kind === "rate_limit" ? 2_000 : 800);
    }
  }
  throw lastError ?? new AiError("The AI request failed", 0, "network");
}

async function attemptOnce(body: string, apiKey: string, timeoutMs: number, configuredModel: string, started: number): Promise<ChatCompletionResult> {
  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (err) {
    if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
      throw new AiError(`The AI took longer than ${Math.round(timeoutMs / 1000)}s to respond. Try again.`, 0, "timeout");
    }
    throw new AiError("Could not reach the AI provider. Check your connection and try again.", 0, "network");
  }

  const text = await res.text().catch(() => "");
  const json = parseJson(text);
  if (!res.ok) throw httpError(res.status, extractError(json));

  const parsed = responseSchema.safeParse(json);
  if (!parsed.success) throw new AiError("The AI returned an unexpected response.", 502, "upstream");
  const data = parsed.data;
  const usage = {
    model: data.model ?? configuredModel,
    promptTokens: data.usage?.prompt_tokens ?? null,
    completionTokens: data.usage?.completion_tokens ?? null,
    costUsd: null,
  };
  const choice = data.choices[0];
  const content = (choice?.message?.content ?? "").trim();
  if (!content) {
    const reason = choice?.message?.refusal ? " (it refused)" : choice?.finish_reason === "length" ? " (it ran out of tokens)" : "";
    throw new AiError(`The AI returned an empty reply${reason}.`, 200, "empty", usage);
  }
  return { content, ...usage, latencyMs: Date.now() - started };
}

function httpError(status: number, error: { message: string; code: string | null } | null): AiError {
  const detail = error?.message ? ` (${error.message})` : "";
  if (status === 401 || status === 403) return new AiError(`OpenAI rejected the API key. Check OPENAI_API_KEY${detail}.`, status, "auth");
  // 429 is both "slow down" and "out of quota"; only the first is worth retrying.
  if (status === 429 && error?.code === "insufficient_quota")
    return new AiError("The OpenAI account is out of credits. Add credits to keep AI replies running.", status, "credits");
  if (status === 429) return new AiError("The AI provider is busy (rate limited). Try again in a minute.", status, "rate_limit");
  if (status === 408) return new AiError("The AI took too long to respond. Try again.", status, "timeout");
  if (status >= 500) return new AiError(`The AI provider is temporarily unavailable${detail}.`, status, "upstream");
  return new AiError(`The AI request was rejected${detail || ` (HTTP ${status})`}.`, status, "bad_request");
}

function parseJson(text: string): unknown {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

const errorBody = z.object({ error: z.object({ message: z.string().optional(), code: z.string().nullish() }) });

function extractError(json: unknown): { message: string; code: string | null } | null {
  const parsed = errorBody.safeParse(json);
  if (!parsed.success) return null;
  return { message: (parsed.data.error.message ?? "").slice(0, 300), code: parsed.data.error.code ?? null };
}
