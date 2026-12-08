"use client";

import {
  ArrowsRotateRight,
  CircleExclamation,
  Envelope,
  Link as LinkIcon,
  Lock,
  Sparkles,
  Thunderbolt,
} from "@gravity-ui/icons";
import { Button, Spinner } from "@heroui/react";
import { useState } from "react";
import { UserAvatar } from "@/components/ui";
import {
  CATEGORIES,
  categoryLabel,
  DM_MAX,
  isIncoming,
  REPLY_MAX,
  sameUser,
  type ReplyMode,
} from "@/lib/data/comment-rules";
import type { Category, ConvoStatus } from "@/lib/data/types";
import type { ConvoView, EventView } from "./types";

/** Writing indicator: sparkles, label, three bouncing dots. */
export function Writing({ label }: { label: string }) {
  return (
    <span className="lk-rb__writing">
      <Sparkles aria-hidden />
      {label}
      <span className="lk-typing" aria-hidden>
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}

const STATUS: Record<ConvoStatus, string> = {
  WAITING: "Waiting",
  REPLIED: "Replied",
  SENT_DM: "Sent as DM",
  SKIPPED: "Skipped",
};
/** Replies shown under a collapsed thread (the newest ones), as Instagram does. */
const SHOWN = 2;

/** Label under a sent reply: who wrote it. */
function sentLabel(e: EventView): string {
  if (e.type !== "REPLY" && e.type !== "DM_OUT") return "";
  return e.by === "AUTOMATION"
    ? "Automation"
    : e.by === "AUTO_REPLY"
      ? "Auto-reply"
      : e.by === "AI_DRAFT"
        ? "AI draft"
        : "";
}

/** Who wrote an event: the commenter's own username, or you for replies and DMs you sent. */
function authorOf(
  e: EventView,
  c: ConvoView,
  handle: string,
): { name: string; you: boolean } {
  if (e.type === "COMMENT") return { name: e.author, you: false };
  if (e.type === "DM_IN") return { name: c.person, you: false };
  return { name: handle, you: true };
}

/** The message the reply box answers: the comment you clicked Reply on, else (while Waiting) the newest one from `answerTo`. */
function answeredId(c: ConvoView): string | null {
  if (c.answerCommentId) return c.answerCommentId;
  if (c.status !== "WAITING") return null;
  const incoming = c.events.filter(isIncoming);
  const who = c.answerTo ?? c.person;
  const theirs = incoming.findLast(
    (e) => (e.type === "COMMENT" ? e.author : c.person) === who,
  );
  return (theirs ?? incoming.at(-1))?.id ?? null;
}

// @mentions, the way Instagram highlights them (not inside emails like a@b.com).
const MENTION = /((?<![\w@])@[A-Za-z0-9_](?:[A-Za-z0-9._]*[A-Za-z0-9_])?)/;
function Text({ text }: { text: string }) {
  return text.split(MENTION).map((part, i) =>
    i % 2 ? (
      <span key={i} className="lk-c__at">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

export interface ReplyBoxState {
  text: string;
  /** Show the "AI draft" chip */
  ai: boolean;
  writing: boolean;
  sending: boolean;
  /** Where the current (or last failed) send goes: Post ("public") or DM. */
  via: ReplyMode;
  /** Why Instagram refused the last send (shown with Retry), or null. */
  failed: string | null;
  /** Why the AI draft couldn't be written, or null. */
  aiError: string | null;
  confirm: boolean;
}

export interface CommentHandlers {
  onText: (id: string, text: string) => void;
  onSubmit: (id: string, via: ReplyMode) => void;
  onNewDraft: (id: string) => void;
  onUpgradeAi: () => void;
  onSkip: (id: string) => void;
  onClose: (id: string) => void;
  onKeep: (id: string) => void;
  onReplace: (id: string) => void;
  /** Reply clicked on a comment (`commentId`) in the thread: answer it and open the box. */
  onReply: (id: string, commentId: string) => void;
  onCatEdit: (id: string) => void;
  onSetCat: (id: string, cat: Category) => void;
  onFocusBox: (id: string) => void;
}

interface CommentItemProps {
  c: ConvoView;
  handle: string;
  avatarUrl: string | null;
  active: boolean;
  catEditing: boolean;
  /** null = no reply box on this row */
  box: ReplyBoxState | null;
  pro: boolean;
  /** AI drafts are configured on this server. */
  ai: boolean;
  broken: boolean;
  aiLeft: number;
  on: CommentHandlers;
}

/**
 * One comment thread, as Instagram shows it: the top-level comment, the replies nested under it (the
 * newest two, with "View N more replies" for the rest), then the reply box at reply depth.
 */
export function CommentItem({
  c,
  handle,
  avatarUrl,
  active,
  catEditing,
  box,
  pro,
  ai,
  broken,
  aiLeft,
  on,
}: CommentItemProps) {
  const [expanded, setExpanded] = useState(false);
  const root = c.events.find((e) => e.type === "COMMENT" && e.root);
  // The top-level comment was yours: the thread opens with the first reply to it.
  const head = root ?? c.events[0];
  const who = head ? authorOf(head, c, handle) : { name: c.person, you: false };
  const headLabel = head ? sentLabel(head) : "";
  const replies = c.events.filter((e) => e !== head);
  const answered = answeredId(c);
  const shown = expanded
    ? replies
    : replies.filter(
        (e, i) => i >= replies.length - SHOWN || e.id === answered,
      );
  const hidden = replies.length - shown.length;
  const waiting = c.status === "WAITING";
  const status = STATUS[c.status];

  return (
    <article
      className="lk-c"
      data-cmt={c.id}
      data-todo={waiting}
      data-active={active}
      tabIndex={-1}
    >
      {waiting ? <span className="lk-c__dot" title="Waiting" /> : null}
      <UserAvatar name={who.name} src={who.you ? avatarUrl : null} size={32} />
      <div className="lk-c__body">
        {head && !root ? (
          <div className="lk-c__ctx">Reply to your comment</div>
        ) : null}
        <div
          className="lk-c__head"
          data-answering={head?.id === answered || undefined}
        >
          <div className="lk-c__text">
            <strong>{who.name}</strong>{" "}
            {head ? <Text text={head.text} /> : null}
          </div>
          <div className="lk-c__meta">
            {head ? <time title={head.exact}>{head.age}</time> : null}
            {head?.type === "COMMENT" && !sameUser(head.author, handle) ? (
              <button
                type="button"
                className="lk-c__act lk-c__act--reply"
                onClick={() => on.onReply(c.id, head.id)}
              >
                Reply
              </button>
            ) : null}
            {headLabel ? <SentChip label={headLabel} /> : null}
            {catEditing ? (
              <span
                className="lk-catpick"
                role="radiogroup"
                aria-label="Category"
              >
                {CATEGORIES.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={c.category === o.id}
                    data-cat={o.id}
                    data-setcat-for={c.id}
                    onClick={() => on.onSetCat(c.id, o.id)}
                  >
                    {o.label}
                  </button>
                ))}
              </span>
            ) : (
              <button
                type="button"
                className="lk-c__act lk-c__cat"
                data-cat={c.category}
                title="Change category"
                onClick={() => on.onCatEdit(c.id)}
              >
                <i />
                {categoryLabel(c.category)}
              </button>
            )}
            <span className="lk-c__status" data-answer={status}>
              {status}
            </span>
          </div>
        </div>
        {replies.length ? (
          <div className="lk-c__subs">
            {hidden > 0 || (expanded && replies.length > SHOWN) ? (
              <button
                type="button"
                className="lk-c__view"
                aria-expanded={expanded}
                onClick={() => setExpanded((x) => !x)}
              >
                <i aria-hidden />
                {expanded
                  ? "Hide replies"
                  : `View ${hidden} more ${hidden === 1 ? "reply" : "replies"}`}
              </button>
            ) : null}
            {shown.map((e) => (
              <ThreadReply
                key={e.id}
                e={e}
                c={c}
                handle={handle}
                avatarUrl={avatarUrl}
                answering={e.id === answered}
                onReply={on.onReply}
              />
            ))}
          </div>
        ) : null}
        {box ? (
          <ReplyBox
            c={c}
            box={box}
            avatarUrl={avatarUrl}
            handle={handle}
            pro={pro}
            ai={ai}
            broken={broken}
            aiLeft={aiLeft}
            on={on}
          />
        ) : null}
      </div>
    </article>
  );
}

function SentChip({ label }: { label: string }) {
  return (
    <span className="lk-c__label" data-label={label}>
      {label === "Automation" ? (
        <Thunderbolt aria-hidden />
      ) : (
        <Sparkles aria-hidden />
      )}
      {label}
    </span>
  );
}

/** A reply inside the thread: its own author's name and photo; yours carry who wrote them; DMs are marked. */
function ThreadReply({
  e,
  c,
  handle,
  avatarUrl,
  answering,
  onReply,
}: {
  e: EventView;
  c: ConvoView;
  handle: string;
  avatarUrl: string | null;
  answering: boolean;
  onReply: CommentHandlers["onReply"];
}) {
  const who = authorOf(e, c, handle);
  const dm = e.type === "DM_IN" || e.type === "DM_OUT";
  const label = sentLabel(e);
  return (
    <div
      className={`lk-c__sub${who.you ? " lk-c__sub--you" : ""}${dm ? " lk-c__sub--dm" : ""}`}
      data-answering={answering || undefined}
    >
      <UserAvatar name={who.name} src={who.you ? avatarUrl : null} size={24} />
      <div>
        <div className="lk-c__subtext">
          <strong>{who.name}</strong> <Text text={e.text} />
        </div>
        {e.type === "DM_OUT" && e.link ? (
          <div className="lk-c__dmlink">
            <LinkIcon aria-hidden />
            {e.link.title}
          </div>
        ) : null}
        <div className="lk-c__meta">
          <time title={e.exact}>{e.age}</time>
          {e.type === "COMMENT" && !sameUser(e.author, handle) ? (
            <button
              type="button"
              className="lk-c__act lk-c__act--reply"
              onClick={() => onReply(c.id, e.id)}
            >
              Reply
            </button>
          ) : null}
          {dm ? (
            <span className="lk-c__how">
              <Envelope aria-hidden />
              DM
            </span>
          ) : null}
          {label ? <SentChip label={label} /> : null}
        </div>
      </div>
    </div>
  );
}

/** The reply box under a thread, at reply depth: one draft, sent with Post (in the thread) or DM; New draft, Skip. */
function ReplyBox({
  c,
  box,
  avatarUrl,
  handle,
  pro,
  ai,
  broken,
  aiLeft,
  on,
}: {
  c: ConvoView;
  box: ReplyBoxState;
  avatarUrl: string | null;
  handle: string;
  pro: boolean;
  ai: boolean;
  broken: boolean;
  aiLeft: number;
  on: CommentHandlers;
}) {
  const id = c.id;
  const to = c.answerTo ?? c.person;
  const empty = broken || box.writing || box.sending || !box.text.trim();
  const tooLongForDm = box.text.trim().length > DM_MAX;
  const spin = (label: string) => (
    <>
      <Spinner size="sm" color="current" />
      {label}
    </>
  );
  return (
    <form
      className="lk-rb"
      data-rb={id}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        on.onSubmit(id, "public");
      }}
    >
      {box.confirm ? (
        <div className="lk-rb__confirm" role="alert">
          <span>Replace your words with a new AI draft?</span>
          <span className="lk-grow" />
          <Button
            size="sm"
            variant="ghost"
            data-keep-for={id}
            onPress={() => on.onKeep(id)}
          >
            Keep mine
          </Button>
          <Button size="sm" variant="tertiary" onPress={() => on.onReplace(id)}>
            Replace
          </Button>
        </div>
      ) : null}
      <div className="lk-rb__row">
        <UserAvatar name={handle} src={avatarUrl} size={24} />
        <label className="lk-vh" htmlFor={`rb-${id}`}>
          Reply to {to}
        </label>
        <div className="lk-rb__field">
          {box.writing ? (
            <Writing label="Writing an AI draft" />
          ) : (
            <textarea
              id={`rb-${id}`}
              data-rb-text={id}
              rows={1}
              maxLength={REPLY_MAX}
              placeholder="Write a reply…"
              disabled={broken || box.sending}
              value={box.text}
              onChange={(e) => on.onText(id, e.target.value)}
              onFocus={() => on.onFocusBox(id)}
            />
          )}
        </div>
        {!pro ? (
          <button
            type="button"
            className="lk-rb__icon"
            aria-label="New draft (Pro)"
            title="AI drafts are part of Pro"
            onClick={on.onUpgradeAi}
          >
            <Lock aria-hidden />
          </button>
        ) : ai ? (
          <button
            type="button"
            className="lk-rb__icon"
            aria-label="New draft"
            title={`New draft · ${aiLeft} AI drafts left today`}
            disabled={broken || box.writing || box.sending || !aiLeft}
            onClick={() => on.onNewDraft(id)}
          >
            <ArrowsRotateRight aria-hidden />
          </button>
        ) : null}
        {c.dmAllowed && !broken ? (
          <button
            type="button"
            className="lk-rb__dm"
            disabled={empty || tooLongForDm}
            title={
              tooLongForDm
                ? `DMs can be up to ${DM_MAX.toLocaleString("en-US")} characters`
                : `Send to ${to}'s Instagram messages`
            }
            onClick={() => on.onSubmit(id, "dm")}
          >
            {box.sending && box.via === "dm" ? (
              spin("Sending…")
            ) : (
              <>
                <Envelope aria-hidden />
                DM
              </>
            )}
          </button>
        ) : null}
        <button
          type="submit"
          className="lk-rb__post"
          disabled={empty}
          aria-keyshortcuts="Meta+Enter Control+Enter"
          title="Post in the thread (⌘↵)"
        >
          {box.sending && box.via === "public" ? spin("Posting…") : "Post"}
        </button>
      </div>
      <div className="lk-rb__foot">
        <span className="lk-rb__ai" hidden={!box.ai || box.writing}>
          <Sparkles aria-hidden />
          AI draft
        </span>
        {c.status === "WAITING" ? (
          <button
            type="button"
            className="lk-rb__link lk-rb__link--muted"
            disabled={box.sending}
            onClick={() => on.onSkip(id)}
          >
            Skip
          </button>
        ) : (
          <button
            type="button"
            className="lk-rb__link lk-rb__link--muted"
            onClick={() => on.onClose(id)}
          >
            Cancel
          </button>
        )}
      </div>
      {box.aiError ? (
        <p className="lk-rb__err" role="alert" data-ai-error>
          <CircleExclamation aria-hidden />
          {box.aiError}
        </p>
      ) : null}
      {box.failed ? (
        <p className="lk-rb__err" role="alert" data-post-error>
          <CircleExclamation aria-hidden />
          {box.failed}{" "}
          <button
            type="button"
            className="lk-rb__link"
            data-retry={id}
            onClick={() => on.onSubmit(id, box.via)}
          >
            Retry
          </button>
        </p>
      ) : null}
    </form>
  );
}
