import { NextResponse } from "next/server";
import { isSafeLinkUrl } from "@/lib/bio";
import { countAutomationClick } from "@/lib/data/automations";
import { isCountableVisit } from "@/lib/data/pages";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * The link in a Comment to DM message (`/go/a/<automationId>`): counts the click on the automation
 * (people only — link-preview bots fetch it too), then 302s to the automation's link.
 */
export async function GET(request: Request, { params }: RouteContext<"/go/a/[automationId]">) {
  const { automationId } = await params;
  const url = automationId && automationId.length <= 64 ? await countAutomationClick(automationId, isCountableVisit(request.headers)) : null;
  if (!url || !isSafeLinkUrl(url)) {
    return new NextResponse("Link not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", ...NO_STORE } });
  }
  return new NextResponse(null, { status: 302, headers: { Location: url, ...NO_STORE } });
}
