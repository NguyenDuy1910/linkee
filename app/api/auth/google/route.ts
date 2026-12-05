import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { authPage, cleanRef, flashError, parseIntent, startBinding } from "@/app/api/social/flow";
import { signState } from "@/lib/crypto";
import { getCurrentUser } from "@/lib/data/session";
import { isGoogleConfigured } from "@/lib/env";
import { googleAuthorizeUrl } from "@/lib/social/google";

/** "Continue with Google" (Sign up / Log in): `?intent=signup|login&ref=<username>` → Google's account chooser. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const intent = parseIntent(params.get("intent"));
  const ref = cleanRef(params.get("ref"));
  if (await getCurrentUser()) redirect("/dashboard/my-page");
  if (!isGoogleConfigured()) {
    await flashError("Google sign-in isn't available", "It isn't configured on this server. Use email instead.");
    redirect(authPage(intent, ref));
  }
  const { secret, bind } = await startBinding("google");
  redirect(googleAuthorizeUrl(signState({ userId: "", provider: "google", intent, ref, bind }), secret));
}
