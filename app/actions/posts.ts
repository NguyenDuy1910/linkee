"use server";

import { refresh } from "next/cache";
import * as posts from "@/lib/data/posts";
import { requireUser } from "@/lib/data/session";
import type { Result } from "@/lib/data/types";

/** New post + post status Server Functions. */

export async function savePostDraftAction(input: posts.PostDraftInput): Promise<Result<{ savedAt: string }>> {
  const user = await requireUser();
  return posts.savePostDraft(user.id, input);
}

/** Creates the post; the client then opens it in Comments, where publishing progress shows. */
export async function publishPostAction(input: posts.PostDraftInput): Promise<Result<{ postId: string }>> {
  const user = await requireUser();
  return posts.publishPost(user.id, input);
}

export async function retryTargetAction(postId: string, connectionId: string): Promise<Result<{ network: string }>> {
  const user = await requireUser();
  const res = await posts.retryTarget(user.id, postId, connectionId);
  refresh();
  return res;
}

export async function markPublishedAction(postId: string, connectionId: string): Promise<Result> {
  const user = await requireUser();
  const res = await posts.markPublished(user.id, postId, connectionId);
  if (res.ok) refresh();
  return res;
}

export async function publishAgainAction(postId: string, connectionId: string): Promise<Result> {
  const user = await requireUser();
  const res = await posts.publishAgain(user.id, postId, connectionId);
  if (res.ok) refresh();
  return res;
}
