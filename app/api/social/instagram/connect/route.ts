import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { authPage, cleanRef, flashError, parseIntent, safeNext, startBinding } from "@/app/api/social/flow";
import { signState } from "@/lib/crypto";
import { connectionLimit, connectionLimitMessage, listConnections } from "@/lib/data/connections";
import { getCurrentUser } from "@/lib/data/session";
import { isInstagramConfigured } from "@/lib/env";
import { instagramAuthorizeUrl } from "@/lib/social/instagram";

/**
 * Starts Instagram API with Unified Login (Facebook Login for Business with INSTAGRAM_CONFIG_ID).
 * - `?next=<path>` (signed in): Connect / Reconnect Instagram, then back to `next`.
 * - `?intent=signup|login&ref=<username>` (signed out): "Continue with Instagram" sign-in.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const user = await getCurrentUser();

  if (params.has("intent")) {
    const intent = parseIntent(params.get("intent"));
    const ref = cleanRef(params.get("ref"));
    if (user) redirect("/dashboard/my-page");
    if (!isInstagramConfigured()) {
      await flashError("Instagram sign-in isn't available", "It isn't configured on this server. Use email instead.");
      redirect(authPage(intent, ref));
    }
    const { bind } = await startBinding("instagram");
    redirect(instagramAuthorizeUrl(signState({ userId: "", provider: "instagram", intent, ref, bind })));
  }

  if (!user) redirect("/login");
  const next = safeNext(params.get("next"));
  if (!isInstagramConfigured()) {
    await flashError("Couldn't connect Instagram", "Instagram isn't configured on this server yet.");
    redirect(next);
  }
  // Reconnecting Instagram accounts doesn't add any; the callback enforces the exact limit.
  const connections = await listConnections(user.id);
  const mayBeReconnect = connections.some((c) => c.provider === "INSTAGRAM");
  if (!mayBeReconnect && connections.length >= (await connectionLimit(user))) {
    await flashError("Connection limit reached", await connectionLimitMessage(user.plan));
    redirect(next);
  }
  redirect(instagramAuthorizeUrl(signState({ userId: user.id, provider: "instagram", next })));
}
