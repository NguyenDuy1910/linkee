"use client";

import { ArrowUpRightFromSquare, Check } from "@gravity-ui/icons";
import { Button, Chip, Spinner } from "@heroui/react";
import { useLayoutEffect, useRef, useState } from "react";
import { markPublishedAction, publishAgainAction, retryTargetAction } from "@/app/actions/posts";
import { ConfirmDialog, UserAvatar, notify } from "@/components/ui";
import { PROVIDER_LABELS } from "@/lib/publishing-rules";
import type { PostTarget } from "@/lib/data/types";
import { MediaThumb } from "./media-thumb";
import type { PostView } from "./types";

/** Where it's live, in one quiet line. Problems carry their fix right next to them. */
function TargetStatus({
  t,
  retrying,
  onRetry,
  onCheck,
  onConfirm,
  onAgain,
}: {
  t: PostTarget;
  retrying: boolean;
  onRetry: () => void;
  onCheck: () => void;
  onConfirm: () => void;
  onAgain: () => void;
}) {
  const net = PROVIDER_LABELS[t.provider];
  const status = retrying ? "PUBLISHING" : t.status;
  if (status === "PUBLISHED")
    return (
      <span className="lk-hist__ok">
        <Check aria-hidden />
        {net}
      </span>
    );
  if (status === "PUBLISHING" || status === "PENDING")
    return (
      <span className="lk-hist__ok">
        <Spinner size="sm" color="current" />
        {net} · {status === "PENDING" ? "waiting" : "publishing…"}
      </span>
    );
  const failed = status === "FAILED";
  return (
    <span className="lk-target-issue" data-target={t.connectionId} title={t.error ?? ""}>
      <Chip size="sm" variant="soft" color={failed ? "danger" : "warning"}>
        <span className="lk-dot" aria-hidden />
        <Chip.Label>{failed ? `${net} failed` : `${net}: check first`}</Chip.Label>
      </Chip>
      {failed ? (
        <Button size="sm" variant="ghost" onPress={onRetry}>
          Retry
        </Button>
      ) : (
        <>
          <Button size="sm" variant="ghost" onPress={onCheck}>
            Check profile
          </Button>
          <Button size="sm" variant="ghost" onPress={onConfirm}>
            It&apos;s there
          </Button>
          <Button size="sm" variant="ghost" onPress={onAgain}>
            Publish again
          </Button>
        </>
      )}
    </span>
  );
}

/** The post above its comments, as Instagram's post view shows it: owner and age, caption, where it's live. */
export function PostHead({
  post,
  handle,
  avatarUrl,
  permalink,
}: {
  post: PostView;
  handle: string;
  avatarUrl: string | null;
  /** The post on Instagram, when it's live there. */
  permalink: string | null;
}) {
  const [retrying, setRetrying] = useState<string[]>([]);
  const [againFor, setAgainFor] = useState<string | null>(null);
  const [againPending, setAgainPending] = useState(false);
  const [capOpen, setCapOpen] = useState(false);
  const [clamped, setClamped] = useState(false);
  const capRef = useRef<HTMLParagraphElement>(null);
  const igLive = post.targets.some((t) => t.provider === "INSTAGRAM" && t.status === "PUBLISHED");
  const media = post.media[0];
  const thumb = media ? <MediaThumb media={media} /> : <span className="lk-posthead__noimg" />;

  // "more" only when the caption is cut off (re-checked as the column resizes).
  useLayoutEffect(() => {
    const el = capRef.current;
    if (!el || capOpen) return;
    const ro = new ResizeObserver(() => setClamped(el.scrollHeight > el.clientHeight + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, [capOpen, post.caption]);

  async function retry(t: PostTarget) {
    setRetrying((r) => [...r, t.connectionId]);
    const res = await retryTargetAction(post.id, t.connectionId);
    setRetrying((r) => r.filter((x) => x !== t.connectionId));
    if (res.ok) notify({ title: `Published to ${res.data.network}`, tone: "success" });
    else notify({ title: res.error, tone: "danger" });
  }
  async function confirm(connectionId: string) {
    const res = await markPublishedAction(post.id, connectionId);
    notify(res.ok ? { title: "Marked as published", tone: "success" } : { title: res.error, tone: "danger" });
  }
  async function publishAgain() {
    if (!againFor) return;
    setAgainPending(true);
    const res = await publishAgainAction(post.id, againFor);
    setAgainPending(false);
    setAgainFor(null);
    notify(res.ok ? { title: "Published to Instagram", tone: "success" } : { title: res.error, tone: "danger" });
  }

  return (
    <div className="lk-posthead" data-post-id={post.id}>
      {igLive && permalink ? (
        <a className="lk-posthead__img" href={permalink} target="_blank" rel="noopener noreferrer" aria-label="View post on Instagram">
          {thumb}
        </a>
      ) : (
        <span className="lk-posthead__img">{thumb}</span>
      )}
      <div className="lk-posthead__body">
        <div className="lk-posthead__who">
          <UserAvatar name={handle} src={avatarUrl} size={32} />
          <strong>{handle}</strong>
          <time className="lk-muted" dateTime={post.createdAt} title={post.when}>
            · {post.age}
          </time>
          {igLive && permalink ? (
            <a className="lk-posthead__ig" href={permalink} target="_blank" rel="noopener noreferrer">
              View on Instagram
              <ArrowUpRightFromSquare aria-hidden />
            </a>
          ) : null}
        </div>
        {post.caption ? (
          <div className="lk-posthead__capwrap">
            <p ref={capRef} className="lk-posthead__cap" data-open={capOpen}>
              <strong>{handle}</strong> {post.caption}
            </p>
            {clamped && !capOpen ? (
              <button type="button" className="lk-posthead__more" onClick={() => setCapOpen(true)}>
                more
              </button>
            ) : null}
          </div>
        ) : null}
        <div className="lk-posthead__meta">
          {post.targets.map((t) => (
            <TargetStatus
              key={t.connectionId}
              t={t}
              retrying={retrying.includes(t.connectionId)}
              onRetry={() => retry(t)}
              onCheck={() => window.open(`https://www.instagram.com/${encodeURIComponent(handle)}/`, "_blank", "noopener,noreferrer")}
              onConfirm={() => confirm(t.connectionId)}
              onAgain={() => setAgainFor(t.connectionId)}
            />
          ))}
        </div>
      </div>
      <ConfirmDialog
        isOpen={againFor !== null}
        onOpenChange={(open) => !open && setAgainFor(null)}
        title="Publish to Instagram again?"
        description="Only do this if the post isn't on your profile. Otherwise it will appear twice."
        confirmLabel="Publish again"
        tone="warning"
        isPending={againPending}
        onConfirm={publishAgain}
      />
    </div>
  );
}
