import type { Metadata } from "next";
import { CommentsScreen } from "@/components/comments/comments-screen";
import { withTimeLabels } from "@/components/comments/format";
import { getAutoReply, getUsageToday } from "@/lib/data/automations";
import { aiDraftsAvailable, getInstagramLinks, getReplyAvatar, listConvos } from "@/lib/data/comments";
import { listConnections } from "@/lib/data/connections";
import { listPosts } from "@/lib/data/posts";
import { requireUser } from "@/lib/data/session";
import { getEntitlements } from "@/lib/data/settings";

export const metadata: Metadata = { title: "Comments" };

export default async function CommentsPage({ searchParams }: PageProps<"/dashboard/comments">) {
  const user = await requireUser();
  const sp = await searchParams;
  const [connections, posts, convos, autoReplyOn, usage, avatarUrl, igLinks, plan, aiAvailable] = await Promise.all([
    listConnections(user.id),
    listPosts(user.id),
    listConvos(user.id),
    getAutoReply(user.id),
    getUsageToday(user.id),
    getReplyAvatar(user.id),
    getInstagramLinks(user.id),
    getEntitlements(user.plan),
    aiDraftsAvailable(),
  ]);
  const views = withTimeLabels(posts, convos);
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

  return (
    <CommentsScreen
      plan={user.plan}
      userName={user.name}
      avatarUrl={avatarUrl}
      connections={connections}
      autoReplyOn={autoReplyOn}
      aiLeft={Math.max(0, plan.aiSuggestionsPerDay - usage.aiDrafts)}
      aiAvailable={aiAvailable}
      posts={views.posts}
      convos={views.convos}
      igLinks={igLinks}
      initialPostId={one(sp.post)}
      upgradeFor={one(sp.upgrade) === "new-post" ? "New post" : null}
    />
  );
}
