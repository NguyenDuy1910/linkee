import "server-only";
import { DEFAULT_PROMPTS, PROMPT_KINDS, PROMPT_MAX, PROMPT_PROVIDERS, type PromptKind, type PromptProvider } from "@/lib/ai/prompt-defaults";
import { db } from "@/lib/db";

/**
 * Admin › Prompts: the instructions behind each AI call, per provider. A missing row means the
 * built-in default. Read through a short in-process cache (AI calls happen often); saving clears it.
 */

export interface PromptEntry {
  provider: PromptProvider;
  kind: PromptKind;
  instructions: string;
  defaultInstructions: string;
  /** True when no admin edit is stored (the default is in use). */
  isDefault: boolean;
  updatedAt: string | null;
}

const TTL_MS = 10_000;
let cached: { at: number; rows: Map<string, { instructions: string; updatedAt: Date }> } | null = null;
const key = (p: PromptProvider, k: PromptKind) => `${p}:${k}`;

async function stored() {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.rows;
  const rows = await db.aiPrompt.findMany();
  cached = { at: Date.now(), rows: new Map(rows.map((r) => [key(r.provider, r.kind), { instructions: r.instructions, updatedAt: r.updatedAt }])) };
  return cached.rows;
}

/** The instructions in use for one AI call. */
export async function promptInstructions(provider: PromptProvider, kind: PromptKind): Promise<string> {
  return (await stored()).get(key(provider, kind))?.instructions ?? DEFAULT_PROMPTS[provider][kind];
}

/** Every provider × kind with what's in use and the default (Admin › Prompts). */
export async function listPrompts(): Promise<PromptEntry[]> {
  const rows = await stored();
  return PROMPT_PROVIDERS.flatMap((p) =>
    PROMPT_KINDS.map((k) => {
      const row = rows.get(key(p.id, k.id));
      const def = DEFAULT_PROMPTS[p.id][k.id];
      return { provider: p.id, kind: k.id, instructions: row?.instructions ?? def, defaultInstructions: def, isDefault: !row, updatedAt: row?.updatedAt.toISOString() ?? null };
    }),
  );
}

const isProvider = (v: unknown): v is PromptProvider => PROMPT_PROVIDERS.some((p) => p.id === v);
const isKind = (v: unknown): v is PromptKind => PROMPT_KINDS.some((k) => k.id === v);

/**
 * Saves one prompt. Text equal to the default (or empty) removes the edit, so the default — and any
 * future improvement to it — applies again.
 */
export async function savePrompt(provider: PromptProvider, kind: PromptKind, instructions: string, byUserId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isProvider(provider) || !isKind(kind)) return { ok: false, error: "Unknown prompt." };
  const text = typeof instructions === "string" ? instructions.replace(/\r\n/g, "\n").trim() : "";
  if (text.length > PROMPT_MAX) return { ok: false, error: `Keep it under ${PROMPT_MAX.toLocaleString("en-US")} characters.` };
  if (!text || text === DEFAULT_PROMPTS[provider][kind]) {
    await db.aiPrompt.deleteMany({ where: { provider, kind } });
  } else {
    await db.aiPrompt.upsert({
      where: { provider_kind: { provider, kind } },
      create: { provider, kind, instructions: text, updatedById: byUserId },
      update: { instructions: text, updatedById: byUserId },
    });
  }
  cached = null;
  return { ok: true };
}
