import { NextResponse } from "next/server";
import { isCountableVisit, recordClick } from "@/lib/data/pages";
import { getCurrentUser } from "@/lib/data/session";

const NO_STORE = { "Cache-Control": "no-store" };

/** Counts a click on a visible link of a public page (people only, not bots/prefetch/the owner), then 302s to its URL. */
export async function GET(request: Request, { params }: RouteContext<"/go/[linkId]">) {
  const { linkId } = await params;
  const viewer = await getCurrentUser();
  const url = linkId && linkId.length <= 64 ? await recordClick(linkId, isCountableVisit(request.headers), viewer?.id ?? null) : null;
  if (!url) {
    return new NextResponse("Link not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", ...NO_STORE } });
  }
  return new NextResponse(null, { status: 302, headers: { Location: url, ...NO_STORE } });
}
