"use server";

import { refresh } from "next/cache";
import * as comments from "@/lib/data/comments";
import type { ReplyMode } from "@/lib/data/comment-rules";
import { requireUser } from "@/lib/data/session";
import type { Category, Convo, Result } from "@/lib/data/types";

/** Comments screen Server Functions. Anything that changes who is waiting refreshes the page (and nav badge). */

export async function writeAiDraftAction(convoId: string, mode: ReplyMode): Promise<Result<{ text: string; left: number }>> {
  const user = await requireUser();
  return comments.writeAiDraft(user.id, convoId, mode);
}

export async function saveReplyDraftAction(convoId: string, mode: ReplyMode, text: string, fromAi: boolean): Promise<Result> {
  const user = await requireUser();
  return comments.saveReplyDraft(user.id, convoId, mode, text, fromAi);
}

export async function sendReplyAction(input: { convoId: string; mode: ReplyMode; text: string; fromAi: boolean; retry?: boolean }): Promise<Result<Convo>> {
  const user = await requireUser();
  const opts = { fromAi: input.fromAi };
  const res = input.retry
    ? await comments.retryReply(user.id, input.convoId, input.mode, input.text, opts)
    : input.mode === "dm"
      ? await comments.sendDm(user.id, input.convoId, input.text, opts)
      : await comments.postReply(user.id, input.convoId, input.text, opts);
  // Also on failure: Instagram may have asked for Reconnect, which the page shows.
  refresh();
  return res;
}

export async function skipAction(convoId: string): Promise<Result> {
  const user = await requireUser();
  const res = await comments.skip(user.id, convoId);
  if (res.ok) refresh();
  return res;
}

export async function unskipAction(convoId: string): Promise<Result> {
  const user = await requireUser();
  const res = await comments.unskip(user.id, convoId);
  if (res.ok) refresh();
  return res;
}

export async function setCategoryAction(convoId: string, category: Category, byYou = true): Promise<Result> {
  const user = await requireUser();
  const res = await comments.setCategory(user.id, convoId, category, byYou);
  if (res.ok) refresh();
  return res;
}

/** Saves the visible drafts first (typing is saved debounced), then posts them one by one. */
export async function postAllAction(
  postId: string,
  items: { convoId: string; text: string; fromAi: boolean }[],
): Promise<Result<comments.PostAllItem[]>> {
  const user = await requireUser();
  for (const item of items) await comments.saveReplyDraft(user.id, item.convoId, "public", item.text, item.fromAi);
  const res = await comments.postAll(user.id, postId, items.map((i) => i.convoId));
  refresh();
  return res;
}

export async function checkForNewCommentsAction(): Promise<Result<{ count: number; postId: string | null; caption: string | null }>> {
  const user = await requireUser();
  const res = await comments.checkForNewComments(user.id);
  if (!res.ok || res.data.count) refresh();
  return res;
}
