"use server";

import { refresh } from "next/cache";
import * as admin from "@/lib/data/admin";
import { fail, ok } from "@/lib/data/access";
import { requireAdmin } from "@/lib/data/session";
import type { PromptKind, PromptProvider } from "@/lib/ai/prompt-defaults";
import { savePrompt } from "@/lib/data/prompts";
import { saveAppSettings, type AppSettingsValues, type SettingsInput } from "@/lib/data/settings";
import type { Plan, Result } from "@/lib/data/types";

/** Admin Server Functions. Each one checks `requireAdmin()` (404 for anyone else), then refreshes the admin page on success. */

function refreshOn<T extends Result<unknown>>(res: T): T {
  if (res.ok) refresh();
  return res;
}

export async function setPlanAction(userId: string, plan: Plan): Promise<Result> {
  await requireAdmin();
  return refreshOn(await admin.setPlan(userId, plan));
}

export async function setAdminAction(userId: string, on: boolean): Promise<Result> {
  const me = await requireAdmin();
  return refreshOn(await admin.setAdmin(userId, on, me.id));
}

export async function lockUserAction(userId: string): Promise<Result> {
  const me = await requireAdmin();
  return refreshOn(await admin.lockUser(userId, me.id));
}

export async function unlockUserAction(userId: string): Promise<Result> {
  await requireAdmin();
  return refreshOn(await admin.unlockUser(userId));
}

export async function endSessionsAction(userId: string): Promise<Result<{ ended: number }>> {
  const me = await requireAdmin();
  return refreshOn(await admin.endSessions(userId, me.id));
}

/** Admin › Users › New page. Returns the new account's id (the caller opens its editor). */
export async function createPageAction(input: { name: string; username: string }): Promise<Result<{ id: string }>> {
  await requireAdmin();
  return refreshOn(await admin.createPage(input));
}

/** Admin › Users › Give access: an email (claimed with Google) or an @instagram handle. */
export async function giveAccessAction(userId: string, value: string): Promise<Result<{ access: string }>> {
  await requireAdmin();
  return refreshOn(await admin.giveAccess(userId, value));
}

export async function retryJobAction(jobId: string): Promise<Result> {
  await requireAdmin();
  return refreshOn(await admin.retryJob(jobId));
}

export async function retryFailedJobsAction(): Promise<Result<{ retried: number }>> {
  await requireAdmin();
  return refreshOn(await admin.retryFailedJobs());
}

export async function saveSettingsAction(input: SettingsInput): Promise<Result<AppSettingsValues>> {
  const me = await requireAdmin();
  const res = await saveAppSettings(input, me.id);
  if (!res.ok) return fail("Check the highlighted fields.", res.errors as Record<string, string>);
  refresh();
  return ok(res.settings);
}

/** Saves one AI prompt; the default text (or "") resets it to the default. */
export async function savePromptAction(provider: PromptProvider, kind: PromptKind, instructions: string): Promise<Result> {
  const me = await requireAdmin();
  const res = await savePrompt(provider, kind, instructions, me.id);
  if (!res.ok) return fail(res.error);
  refresh();
  return ok(null);
}
