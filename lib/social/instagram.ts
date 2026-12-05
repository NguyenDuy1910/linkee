import "server-only";
import { z } from "zod";
import { env } from "@/lib/env";
import { MetaApiError, metaRequest } from "@/lib/social/meta";

/**
 * Instagram API with Unified Login (Facebook Login for Business with the INSTAGRAM_CONFIG_ID
 * configuration, graph.facebook.com). The dialog issues a Business Integration System User access
 * token for the Instagram professional accounts the person picked; with our configuration it never
 * expires. `/me` is that system user, so every call names the Instagram account ID.
 * Tokens are never logged.
 */

/** Permissions come from the Unified Login configuration; the dialog takes no `scope`. */
export const COMMENTS_SCOPE = "instagram_manage_comments";

export const PROFESSIONAL_ACCOUNT_HELP_URL = "https://help.instagram.com/502981923235522";

function graph(path: string): string {
  return `https://graph.facebook.com/${env().META_GRAPH_VERSION}${path}`;
}

export function instagramRedirectUri(): string {
  return `${env().APP_URL}/api/social/instagram/callback`;
}

export function instagramAuthorizeUrl(state: string): string {
  const e = env();
  const url = new URL(`https://www.facebook.com/${e.META_GRAPH_VERSION}/dialog/oauth`);
  url.searchParams.set("client_id", e.META_APP_ID ?? "");
  url.searchParams.set("config_id", e.INSTAGRAM_CONFIG_ID ?? "");
  url.searchParams.set("redirect_uri", instagramRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("override_default_response_type", "true");
  // Without it, anyone already logged in to Facebook in that browser goes straight on as that
  // account and never sees "Log in with Instagram".
  url.searchParams.set("prompt", "login");
  url.searchParams.set("state", state);
  return url.toString();
}

/** Graph IDs are strings, but tolerate numeric IDs. */
const idField = z.union([z.string().min(1), z.number().transform(String)]);

/** Exchanges the OAuth `code` for the system user access token (no long-lived exchange step). */
export async function exchangeCodeForToken(code: string): Promise<string> {
  const e = env();
  const res = await metaRequest<{ access_token?: unknown }>(graph("/oauth/access_token"), {
    params: { client_id: e.META_APP_ID, client_secret: e.META_APP_SECRET, redirect_uri: instagramRedirectUri(), code },
    // A code works once; a retried exchange would fail with "code has been used".
    retries: 0,
  });
  if (typeof res.access_token !== "string" || !res.access_token) throw new MetaApiError("Meta returned an unexpected token response", 502);
  return res.access_token;
}

const debugTokenSchema = z.object({
  data: z.object({
    scopes: z.array(z.string()).default([]),
    /** Unix seconds; 0 = never expires. */
    expires_at: z.number().optional(),
  }),
});

/** Granted permissions and expiry of a token (`debug_token` with the app access token). `expiresAt` null = never. */
export async function inspectToken(token: string): Promise<{ scopes: string[]; expiresAt: Date | null }> {
  const e = env();
  const res = await metaRequest<unknown>(graph("/debug_token"), {
    params: { input_token: token, access_token: `${e.META_APP_ID}|${e.META_APP_SECRET}` },
  });
  const parsed = debugTokenSchema.safeParse(res);
  if (!parsed.success) throw new MetaApiError("Meta returned an unexpected token debug response", 502);
  const { scopes, expires_at: expiresAt } = parsed.data.data;
  return { scopes, expiresAt: expiresAt ? new Date(expiresAt * 1000) : null };
}

const assignedAccountsSchema = z.object({
  data: z.array(z.object({ id: idField })),
  paging: z.object({ next: z.string().optional() }).optional(),
});

/** IDs of the Instagram professional accounts the token was granted for (picked in the dialog). */
export async function listAssignedInstagramAccounts(accessToken: string): Promise<string[]> {
  const ids: string[] = [];
  let next: string | undefined = graph("/me/assigned_instagram_accounts");
  // Bounded pagination; nobody shares more than a few hundred accounts.
  for (let i = 0; next && i < 5; i++) {
    const parsed = assignedAccountsSchema.safeParse(await metaRequest<unknown>(next, { accessToken }));
    if (!parsed.success) throw new MetaApiError("Instagram returned an unexpected account list", 502);
    for (const { id } of parsed.data.data) if (!ids.includes(id)) ids.push(id);
    next = parsed.data.paging?.next;
  }
  return ids;
}

export interface InstagramProfile {
  /** Instagram professional account ID; equals webhook `entry.id`. */
  userId: string;
  username: string;
  name: string | null;
  biography: string;
  profilePictureUrl: string | null;
}

const profileSchema = z.object({
  id: idField,
  username: z.string(),
  name: z.string().optional(),
  biography: z.string().optional(),
  profile_picture_url: z.string().optional(),
});

export async function fetchInstagramProfile(igUserId: string, accessToken: string): Promise<InstagramProfile> {
  const res = await metaRequest<unknown>(graph(`/${encodeURIComponent(igUserId)}`), {
    accessToken,
    params: { fields: "id,username,name,profile_picture_url,biography" },
  });
  const parsed = profileSchema.safeParse(res);
  if (!parsed.success) throw new MetaApiError("Instagram returned an unexpected profile response", 502);
  return {
    userId: parsed.data.id,
    username: parsed.data.username,
    name: parsed.data.name?.trim() || null,
    biography: parsed.data.biography ?? "",
    profilePictureUrl: parsed.data.profile_picture_url ?? null,
  };
}

export interface InstagramMedia {
  id: string;
  caption: string | null;
  mediaType: string | null;
  /** Image for photos/carousels, cover frame for videos. */
  thumbnailUrl: string | null;
  permalink: string | null;
  timestamp: string | null;
}

const MEDIA_FIELDS = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp";

const mediaItemSchema = z.object({
  id: idField,
  caption: z.string().optional(),
  media_type: z.string().optional(),
  media_url: z.string().optional(),
  thumbnail_url: z.string().optional(),
  permalink: z.string().optional(),
  timestamp: z.string().optional(),
});

function toMedia(m: z.infer<typeof mediaItemSchema>): InstagramMedia {
  return {
    id: m.id,
    caption: m.caption ?? null,
    mediaType: m.media_type ?? null,
    thumbnailUrl: (m.media_type === "VIDEO" ? m.thumbnail_url : (m.media_url ?? m.thumbnail_url)) ?? null,
    permalink: m.permalink ?? null,
    timestamp: m.timestamp ?? null,
  };
}

const MEDIA_PAGE_SIZE = 50;

const mediaPageSchema = z.object({
  data: z.array(mediaItemSchema),
  paging: z.object({ next: z.string().optional(), cursors: z.object({ after: z.string().optional() }).optional() }).optional(),
});

/** The account's posts, newest first, up to `limit` (follows Graph paging). */
export async function listRecentMedia(igUserId: string, accessToken: string, limit = 10): Promise<InstagramMedia[]> {
  const media: InstagramMedia[] = [];
  let after: string | undefined;
  while (media.length < limit) {
    const res = await metaRequest<unknown>(graph(`/${encodeURIComponent(igUserId)}/media`), {
      accessToken,
      params: { fields: MEDIA_FIELDS, limit: Math.min(MEDIA_PAGE_SIZE, limit - media.length), after },
    });
    const parsed = mediaPageSchema.safeParse(res);
    if (!parsed.success) throw new MetaApiError("Instagram returned an unexpected media response", 502);
    media.push(...parsed.data.data.map(toMedia));
    after = parsed.data.paging?.next ? parsed.data.paging.cursors?.after : undefined;
    if (!after || !parsed.data.data.length) break;
  }
  return media.slice(0, limit);
}

/** One media object (caption, cover image, permalink) — for posts first seen through a comment webhook. */
export async function getMedia(mediaId: string, accessToken: string): Promise<InstagramMedia> {
  const res = await metaRequest<unknown>(graph(`/${encodeURIComponent(mediaId)}`), { accessToken, params: { fields: MEDIA_FIELDS } });
  const parsed = mediaItemSchema.safeParse(res);
  if (!parsed.success) throw new MetaApiError("Instagram returned an unexpected media response", 502);
  return toMedia(parsed.data);
}

export interface InstagramApiComment {
  id: string;
  text: string;
  timestamp: string | null;
  username: string | null;
  fromId: string | null;
  /** Set for replies inside a comment thread. */
  parentId: string | null;
}

const apiComment = z.object({
  id: idField,
  text: z.string().default(""),
  timestamp: z.string().optional(),
  username: z.string().optional(),
  from: z.object({ id: idField.optional(), username: z.string().optional() }).optional(),
  parent_id: idField.optional(),
});

const commentListSchema = z.object({
  data: z.array(apiComment.extend({ replies: z.object({ data: z.array(apiComment) }).optional() })),
});

const toComment = (c: z.infer<typeof apiComment>, parentId: string | null): InstagramApiComment => ({
  id: c.id,
  text: c.text,
  timestamp: c.timestamp ?? null,
  username: c.username ?? c.from?.username ?? null,
  fromId: c.from?.id ?? null,
  parentId: c.parent_id ?? parentId,
});

/** Top-level comments on a media object plus the replies in their threads (flattened, threads after their parent). */
export async function listMediaComments(mediaId: string, accessToken: string, limit = 50): Promise<InstagramApiComment[]> {
  const fields = "id,text,timestamp,username,from,parent_id";
  const res = await metaRequest<unknown>(graph(`/${encodeURIComponent(mediaId)}/comments`), {
    accessToken,
    params: { fields: `${fields},replies{${fields}}`, limit },
  });
  const parsed = commentListSchema.safeParse(res);
  if (!parsed.success) throw new MetaApiError("Instagram returned an unexpected comments response", 502);
  return parsed.data.data.flatMap((c) => [toComment(c, null), ...(c.replies?.data ?? []).map((r) => toComment(r, c.id))]);
}

/** Publishes a public reply. POST without retries: a retried POST could post twice. */
export async function replyToComment(commentId: string, message: string, accessToken: string): Promise<{ id: string }> {
  const res = await metaRequest<{ id?: string | number }>(graph(`/${encodeURIComponent(commentId)}/replies`), {
    method: "POST",
    accessToken,
    params: { message },
    retries: 0,
  });
  if (res.id === undefined || res.id === "") throw new MetaApiError("Instagram did not confirm the reply", 502);
  return { id: String(res.id) };
}

const sendMessageResponse = z.object({ recipient_id: idField, message_id: idField });

/**
 * POST /<IG_ID>/messages. Graph accepts object parameters as JSON strings in a form body.
 * No retries: a retried POST could deliver the message twice.
 */
async function postMessage(igUserId: string, recipient: Record<string, string>, text: string, accessToken: string) {
  const res = await metaRequest<unknown>(graph(`/${encodeURIComponent(igUserId)}/messages`), {
    method: "POST",
    accessToken,
    params: { recipient: JSON.stringify(recipient), message: JSON.stringify({ text }) },
    retries: 0,
  });
  const parsed = sendMessageResponse.safeParse(res);
  if (!parsed.success) throw new MetaApiError("Instagram did not confirm the message", 502);
  return { recipientId: parsed.data.recipient_id, messageId: parsed.data.message_id };
}

/**
 * Private Reply: one DM to the person who wrote `commentId`, within 7 days of the comment.
 * Returns the person's Instagram-scoped ID (for later DMs) and the message ID.
 */
export async function sendPrivateReply(
  igUserId: string,
  commentId: string,
  text: string,
  accessToken: string,
): Promise<{ recipientId: string; messageId: string }> {
  return postMessage(igUserId, { comment_id: commentId }, text, accessToken);
}

/** A DM to someone who messaged the account within the last 24 hours (standard messaging window). */
export async function sendDirectMessage(
  igUserId: string,
  recipientIgsid: string,
  text: string,
  accessToken: string,
): Promise<{ recipientId: string; messageId: string }> {
  return postMessage(igUserId, { id: recipientIgsid }, text, accessToken);
}

/**
 * Subscribes the app to comment and message webhooks for this account. Requires a Live app with
 * Advanced Access; failure is expected in development and reported as `false`.
 */
export async function subscribeToCommentWebhooks(igUserId: string, accessToken: string): Promise<{ subscribed: boolean; error?: string }> {
  try {
    const url = new URL(graph(`/${encodeURIComponent(igUserId)}/subscribed_apps`));
    url.searchParams.set("subscribed_fields", "comments,messages");
    const res = await metaRequest<{ success?: boolean }>(url.toString(), { method: "POST", accessToken });
    return { subscribed: res.success === true };
  } catch (err) {
    return { subscribed: false, error: err instanceof Error ? err.message : String(err) };
  }
}
