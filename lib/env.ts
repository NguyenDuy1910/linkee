import "server-only";
import { z } from "zod";

const optional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

const schema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  AUTH_SECRET: z.string().min(16, "AUTH_SECRET must be at least 16 characters"),
  /** Public base URL (no trailing slash). Used for OAuth redirects and media URLs. */
  APP_URL: z
    .url()
    .default("http://localhost:3000")
    .transform((v) => v.replace(/\/+$/, "")),
  /** base64-encoded 32-byte key for AES-256-GCM token encryption */
  TOKEN_ENCRYPTION_KEY: z.string().min(1, "TOKEN_ENCRYPTION_KEY is required"),
  /** S3-compatible object storage for uploads (RustFS). Path-style addressing. */
  S3_ENDPOINT: z.url("S3_ENDPOINT is required (e.g. http://localhost:9002)"),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().min(1).default("linkee"),
  S3_ACCESS_KEY_ID: z.string().min(1, "S3_ACCESS_KEY_ID is required"),
  S3_SECRET_ACCESS_KEY: z.string().min(1, "S3_SECRET_ACCESS_KEY is required"),

  /** Google sign-in (OAuth client of type "Web application"). Hidden when unset. */
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  /** Facebook Login for Business configuration of Instagram API with Unified Login (uses META_APP_ID/SECRET). */
  INSTAGRAM_CONFIG_ID: optional,
  /** Where "Upgrade" CTAs point (mailto: or a billing page). Hidden when unset. */
  UPGRADE_URL: optional,
  META_APP_ID: optional,
  META_APP_SECRET: optional,
  META_GRAPH_VERSION: z.string().default("v26.0"),
  META_WEBHOOK_VERIFY_TOKEN: optional,

  OPENAI_API_KEY: optional,
  OPENAI_MODEL: z.string().default("gpt-5.6-luna"),
  OPENAI_MAX_TOKENS: z.coerce.number().int().min(16).max(1000).default(120),
  /** "none" disables reasoning tokens (cheapest). Empty string omits the parameter. */
  OPENAI_REASONING_EFFORT: z.string().default("none"),
  OPENAI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(15000),

  /** Run the Postgres-backed job worker inside the Next.js server process. */
  WORKER_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Validated server environment. Throws a readable error listing every invalid variable. */
export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}\nSee .env.example.`);
  }
  cached = parsed.data;
  return cached;
}

export function isGoogleConfigured() {
  const e = env();
  return Boolean(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET);
}

export function isInstagramConfigured() {
  const e = env();
  return Boolean(e.META_APP_ID && e.META_APP_SECRET && e.INSTAGRAM_CONFIG_ID);
}

export function isFacebookConfigured() {
  const e = env();
  return Boolean(e.META_APP_ID && e.META_APP_SECRET);
}

export function isAiConfigured() {
  return Boolean(env().OPENAI_API_KEY);
}

/** Meta only fetches media from public HTTPS URLs. */
export function isPublicHttpsAppUrl() {
  const url = new URL(env().APP_URL);
  return url.protocol === "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1";
}
