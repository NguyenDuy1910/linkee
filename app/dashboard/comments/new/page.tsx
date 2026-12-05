import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NewPost } from "@/components/publishing/new-post";
import { getReplyAvatar } from "@/lib/data/comments";
import { listConnections } from "@/lib/data/connections";
import { getPost, getPostDraft } from "@/lib/data/posts";
import { requireUser } from "@/lib/data/session";
import { getEntitlements } from "@/lib/data/settings";

export const metadata: Metadata = { title: "New post" };

/** New post needs Pro and a working connection; otherwise Comments explains (Free gets the upgrade dialog). */
export default async function NewPostPage({ searchParams }: PageProps<"/dashboard/comments/new">) {
  const user = await requireUser();
  const sp = await searchParams;
  const fromRaw = Array.isArray(sp.from) ? sp.from[0] : sp.from;
  const from = fromRaw && (await getPost(user.id, fromRaw)) ? fromRaw : null;
  const back = `/dashboard/comments${from ? `?post=${encodeURIComponent(from)}` : ""}`;

  if (!(await getEntitlements(user.plan)).publishing) redirect(`/dashboard/comments?upgrade=new-post${from ? `&post=${encodeURIComponent(from)}` : ""}`);
  const connections = await listConnections(user.id);
  if (!connections.some((c) => c.status === "CONNECTED")) redirect(back);

  const [draft, avatarUrl] = await Promise.all([getPostDraft(user.id), getReplyAvatar(user.id)]);
  const connected = new Set(connections.filter((c) => c.status === "CONNECTED").map((c) => c.id));
  return (
    <NewPost
      connections={connections}
      draft={{ ...draft, destinations: draft.destinations.filter((d) => connected.has(d)) }}
      avatarUrl={avatarUrl}
      backHref={back}
    />
  );
}
