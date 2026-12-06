import "server-only";
import type { ReplyContext, ThreadLine } from "@/lib/ai/replies";
import { threadAnswer } from "@/lib/data/comment-rules";
import { db } from "@/lib/db";

const AVOID_DRAFTS = 4;
const AVOID_SENT = 4;

/**
 * The AI's view of one comment thread: the thread oldest first (other people by @username, the
 * owner as "You"), the message to answer — `commentId` when given (Auto-reply), else the newest one
 * that needs the creator, or the starter's DM when that came later — and replies already written on
 * the post so drafts don't all sound the same. Null when the thread has nothing to answer.
 */
export async function loadReplyContext(conversationId: string, opts: { commentId?: string } = {}): Promise<ReplyContext | null> {
  const convo = await db.conversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      postId: true,
      personUsername: true,
      draft: true,
      socialAccountId: true,
      socialAccount: { select: { provider: true, username: true } },
      post: { select: { caption: true } },
      comments: {
        select: {
          id: true,
          text: true,
          authorUsername: true,
          commentedAt: true,
          replies: { where: { status: "SENT" }, select: { text: true, sentAt: true, createdAt: true } },
        },
        orderBy: { commentedAt: "asc" },
      },
      directMessages: { select: { direction: true, text: true, sentAt: true, replyToCommentId: true }, orderBy: { sentAt: "asc" } },
    },
  });
  if (!convo?.comments.length) return null;

  const timeline: { at: Date; line: ThreadLine }[] = [];
  for (const c of convo.comments) {
    timeline.push({ at: c.commentedAt, line: { author: c.authorUsername ?? convo.personUsername, text: c.text } });
    for (const r of c.replies) timeline.push({ at: r.sentAt ?? r.createdAt, line: { author: null, text: r.text } });
  }
  for (const m of convo.directMessages) {
    timeline.push({ at: m.sentAt, line: { author: m.direction === "IN" ? convo.personUsername : null, text: m.text, dm: true } });
  }
  timeline.sort((a, b) => a.at.getTime() - b.at.getTime());

  const facts = {
    starter: convo.personUsername,
    comments: convo.comments.map((c) => ({ id: c.id, author: c.authorUsername, text: c.text, at: c.commentedAt })),
    messages: convo.directMessages.map((m) => ({ direction: m.direction, at: m.sentAt, replyToCommentId: m.replyToCommentId })),
  };
  const targetId = opts.commentId ?? threadAnswer(facts, convo.socialAccount.username).commentId;
  const target = convo.comments.find((c) => c.id === targetId) ?? convo.comments.at(-1)!;
  const lastDmIn = opts.commentId ? undefined : convo.directMessages.filter((m) => m.direction === "IN").at(-1);
  const dm = !!lastDmIn && lastDmIn.sentAt > target.commentedAt;
  const answer = dm ? { author: convo.personUsername, text: lastDmIn.text } : { author: target.authorUsername ?? convo.personUsername, text: target.text };
  const answerAt = dm ? lastDmIn.sentAt : target.commentedAt;

  // Variety: this box's previous draft, drafts waiting elsewhere on the post, the latest sent replies.
  const [drafts, sent] = await Promise.all([
    db.conversation.findMany({
      where: { postId: convo.postId, id: { not: convo.id }, status: "WAITING", draft: { not: null } },
      select: { draft: true },
      orderBy: { lastActivityAt: "desc" },
      take: AVOID_DRAFTS,
    }),
    db.commentReply.findMany({
      where: { status: "SENT", comment: { conversation: { postId: convo.postId } } },
      select: { text: true },
      orderBy: { sentAt: "desc" },
      take: AVOID_SENT,
    }),
  ]);

  return {
    provider: convo.socialAccount.provider,
    commentId: target.id,
    socialAccountId: convo.socialAccountId,
    caption: convo.post.caption || null,
    thread: timeline.filter((t) => t.at <= answerAt).map((t) => t.line),
    answer,
    mode: dm ? "dm" : "public",
    avoid: [convo.draft, ...drafts.map((d) => d.draft), ...sent.map((s) => s.text)].filter((x): x is string => !!x),
  };
}
