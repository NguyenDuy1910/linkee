import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * Pure helpers for Instagram webhooks: signature verification and tolerant parsers that normalize
 * comment and message notifications. No DB or network access. Accepts both payload styles: Business
 * Login for Instagram (`value.id`, text always present) and the Facebook Login for Business objects
 * that Instagram API with Unified Login receives (`value.comment_id`, text only when the comment has
 * text, ad fields on `media`).
 */

/**
 * Verifies `X-Hub-Signature-256: sha256=<hex>` against every configured app secret
 * (constant-time). Returns true when any secret produces a matching HMAC of the raw body.
 */
export function verifyMetaSignature(
  rawBody: string | Buffer,
  header: string | null | undefined,
  secrets: ReadonlyArray<string | null | undefined>,
): boolean {
  if (!header) return false;
  const match = /^sha256=([0-9a-f]{64})$/i.exec(header.trim());
  if (!match) return false;
  const given = Buffer.from(match[1].toLowerCase(), "hex");
  let valid = false;
  for (const secret of secrets) {
    if (!secret) continue;
    const expected = createHmac("sha256", secret).update(rawBody).digest();
    // Check every secret so timing does not reveal which one matched.
    if (timingSafeEqual(expected, given)) valid = true;
  }
  return valid;
}

export type CommentField = "comments" | "live_comments";

export interface InstagramCommentEvent {
  /** Instagram professional account that received the comment (`entry.id`). */
  igAccountId: string;
  field: CommentField;
  commentId: string;
  text: string;
  fromId: string | null;
  fromUsername: string | null;
  mediaId: string;
  mediaProductType: string | null;
  parentId: string | null;
  /** When Meta generated the notification (`entry.time`), or receipt time if absent. */
  occurredAt: Date;
}

/** Graph IDs are strings, but tolerate numeric IDs from hand-made test payloads. */
const id = z.union([z.string().trim().min(1), z.number().int().nonnegative().transform(String)]);

const commentValue = z
  .object({
    id: id.optional(),
    comment_id: id.optional(),
    text: z.string().default(""),
    parent_id: id.optional(),
    media_id: id.optional(),
    from: z.object({ id: id.optional(), username: z.string().optional() }).optional(),
    media: z.object({ id: id.optional(), media_product_type: z.string().optional() }).optional(),
  })
  .transform((v, ctx) => {
    const commentId = v.id ?? v.comment_id;
    const mediaId = v.media?.id ?? v.media_id;
    if (!commentId || !mediaId) {
      ctx.addIssue({ code: "custom", message: "comment id and media id are required" });
      return z.NEVER;
    }
    return { ...v, commentId, mediaId };
  });

const change = z.object({ field: z.string(), value: z.unknown() });

const entrySchema = z.object({
  id,
  /** Unix seconds (tolerate milliseconds). */
  time: z.number().positive().optional(),
  changes: z.array(z.unknown()).optional(),
  field: z.string().optional(),
  value: z.unknown().optional(),
  messaging: z.array(z.unknown()).optional(),
});

const payloadSchema = z.object({
  object: z.string().optional(),
  entry: z.array(z.unknown()).default([]),
});

const toDate = (time: number) => new Date(time > 1e12 ? time : time * 1000);

/** Valid entries of `instagram` webhook payloads (empty for other objects and garbage). Docs samples wrap payloads in an array. */
function entries(json: unknown): z.infer<typeof entrySchema>[] {
  return (Array.isArray(json) ? json : [json]).flatMap((raw) => {
    const payload = payloadSchema.safeParse(raw);
    if (!payload.success) return [];
    if (payload.data.object !== undefined && payload.data.object !== "instagram") return [];
    return payload.data.entry.flatMap((rawEntry) => {
      const entry = entrySchema.safeParse(rawEntry);
      return entry.success ? [entry.data] : [];
    });
  });
}

/** Normalizes a webhook payload into comment events; ignores other objects/fields and malformed items. */
export function parseInstagramWebhook(json: unknown, now: Date = new Date()): InstagramCommentEvent[] {
  const events: InstagramCommentEvent[] = [];
  for (const entry of entries(json)) {
    const { id: igAccountId, time } = entry;
    const occurredAt = time ? toDate(time) : now;

    // Standard shape: entry.changes[]; some docs samples put field/value on the entry itself.
    const changes = entry.changes ?? (entry.field ? [{ field: entry.field, value: entry.value }] : []);
    for (const rawChange of changes) {
      const parsedChange = change.safeParse(rawChange);
      if (!parsedChange.success) continue;
      const { field } = parsedChange.data;
      if (field !== "comments" && field !== "live_comments") continue;
      const value = commentValue.safeParse(parsedChange.data.value);
      if (!value.success) continue;
      const v = value.data;
      events.push({
        igAccountId,
        field,
        commentId: v.commentId,
        text: v.text,
        fromId: v.from?.id ?? null,
        fromUsername: v.from?.username ?? null,
        mediaId: v.mediaId,
        mediaProductType: v.media?.media_product_type ?? null,
        parentId: v.parent_id ?? null,
        occurredAt,
      });
    }
  }
  return events;
}

export interface InstagramMessageEvent {
  /** Instagram professional account in the conversation (`entry.id`). */
  igAccountId: string;
  /** The person's Instagram-scoped ID (IGSID). */
  senderId: string;
  messageId: string;
  text: string;
  sentAt: Date;
}

const messagingItem = z.object({
  sender: z.object({ id }),
  recipient: z.object({ id }).optional(),
  timestamp: z.number().positive().optional(),
  message: z
    .object({
      mid: id.optional(),
      text: z.string().optional(),
      is_echo: z.boolean().optional(),
      is_self: z.boolean().optional(),
      is_deleted: z.boolean().optional(),
      is_unsupported: z.boolean().optional(),
    })
    .optional(),
});

/**
 * Incoming text DMs from people (`messaging[].message`). Echoes of messages the account sent,
 * self/test messages, deletions, reactions and attachment-only messages are ignored.
 */
export function parseInstagramMessages(json: unknown, now: Date = new Date()): InstagramMessageEvent[] {
  const events: InstagramMessageEvent[] = [];
  for (const entry of entries(json)) {
    for (const raw of entry.messaging ?? []) {
      const item = messagingItem.safeParse(raw);
      if (!item.success) continue;
      const { sender, timestamp, message } = item.data;
      if (!message?.mid || message.is_echo || message.is_self || message.is_deleted || message.is_unsupported) continue;
      if (sender.id === entry.id) continue;
      const text = message.text?.trim();
      if (!text) continue;
      events.push({
        igAccountId: entry.id,
        senderId: sender.id,
        messageId: message.mid,
        text,
        sentAt: timestamp ? toDate(timestamp) : entry.time ? toDate(entry.time) : now,
      });
    }
  }
  return events;
}
