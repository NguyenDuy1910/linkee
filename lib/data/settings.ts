import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { env, isAiConfigured } from "@/lib/env";
import type { Plan } from "@/lib/generated/prisma/client";
import { PLANS, type Entitlements } from "@/lib/plans";

/**
 * Runtime settings (Admin › Settings), stored in the one `AppSettings` row. Read through a short
 * in-process cache so hot paths (AI quota checks, the worker) don't hit Postgres every call; saving
 * clears it, so the server that saved sees the change at once and others within `TTL_MS`.
 */

export interface AppSettingsValues {
  freeMaxConnections: number;
  proMaxConnections: number;
  proAiDraftsPerDay: number;
  proAutoRepliesPerDay: number;
  /** Where "Contact us to upgrade" goes; null = copy the contact email. */
  upgradeUrl: string | null;
  /** Master switch for AI drafts, Auto-reply and AI categories. */
  aiEnabled: boolean;
  /** OpenAI model override; null = OPENAI_MODEL from the env. */
  aiModel: string | null;
  signupsOpen: boolean;
  /** ISO time of the last save, or null when never saved. */
  updatedAt: string | null;
}

export const SETTINGS_DEFAULTS: AppSettingsValues = {
  freeMaxConnections: PLANS.FREE.maxSocialAccounts,
  proMaxConnections: PLANS.PRO.maxSocialAccounts,
  proAiDraftsPerDay: PLANS.PRO.aiSuggestionsPerDay,
  proAutoRepliesPerDay: PLANS.PRO.autoRepliesPerDay,
  upgradeUrl: null,
  aiEnabled: true,
  aiModel: null,
  signupsOpen: true,
  updatedAt: null,
};

const ROW_ID = "app";
const TTL_MS = 10_000;
let cached: { at: number; value: AppSettingsValues } | null = null;

export async function getAppSettings(): Promise<AppSettingsValues> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value;
  const row = await db.appSettings.findUnique({ where: { id: ROW_ID } });
  const value: AppSettingsValues = row
    ? {
        freeMaxConnections: row.freeMaxConnections,
        proMaxConnections: row.proMaxConnections,
        proAiDraftsPerDay: row.proAiDraftsPerDay,
        proAutoRepliesPerDay: row.proAutoRepliesPerDay,
        upgradeUrl: row.upgradeUrl,
        aiEnabled: row.aiEnabled,
        aiModel: row.aiModel,
        signupsOpen: row.signupsOpen,
        updatedAt: row.updatedAt.toISOString(),
      }
    : SETTINGS_DEFAULTS;
  cached = { at: Date.now(), value };
  return value;
}

const count = (max: number, min = 0) =>
  z.coerce
    .number({ error: "Enter a number" })
    .int("Use a whole number")
    .min(min, min ? `At least ${min}` : "Can't be negative")
    .max(max, `At most ${max.toLocaleString("en-US")}`);
const optionalText = (schema: z.ZodString) =>
  z
    .string()
    .trim()
    .transform((v) => v || null)
    .pipe(schema.nullable());

export const settingsInputSchema = z.object({
  freeMaxConnections: count(50, 1),
  proMaxConnections: count(50, 1),
  proAiDraftsPerDay: count(5000),
  proAutoRepliesPerDay: count(5000),
  upgradeUrl: optionalText(
    z
      .string()
      .max(500, "Keep the link under 500 characters")
      .regex(/^(https:\/\/|mailto:|tel:)\S+$/, "Use an https://, mailto: or tel: link"),
  ),
  aiEnabled: z.boolean(),
  aiModel: optionalText(
    z
      .string()
      .max(80)
      .regex(/^[\w.:-]+$/, "Model names use letters, numbers, dots, dashes and colons"),
  ),
  signupsOpen: z.boolean(),
});

export type SettingsInput = z.input<typeof settingsInputSchema>;

/** Validates and saves every setting; returns the saved values or the first problem per field. */
export async function saveAppSettings(
  input: SettingsInput,
  byUserId: string,
): Promise<{ ok: true; settings: AppSettingsValues } | { ok: false; errors: Partial<Record<keyof SettingsInput, string>> }> {
  const parsed = settingsInputSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Partial<Record<keyof SettingsInput, string>> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof SettingsInput;
      errors[key] ??= issue.message;
    }
    return { ok: false, errors };
  }
  const data = { ...parsed.data, updatedById: byUserId };
  await db.appSettings.upsert({ where: { id: ROW_ID }, create: { id: ROW_ID, ...data }, update: data });
  cached = null;
  return { ok: true, settings: await getAppSettings() };
}

/** Plan entitlements with the limits from Admin › Settings. */
export function plansFrom(s: AppSettingsValues): Record<Plan, Entitlements> {
  return {
    FREE: { ...PLANS.FREE, maxSocialAccounts: s.freeMaxConnections },
    PRO: {
      ...PLANS.PRO,
      maxSocialAccounts: s.proMaxConnections,
      aiSuggestionsPerDay: s.proAiDraftsPerDay,
      autoRepliesPerDay: s.proAutoRepliesPerDay,
    },
  };
}

export async function getPlans(): Promise<Record<Plan, Entitlements>> {
  return plansFrom(await getAppSettings());
}

export async function getEntitlements(plan: Plan): Promise<Entitlements> {
  return (await getPlans())[plan];
}

/** AI can run: the OpenAI key is set and the admin switch is on. */
export async function isAiAvailable(): Promise<boolean> {
  return isAiConfigured() && (await getAppSettings()).aiEnabled;
}

/** The OpenAI model in use: the admin override, else OPENAI_MODEL. */
export async function aiModel(): Promise<string> {
  return (await getAppSettings()).aiModel ?? env().OPENAI_MODEL;
}
