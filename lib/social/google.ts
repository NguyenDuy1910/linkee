import "server-only";
import { z } from "zod";
import { pkceChallenge } from "@/lib/crypto";
import { env } from "@/lib/env";

/**
 * "Continue with Google": OpenID Connect authorization code flow with PKCE. The ID token comes
 * straight from Google's token endpoint over TLS (server to server), so its claims are checked
 * (issuer, audience, expiry) without re-verifying the signature, as Google's OIDC guide allows.
 */

const AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ISSUERS = ["accounts.google.com", "https://accounts.google.com"];

export function googleRedirectUri(): string {
  return `${env().APP_URL}/api/auth/google/callback`;
}

export function googleAuthorizeUrl(state: string, codeVerifier: string): string {
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set("client_id", env().GOOGLE_CLIENT_ID ?? "");
  url.searchParams.set("redirect_uri", googleRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", pkceChallenge(codeVerifier));
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export class GoogleAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleAuthError";
  }
}

const tokenResponse = z.object({ id_token: z.string().min(1) });

const claimsSchema = z.object({
  iss: z.string(),
  aud: z.union([z.string(), z.array(z.string())]),
  exp: z.number(),
  sub: z.string().min(1),
  email: z.string().optional(),
  email_verified: z.union([z.boolean(), z.enum(["true", "false"])]).optional(),
  name: z.string().optional(),
});

export interface GoogleClaims {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

/** Exchanges the authorization code (with the PKCE verifier) and returns the ID token's claims. Never logs tokens. */
export async function exchangeGoogleCode(code: string, codeVerifier: string): Promise<GoogleClaims> {
  const e = env();
  let res: Response;
  try {
    res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: e.GOOGLE_CLIENT_ID ?? "",
        client_secret: e.GOOGLE_CLIENT_SECRET ?? "",
        redirect_uri: googleRedirectUri(),
        grant_type: "authorization_code",
        code_verifier: codeVerifier,
      }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch {
    throw new GoogleAuthError("Couldn't reach Google. Please try again.");
  }
  const json: unknown = await res.json().catch(() => null);
  const parsed = tokenResponse.safeParse(json);
  if (!res.ok || !parsed.success) {
    const reason = json && typeof json === "object" && "error_description" in json ? String(json.error_description) : `HTTP ${res.status}`;
    throw new GoogleAuthError(`Google didn't accept the sign-in (${reason}).`);
  }

  const payload = parsed.data.id_token.split(".")[1];
  let raw: unknown;
  try {
    raw = JSON.parse(Buffer.from(payload ?? "", "base64url").toString("utf8"));
  } catch {
    throw new GoogleAuthError("Google returned an unreadable sign-in.");
  }
  const claims = claimsSchema.safeParse(raw);
  if (!claims.success) throw new GoogleAuthError("Google returned an unexpected sign-in.");
  const c = claims.data;
  const audiences = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (!ISSUERS.includes(c.iss) || !audiences.includes(e.GOOGLE_CLIENT_ID ?? "") || c.exp * 1000 < Date.now()) {
    throw new GoogleAuthError("Google returned a sign-in for another app or one that expired.");
  }
  return {
    sub: c.sub,
    email: c.email ?? "",
    emailVerified: c.email_verified === true || c.email_verified === "true",
    name: c.name?.trim() ?? "",
  };
}
