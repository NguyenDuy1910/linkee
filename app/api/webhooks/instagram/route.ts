import type { NextRequest } from "next/server";
import { safeEqual } from "@/lib/crypto";
import { ingestInstagramComment, ingestInstagramMessage } from "@/lib/data/comments";
import { env } from "@/lib/env";
import { parseInstagramMessages, parseInstagramWebhook, verifyMetaSignature } from "@/lib/social/instagram-webhook";

/** Meta webhook verification handshake. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const expected = env().META_WEBHOOK_VERIFY_TOKEN;
  const token = params.get("hub.verify_token") ?? "";
  const challenge = params.get("hub.challenge") ?? "";
  if (params.get("hub.mode") === "subscribe" && expected && safeEqual(token, expected) && challenge) {
    return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new Response("Forbidden", { status: 403 });
}

/**
 * Comment and message notifications. Signature-checked, idempotent (stored ids are skipped) and
 * fast: only database writes happen here; Instagram/AI calls run later in the job worker. If any
 * write fails the response is 500, so Meta delivers the batch again (it retries for up to 36h) and
 * nothing is lost; what was already stored is skipped on the retry.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!verifyMetaSignature(raw, request.headers.get("x-hub-signature-256"), [env().META_APP_SECRET])) {
    return new Response("Invalid signature", { status: 401 });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  let failed = 0;
  for (const ev of parseInstagramWebhook(json)) {
    // Live comments belong to a broadcast, not a post in Comments.
    if (ev.field !== "comments") continue;
    try {
      await ingestInstagramComment(ev);
    } catch (err) {
      failed += 1;
      console.error(`[webhook] failed to store comment ${ev.commentId}: ${err instanceof Error ? err.message : err}`);
    }
  }
  for (const ev of parseInstagramMessages(json)) {
    try {
      await ingestInstagramMessage(ev);
    } catch (err) {
      failed += 1;
      console.error(`[webhook] failed to store message ${ev.messageId}: ${err instanceof Error ? err.message : err}`);
    }
  }
  return failed ? new Response("Retry later", { status: 500 }) : new Response("OK", { status: 200 });
}
