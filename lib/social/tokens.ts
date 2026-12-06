import "server-only";
import { decryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
import type { SocialAccount } from "@/lib/generated/prisma/client";
import { MetaApiError } from "@/lib/social/meta";

export class ReconnectRequiredError extends Error {
  constructor(readonly accountId: string, message = "This account needs to be reconnected.") {
    super(message);
    this.name = "ReconnectRequiredError";
  }
}

export async function markNeedsReconnect(accountId: string, message: string): Promise<void> {
  await db.socialAccount.update({
    where: { id: accountId },
    data: { status: "NEEDS_RECONNECT", statusMessage: message.slice(0, 500) },
  });
}

/**
 * Decrypted access token for API calls (server-only). Instagram (Unified Login system user) and
 * Facebook Page tokens don't expire, so there is nothing to refresh; a past `tokenExpiresAt`, an
 * auth error or a token that no longer decrypts (TOKEN_ENCRYPTION_KEY changed) means Reconnect.
 * Throws ReconnectRequiredError when the connection is unusable.
 */
export async function getAccessToken(account: SocialAccount): Promise<string> {
  if (account.status === "NEEDS_RECONNECT") throw new ReconnectRequiredError(account.id, account.statusMessage ?? undefined);
  if (account.tokenExpiresAt && account.tokenExpiresAt.getTime() <= Date.now()) {
    await markNeedsReconnect(account.id, "Access token expired. Reconnect to continue.");
    throw new ReconnectRequiredError(account.id, "Access token expired. Reconnect to continue.");
  }
  try {
    return decryptSecret(account.accessTokenEnc);
  } catch {
    const message = "This connection's saved token can't be read any more. Reconnect to continue.";
    console.warn(`[tokens] account ${account.id}: stored token doesn't decrypt (TOKEN_ENCRYPTION_KEY changed?)`);
    await markNeedsReconnect(account.id, message);
    throw new ReconnectRequiredError(account.id, message);
  }
}

/**
 * Call after a provider request fails: auth errors flip the account to NEEDS_RECONNECT so
 * the UI shows the Reconnect action. Re-throws nothing; returns whether reconnect is needed.
 */
export async function noteProviderError(accountId: string, err: unknown): Promise<boolean> {
  if (err instanceof ReconnectRequiredError) return true;
  if (err instanceof MetaApiError && err.isAuthError) {
    await markNeedsReconnect(accountId, err.message);
    return true;
  }
  return false;
}
