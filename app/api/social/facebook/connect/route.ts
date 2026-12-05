import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { flashError, safeNext } from "@/app/api/social/flow";
import { signState } from "@/lib/crypto";
import { getCurrentUser } from "@/lib/data/session";
import { isFacebookConfigured } from "@/lib/env";
import { facebookAuthorizeUrl } from "@/lib/social/facebook";

/**
 * Connect / Reconnect Facebook Pages (`?next=<path>`): Facebook Login for Pages, where the user picks
 * the Pages. The plan's limit is enforced in the callback, once we know which Pages were shared
 * (some may be reconnects).
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  if (!isFacebookConfigured()) {
    await flashError("Couldn't connect Facebook", "Facebook Pages aren't configured on this server yet.");
    redirect(next);
  }
  redirect(facebookAuthorizeUrl(signState({ userId: user.id, provider: "facebook", next })));
}
