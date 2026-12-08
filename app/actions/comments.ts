"use server";

import { refresh } from "next/cache";
import * as comments from "@/lib/data/comments";
import type { ReplyMode } from "@/lib/data/comment-rules";
import { requireUser } from "@/lib/data/session";
import type { Category, Convo, Result } from "@/lib/data/types";

/** Comments screen Server Functions. Anything that changes who is waiting refreshes the page (and nav badge). */

export async function writeAiDraftAction(convoId: string): Promise<Result<{ text: string; left: number }>> {
  const user = await requireUser();
  return comments.writeAiDraft(user.id, convoId);
}

export async function saveReplyDraftAction(convoId: string, text: string, fromAi: boolean): Promise<Result> {
  const user = await requireUser();
  return comments.saveReplyDraft(user.id, convoId, text, fromAi);
}

/** Reply clicked on a comment in the thread: the box answers that comment from now on. */
export async function setReplyTargetAction(convoId: string, commentId: string): Promise<Result<Convo>> {
  const user = await requireUser();
  return comments.setReplyTarget(user.id, convoId, commentId);
}

/** Sends the reply box's words: `via` "public" = Post (under the comment), "dm" = DM. */
export async function sendReplyAction(input: { convoId: string; via: ReplyMode; text: string; fromAi: boolean }): Promise<Result<Convo>> {
  const user = await requireUser();
  const opts = { fromAi: input.fromAi };
  const res =
    input.via === "dm"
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
  for (const item of items) await comments.saveReplyDraft(user.id, item.convoId, item.text, item.fromAi);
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
