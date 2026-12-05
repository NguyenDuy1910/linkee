import { getPublicPage, isCountableVisit, recordView } from "@/lib/data/pages";
import { getCurrentUser } from "@/lib/data/session";

/** View beacon from the public page (components/public/view-beacon.tsx). Owners' own visits and bots don't count; locked owners 404. */
export async function POST(request: Request, { params }: RouteContext<"/[slug]/view">) {
  const slug = decodeURIComponent((await params).slug).trim().toLowerCase();
  const page = await getPublicPage(slug);
  if (page.status === "locked") return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (page.status === "ok" && isCountableVisit(request.headers)) {
    const viewer = await getCurrentUser();
    if (viewer?.id !== page.userId) await recordView(slug);
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
