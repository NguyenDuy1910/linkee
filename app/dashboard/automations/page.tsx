import type { Metadata } from "next";
import { requireUser } from "@/lib/data/session";
import { getAutoReply, getReplyStyle, getUsageToday, listAutomations } from "@/lib/data/automations";
import { listConnections } from "@/lib/data/connections";
import { getPage } from "@/lib/data/pages";
import { listPosts } from "@/lib/data/posts";
import { getEntitlements } from "@/lib/data/settings";
import { CommentToDmSection, type PickablePost } from "@/components/automations/comment-to-dm-section";
import { AutoReplySection } from "@/components/automations/auto-reply-section";
import { ReplyStyleForm } from "@/components/automations/reply-style-form";
import { LockedAutomations } from "@/components/automations/locked-automations";
import { SectionScroll } from "@/components/automations/section-scroll";

export const metadata: Metadata = { title: "Automations" };

export default async function AutomationsPage({ searchParams }: PageProps<"/dashboard/automations">) {
  const user = await requireUser();
  const { section } = await searchParams;
  const scrollTo = typeof section === "string" ? section : null;
  const pro = user.plan === "PRO";
  const proPlan = await getEntitlements("PRO");

  if (!pro) {
    return (
      <div className="lk-settings lk-auto">
        <h1 className="lk-vh">Automations</h1>
        <LockedAutomations autoRepliesPerDay={proPlan.autoRepliesPerDay} />
        <SectionScroll section={scrollTo} />
      </div>
    );
  }

  const [automations, connections, posts, page, autoReply, usage, style] = await Promise.all([
    listAutomations(user.id),
    listConnections(user.id),
    listPosts(user.id),
    getPage(user.id),
    getAutoReply(user.id),
    getUsageToday(user.id),
    getReplyStyle(user.id),
  ]);
  const ig = connections.find((c) => c.provider === "INSTAGRAM") ?? null;
  const igState = !ig ? "NONE" : ig.status === "CONNECTED" ? "CONNECTED" : "NEEDS_RECONNECT";
  const igPosts: PickablePost[] = posts
    .filter((p) => p.targets.some((t) => t.provider === "INSTAGRAM" && t.status === "PUBLISHED"))
    .map((p) => ({ id: p.id, caption: p.caption, imageUrl: p.media.find((m) => m.kind === "IMAGE")?.url ?? null }));
  const content = page?.draft ?? page?.live;

  return (
    <div className="lk-settings lk-auto">
      <h1 className="lk-vh">Automations</h1>
      <CommentToDmSection
        automations={automations}
        posts={igPosts}
        igState={igState}
        me={{ handle: ig?.handle ?? page?.username ?? "you", name: content?.displayName || user.name || "You", avatarUrl: content?.avatarUrl ?? null }}
      />
      <AutoReplySection
        on={autoReply}
        igState={igState}
        usage={usage}
        limits={{ aiDrafts: proPlan.aiSuggestionsPerDay, autoReplies: proPlan.autoRepliesPerDay }}
      />
      <ReplyStyleForm style={style} />
      <SectionScroll section={scrollTo} />
    </div>
  );
}
