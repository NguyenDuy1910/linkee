import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { EXPIRED_LINK, flashError, safeNext } from "@/app/api/social/flow";
import { verifyState } from "@/lib/crypto";
import { saveFacebookPages } from "@/lib/data/connections";
import { getCurrentUser } from "@/lib/data/session";
import { setFlash } from "@/lib/flash";
import { exchangeFacebookCode, getGrantedPermissions, listPages, REQUIRED_FACEBOOK_SCOPES, type FacebookPage } from "@/lib/social/facebook";
import { describeMetaError } from "@/lib/social/meta";

/** Facebook Login for Pages redirects here. Connects every Page shared in Meta's dialog. Never logs tokens. */
export async function GET(request: NextRequest) {
  redirect(await handle(request));
}

const FAILED = "Couldn't connect Facebook";

async function handle(request: NextRequest): Promise<string> {
  const user = await getCurrentUser();
  if (!user) return "/login";
  const params = request.nextUrl.searchParams;
  const state = verifyState(params.get("state"), "facebook");
  const next = safeNext(state?.next);

  // Cancelling changes nothing, so report it even if Meta dropped the state parameter.
  if (params.get("error") === "access_denied" || params.get("error_reason") === "user_denied") {
    await setFlash({ title: "Facebook connection was cancelled. Nothing was connected." });
    return next;
  }
  if (!state || state.userId !== user.id) {
    await flashError(FAILED, EXPIRED_LINK);
    return next;
  }
  const code = params.get("code");
  if (params.get("error") || !code) {
    await flashError(FAILED, params.get("error_description") || "Facebook didn't finish the authorization. Please try again.");
    return next;
  }

  let scopes: string[];
  let pages: FacebookPage[];
  try {
    const userToken = await exchangeFacebookCode(code);
    scopes = await getGrantedPermissions(userToken);
    const missing = REQUIRED_FACEBOOK_SCOPES.filter((s) => !scopes.includes(s));
    if (missing.length) {
      await flashError(FAILED, `Linkee needs these Facebook permissions to post to your Pages: ${missing.join(", ")}. Connect again and keep them enabled.`);
      return next;
    }
    pages = await listPages(userToken);
  } catch (err) {
    console.warn(`[facebook] OAuth exchange failed for user ${user.id}: ${err instanceof Error ? err.message : err}`);
    await flashError(FAILED, describeMetaError(err));
    return next;
  }
  if (!pages.length) {
    await flashError(FAILED, "No Facebook Pages were shared with Linkee. Connect again and select at least one Page you can create posts on.");
    return next;
  }

  const r = await saveFacebookPages(user.id, pages, scopes);
  if (!r.ok) {
    await flashError(FAILED, r.error);
    return next;
  }
  const { added, reconnected } = r.data;
  await setFlash(
    added === 0
      ? { title: "Facebook reconnected", description: `You can now choose ${reconnected > 1 ? "these Pages" : "this Page"} in New post.`, tone: "success" }
      : {
          title: added > 1 ? `${added} Facebook Pages connected` : "Facebook Page connected",
          description: `You can now choose ${added + reconnected > 1 ? "these Pages" : "this Page"} in New post.`,
          tone: "success",
        },
  );
  return next;
}
