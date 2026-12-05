"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/data/session";
import {
  deleteAutomation,
  restoreAutomation,
  saveAutomation,
  saveReplyStyle,
  setAutoReply,
  setAutomationOn,
  type AutomationInput,
} from "@/lib/data/automations";
import type { Automation, ReplyStyle, Result } from "@/lib/data/types";

async function done<T>(result: Promise<Result<T>>): Promise<Result<T>> {
  const r = await result;
  if (r.ok) refresh();
  return r;
}

export async function saveAutomationAction(input: AutomationInput): Promise<Result<Automation>> {
  const user = await requireUser();
  return done(saveAutomation(user.id, input));
}

export async function deleteAutomationAction(automationId: string): Promise<Result<Automation>> {
  const user = await requireUser();
  return done(deleteAutomation(user.id, automationId));
}

export async function restoreAutomationAction(automationId: string): Promise<Result> {
  const user = await requireUser();
  return done(restoreAutomation(user.id, automationId));
}

export async function setAutomationOnAction(automationId: string, on: boolean): Promise<Result<Automation>> {
  const user = await requireUser();
  return done(setAutomationOn(user.id, automationId, on));
}

export async function setAutoReplyAction(on: boolean): Promise<Result<boolean>> {
  const user = await requireUser();
  return done(setAutoReply(user.id, on));
}

export async function saveReplyStyleAction(style: ReplyStyle): Promise<Result<ReplyStyle>> {
  const user = await requireUser();
  return done(saveReplyStyle(user.id, style));
}
