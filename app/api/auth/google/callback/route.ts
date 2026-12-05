import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { authPage, cleanRef, EXPIRED_LINK, flashError, parseIntent, takeBinding, type SignInIntent } from "@/app/api/social/flow";
import { verifyState } from "@/lib/crypto";
import { signInWithProvider } from "@/lib/data/accounts";
import { completeSignIn } from "@/lib/data/session";
import { setFlash } from "@/lib/flash";
import { exchangeGoogleCode, GoogleAuthError, type GoogleClaims } from "@/lib/social/google";

/** Google redirects here after the account chooser. Signs in (or creates the account), then onboarding / My Page. */
export async function GET(request: NextRequest) {
  redirect(await handle(request));
}

/** Returns the path to go to; problems are reported with a flash toast. */
async function handle(request: NextRequest): Promise<string> {
  const params = request.nextUrl.searchParams;
  const state = verifyState(params.get("state"), "google");
  const intent: SignInIntent = parseIntent(state?.intent);
  const ref = cleanRef(state?.ref);
  const back = authPage(intent, ref);
  const verifier = await takeBinding("google", state?.bind);

  if (params.get("error") === "access_denied") {
    await setFlash({ title: "Google sign-in was cancelled. Nothing was created." });
    return back;
  }
  if (!state || state.userId !== "" || !verifier) {
    await flashError("Couldn't continue with Google", EXPIRED_LINK);
    return back;
  }
  const code = params.get("code");
  if (params.get("error") || !code) {
    await flashError("Couldn't continue with Google", "Google didn't finish the sign-in. Please try again.");
    return back;
  }

  let claims: GoogleClaims;
  try {
    claims = await exchangeGoogleCode(code, verifier);
  } catch (err) {
    console.warn(`[google] sign-in failed: ${err instanceof Error ? err.message : err}`);
    await flashError("Couldn't continue with Google", err instanceof GoogleAuthError ? err.message : "Please try again.");
    return back;
  }
  if (!claims.email || !claims.emailVerified) {
    await flashError("Couldn't continue with Google", "This Google account has no verified email. Use another account or sign up with email.");
    return back;
  }

  const r = await signInWithProvider("GOOGLE", { sub: claims.sub, email: claims.email, name: claims.name }, { ref });
  if (!r.ok) {
    await flashError("Couldn't continue with Google", r.error);
    return back;
  }
  // "You already have an account, so Google logged you in" only makes sense when they meant to sign up.
  return completeSignIn(r.data.user, { isNew: r.data.isNew, provider: intent === "signup" ? "Google" : undefined });
}
