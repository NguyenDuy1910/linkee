"use client";

import { ArrowsRotateRight, CircleExclamation, Envelope, Link as LinkIcon, Lock, Sparkles, Thunderbolt } from "@gravity-ui/icons";
import { Button, Spinner } from "@heroui/react";
import { UserAvatar } from "@/components/ui";
import { CATEGORIES, categoryLabel, DM_MAX, isIncoming, REPLY_MAX, type ReplyMode } from "@/lib/data/comment-rules";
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

const ANSWER: Record<Exclude<ConvoStatus, "WAITING">, string> = { REPLIED: "Replied", SENT_DM: "Sent as DM", SKIPPED: "Skipped" };

/** Label under a sent reply: who wrote it. */
function sentLabel(e: EventView): string {
  if (e.type !== "REPLY" && e.type !== "DM_OUT") return "";
  return e.by === "AUTOMATION" ? "Automation" : e.by === "AUTO_REPLY" ? "Auto-reply" : e.by === "AI_DRAFT" ? "AI draft" : "";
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
  onReply: (id: string) => void;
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

/** One person on the post: their comment, nested follow-ups and replies, then the reply box. */
export function CommentItem({ c, handle, avatarUrl, active, catEditing, box, pro, ai, broken, aiLeft, on }: CommentItemProps) {
  const first = c.events.find(isIncoming) ?? c.events[0];
  const rest = c.events.filter((e) => e !== first);
  const waiting = c.status === "WAITING";
  const status = c.status === "WAITING" ? null : ANSWER[c.status];

  return (
    <article className="lk-c" data-cmt={c.id} data-todo={waiting} data-active={active} tabIndex={-1}>
      {waiting ? <span className="lk-c__dot" title="Waiting" /> : null}
      <UserAvatar name={c.person} size={32} />
      <div className="lk-c__body">
        <div className="lk-c__text">
          <strong>{c.person}</strong> {first?.text}
        </div>
        <div className="lk-c__meta">
          <span>{first?.age}</span>
          {catEditing ? (
            <span className="lk-catpick" role="radiogroup" aria-label="Category">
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
            <button type="button" className="lk-c__act lk-c__cat" data-cat={c.category} title="Change category" onClick={() => on.onCatEdit(c.id)}>
              <i />
              {categoryLabel(c.category)}
            </button>
          )}
          {status ? (
            <span className="lk-c__status" data-answer={status}>
              {status}
            </span>
          ) : null}
          {status && !box ? (
            <button type="button" className="lk-c__act lk-c__act--reply" onClick={() => on.onReply(c.id)}>
              Reply
            </button>
          ) : null}
        </div>
        {rest.length ? (
          <div className="lk-c__subs">
            {rest.map((e) => (
              <FollowUp key={e.id} e={e} person={c.person} handle={handle} avatarUrl={avatarUrl} />
            ))}
          </div>
        ) : null}
        {box ? <ReplyBox c={c} box={box} avatarUrl={avatarUrl} handle={handle} pro={pro} ai={ai} broken={broken} aiLeft={aiLeft} on={on} /> : null}
      </div>
    </article>
  );
}

/** Their follow-ups and your replies nest under the comment, the way Instagram shows them. */
function FollowUp({ e, person, handle, avatarUrl }: { e: EventView; person: string; handle: string; avatarUrl: string | null }) {
  if (e.type === "COMMENT" || e.type === "DM_IN") {
    return (
      <div className="lk-c__sub">
        <UserAvatar name={person} size={24} />
        <div>
          <div>
            <strong>{person}</strong> {e.text}
          </div>
          <div className="lk-c__meta">
            {e.type === "DM_IN" ? <span>DM</span> : null}
            <span>{e.age}</span>
          </div>
        </div>
      </div>
    );
  }
  const dm = e.type === "DM_OUT";
  const label = sentLabel(e);
  return (
    <div className={`lk-c__sub lk-c__sub--you${dm ? " lk-c__sub--dm" : ""}`}>
      <UserAvatar name={handle} src={avatarUrl} size={24} />
      <div>
        <div>
          <strong>{handle}</strong> {e.text}
        </div>
        {dm && e.link ? (
          <div className="lk-c__dmlink">
            <LinkIcon aria-hidden />
            {e.link.title}
          </div>
        ) : null}
        <div className="lk-c__meta">
          {dm ? (
            <span className="lk-c__how">
              <Envelope aria-hidden />
              DM
            </span>
          ) : null}
          {label ? (
            <span className="lk-c__label" data-label={label}>
              {label === "Automation" ? <Thunderbolt aria-hidden /> : <Sparkles aria-hidden />}
              {label}
            </span>
          ) : null}
          <span>{e.age}</span>
        </div>
      </div>
    </div>
  );
}

/** The reply box under a comment: one draft, sent with Post (under the comment) or DM; New draft, Skip. */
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
          <Button size="sm" variant="ghost" data-keep-for={id} onPress={() => on.onKeep(id)}>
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
          Reply to {c.person}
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
          <button type="button" className="lk-rb__icon" aria-label="New draft (Pro)" title="AI drafts are part of Pro" onClick={on.onUpgradeAi}>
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
            title={tooLongForDm ? `DMs can be up to ${DM_MAX.toLocaleString("en-US")} characters` : `Send to ${c.person}'s Instagram messages`}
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
        <button type="submit" className="lk-rb__post" disabled={empty} aria-keyshortcuts="Meta+Enter Control+Enter" title="Post under the comment (⌘↵)">
          {box.sending && box.via === "public" ? spin("Posting…") : "Post"}
        </button>
      </div>
      <div className="lk-rb__foot">
        <span className="lk-rb__ai" hidden={!box.ai || box.writing}>
          <Sparkles aria-hidden />
          AI draft
        </span>
        {c.status === "WAITING" ? (
          <button type="button" className="lk-rb__link lk-rb__link--muted" disabled={box.sending} onClick={() => on.onSkip(id)}>
            Skip
          </button>
        ) : (
          <button type="button" className="lk-rb__link lk-rb__link--muted" onClick={() => on.onClose(id)}>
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
          <button type="button" className="lk-rb__link" data-retry={id} onClick={() => on.onSubmit(id, box.via)}>
            Retry
          </button>
        </p>
      ) : null}
    </form>
  );
}
