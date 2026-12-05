import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { authPage, cleanRef, EXPIRED_LINK, flashError, parseIntent, safeNext, takeBinding } from "@/app/api/social/flow";
import { verifyState } from "@/lib/crypto";
import { signInWithProvider, type InstagramLogin } from "@/lib/data/accounts";
import { activateInstagram, connectionLimitMessage, saveInstagramConnections } from "@/lib/data/connections";
import { completeSignIn, getCurrentUser } from "@/lib/data/session";
import { setFlash } from "@/lib/flash";
import { COMMENTS_SCOPE, exchangeCodeForToken, fetchInstagramProfile, inspectToken, listAssignedInstagramAccounts } from "@/lib/social/instagram";
import { describeMetaError } from "@/lib/social/meta";

/**
 * Instagram API with Unified Login (Facebook Login for Business) redirects here. The signed state
 * says which flow started it:
 * - sign-in (`userId: ""`): log in to / create the Linkee account behind the shared Instagram accounts;
 * - connect (`userId` = signed-in user): connect or reconnect the shared accounts, then back to `next`.
 * Never logs tokens.
 */
export async function GET(request: NextRequest) {
  redirect(await handle(request));
}

const NO_ACCOUNT =
  "No Instagram account was shared. Try again and pick your Instagram professional account (Business or Creator).";

async function handle(request: NextRequest): Promise<string> {
  const params = request.nextUrl.searchParams;
  const state = verifyState(params.get("state"), "instagram");
  const cancelled = params.get("error") === "access_denied" || params.get("error_reason") === "user_denied";

  // ── Sign-in ──
  if (state?.userId === "") {
    const intent = parseIntent(state.intent);
    const ref = cleanRef(state.ref);
    const back = authPage(intent, ref);
    const bound = await takeBinding("instagram", state.bind);
    if (cancelled) {
      await setFlash({ title: "Instagram sign-in was cancelled. Nothing was created." });
      return back;
    }
    if (!bound) {
      await flashError("Couldn't continue with Instagram", EXPIRED_LINK);
      return back;
    }
    const login = await exchange(params.get("code"));
    if (!login.ok) {
      await flashError("Couldn't continue with Instagram", login.error);
      return back;
    }
    const r = await signInWithProvider("INSTAGRAM", login.accounts, { ref });
    if (!r.ok) {
      await flashError("Couldn't continue with Instagram", r.error);
      return back;
    }
    await activateAll(r.data.socialAccountIds ?? [], login);
    return completeSignIn(r.data.user, { isNew: r.data.isNew, provider: intent === "signup" ? "Instagram" : undefined });
  }

  const user = await getCurrentUser();
  if (!user) {
    if (cancelled) await setFlash({ title: "Instagram sign-in was cancelled. Nothing was created." });
    else await flashError("Couldn't continue with Instagram", EXPIRED_LINK);
    return "/login";
  }
  const next = safeNext(state?.next);
  if (cancelled) {
    await setFlash({ title: "Instagram connection was cancelled. Nothing was connected." });
    return next;
  }
  if (!state || state.userId !== user.id) {
    await flashError("Couldn't connect Instagram", EXPIRED_LINK);
    return next;
  }
  const login = await exchange(params.get("code"));
  if (!login.ok) {
    await flashError("Couldn't connect Instagram", login.error);
    return next;
  }
  const saved = await saveInstagramConnections(user.id, login.accounts);
  if (!saved.ok) {
    await flashError("Couldn't connect Instagram", saved.error);
    return next;
  }
  await activateAll(saved.data.ids, login);
  const { added, reconnected, overLimit } = saved.data;
  const notes = [
    login.canReadComments ? "New comments will show up in Comments." : "Comment access wasn't granted, so Comments stays empty. Reconnect and allow “Manage comments”.",
    overLimit ? `${overLimit === 1 ? "1 more account wasn't" : `${overLimit} more accounts weren't`} connected. ${await connectionLimitMessage(user.plan)}` : "",
  ];
  await setFlash({
    title: added > 1 ? `${added} Instagram accounts connected` : added ? "Instagram connected" : reconnected > 1 ? "Instagram accounts reconnected" : "Instagram reconnected",
    description: notes.filter(Boolean).join(" "),
    tone: login.canReadComments && !overLimit ? "success" : "default",
  });
  return next;
}

type Exchanged = { ok: true; accounts: InstagramLogin[]; accessToken: string; canReadComments: boolean } | { ok: false; error: string };

/** Code → system user token → its permissions and the Instagram accounts it was granted for. */
async function exchange(rawCode: string | null): Promise<Exchanged> {
  const code = rawCode?.replace(/#_$/, "");
  if (!code) return { ok: false, error: "Instagram didn't finish the authorization. Please try again." };
  try {
    const accessToken = await exchangeCodeForToken(code);
    const [{ scopes, expiresAt }, igUserIds] = await Promise.all([inspectToken(accessToken), listAssignedInstagramAccounts(accessToken)]);
    if (!igUserIds.length) return { ok: false, error: NO_ACCOUNT };
    const profiles = await Promise.all(igUserIds.map((id) => fetchInstagramProfile(id, accessToken)));
    const canReadComments = scopes.length === 0 || scopes.includes(COMMENTS_SCOPE);
    const statusMessage = canReadComments ? null : "Comment access wasn't granted. Reconnect and allow “Manage comments” to use Comments.";
    return {
      ok: true,
      accessToken,
      canReadComments,
      accounts: profiles.map((p) => ({
        igUserId: p.userId,
        username: p.username,
        name: p.name,
        bio: p.biography,
        profilePictureUrl: p.profilePictureUrl,
        scopes,
        accessToken,
        tokenExpiresAt: expiresAt,
        statusMessage,
      })),
    };
  } catch (err) {
    console.warn(`[instagram] OAuth exchange failed: ${err instanceof Error ? err.message : err}`);
    return { ok: false, error: describeMetaError(err) };
  }
}

/** Webhook subscription + first sync for every account the login (re)connected. */
async function activateAll(socialAccountIds: string[], login: { accessToken: string; canReadComments: boolean }): Promise<void> {
  for (const id of socialAccountIds) await activateInstagram(id, login.accessToken, login.canReadComments);
}
