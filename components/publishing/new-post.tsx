"use client";

import {
  ArrowShapeTurnUpRight,
  Bookmark,
  Check,
  ChevronLeft,
  CircleExclamation,
  CirclePlay,
  CloudArrowUpIn,
  Comment,
  Globe,
  Heart,
  PaperPlane,
  Plus,
  TriangleExclamation,
  Xmark,
} from "@gravity-ui/icons";
import { Alert, Button, Spinner, Tabs } from "@heroui/react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { publishPostAction, savePostDraftAction } from "@/app/actions/posts";
import { LogoFacebook, LogoInstagram } from "@/components/icons/brand-icons";
import { UserAvatar, notify, useConnect } from "@/components/ui";
import { captionLimit, checkPost, publishLabel, type PostCheck } from "@/lib/data/post-rules";
import { ACCEPTED_UPLOAD_TYPES, MAX_MEDIA } from "@/lib/publishing-rules";
import type { Connection, MediaItem, PostDraft, Provider } from "@/lib/data/types";
import { isVideo, uploadError } from "./media-files";
import { uploadMedia } from "./upload";

/** Media in the editor: uploaded items, plus local ones still uploading (`progress` < 100). */
type EditorMedia = MediaItem & { progress: number; uploaded: boolean };

const fmt = (n: number) => n.toLocaleString("en-US");

function NetBadge({ provider }: { provider: Provider }) {
  return (
    <span className={`lk-dest__net ${provider === "INSTAGRAM" ? "lk-net-ig" : "lk-net-fb"}`} aria-hidden>
      {provider === "INSTAGRAM" ? <LogoInstagram /> : <LogoFacebook />}
    </span>
  );
}

/**
 * New post: its own focused screen. The post card is the editor (media carousel and caption typed in
 * place, in Instagram's or Facebook's look); where it goes and any problems sit beside it.
 */
export function NewPost({
  connections,
  draft,
  avatarUrl,
  backHref,
}: {
  connections: Connection[];
  draft: PostDraft;
  avatarUrl: string | null;
  backHref: string;
}) {
  const router = useRouter();
  const connect = useConnect();
  const [destinations, setDestinations] = useState(draft.destinations);
  const [caption, setCaption] = useState(draft.caption);
  const [media, setMedia] = useState<EditorMedia[]>(() => draft.media.map((m) => ({ ...m, progress: 100, uploaded: true })));
  const [pv, setPv] = useState<Provider>("INSTAGRAM");
  const [touched, setTouched] = useState(false);
  const [saved, setSaved] = useState(false);
  const [rejected, setRejected] = useState<{ name: string; error: string }[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const captionRef = useRef<HTMLTextAreaElement>(null);

  const { selected, checks, ok } = checkPost(connections, { destinations, caption, media });
  const uploading = media.some((m) => m.progress < 100);
  const allChecks: PostCheck[] = uploading ? [...checks, { net: null, level: "pending", text: "Waiting for uploads to finish…" }] : checks;
  const nets = [...new Set(selected.map((c) => c.provider))];
  const shownNet: Provider | null = nets.includes(pv) ? pv : (nets[0] ?? null);
  const max = captionLimit(selected);
  const ig = selected.find((c) => c.provider === "INSTAGRAM");
  const fb = selected.find((c) => c.provider === "FACEBOOK");

  // Drafts save themselves: a quiet "Draft saved" appears once typing pauses.
  const [version, setVersion] = useState(0);
  const changed = () => {
    setTouched(true);
    setSaved(false);
    setVersion((v) => v + 1);
  };
  const latest = useRef({ destinations, caption, media });
  useEffect(() => {
    latest.current = { destinations, caption, media };
  });
  useEffect(() => {
    if (!version) return;
    const t = setTimeout(async () => {
      const now = latest.current;
      const res = await savePostDraftAction({ destinations: now.destinations, caption: now.caption, mediaIds: now.media.filter((m) => m.uploaded).map((m) => m.id) });
      if (res.ok) setSaved(true);
    }, 800);
    return () => clearTimeout(t);
  }, [version]);

  // Caption grows with its text.
  useEffect(() => {
    const el = captionRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [caption, shownNet]);

  function toggleDest(id: string) {
    setDestinations((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
    changed();
  }

  async function upload(file: File, local: EditorMedia) {
    const res = await uploadMedia(file, file.name, (pct) => {
      // 100 only once the server has stored and processed the file.
      setMedia((list) => list.map((m) => (m.id === local.id ? { ...m, progress: Math.max(m.progress, Math.min(pct, 99)) } : m)));
    });
    if (res.ok) {
      setMedia((list) => list.map((m) => (m.id === local.id ? { ...res.data, progress: 100, uploaded: true } : m)));
    } else {
      setMedia((list) => list.filter((m) => m.id !== local.id));
      setRejected((r) => [...r, { name: file.name, error: `couldn't be uploaded. ${res.error}` }]);
    }
    if (local.url.startsWith("blob:")) URL.revokeObjectURL(local.url);
    changed();
  }

  // Files from the picker (or a drop) → upload rules → per-file progress.
  function addFiles(files: File[]) {
    const nextRejected: { name: string; error: string }[] = [];
    let count = media.length;
    const accepted: { file: File; item: EditorMedia }[] = [];
    for (const file of files) {
      const error = uploadError(file, count);
      if (error) {
        nextRejected.push({ name: file.name, error });
        continue;
      }
      count += 1;
      const item: EditorMedia = {
        id: `local_${crypto.randomUUID()}`,
        kind: isVideo(file) ? "VIDEO" : "IMAGE",
        url: URL.createObjectURL(file),
        name: file.name,
        width: 0,
        height: 0,
        sizeBytes: file.size,
        progress: 4,
        uploaded: false,
      };
      accepted.push({ file, item });
    }
    setRejected(nextRejected);
    if (accepted.length) {
      setMedia((list) => [...list, ...accepted.map((a) => a.item)]);
      for (const a of accepted) void upload(a.file, a.item);
    }
    changed();
  }

  function removeMedia(id: string) {
    const index = media.findIndex((m) => m.id === id);
    const item = media[index];
    if (!item) return;
    setMedia((list) => list.filter((m) => m.id !== id));
    changed();
    notify({
      title: "Removed",
      timeout: 3000,
      action: {
        label: "Undo",
        onPress: () => {
          setMedia((list) => [...list.slice(0, index), item, ...list.slice(index)]);
          changed();
        },
      },
    });
  }

  function moveEarlier(id: string) {
    setMedia((list) => {
      const i = list.findIndex((m) => m.id === id);
      if (i < 1) return list;
      const next = [...list];
      [next[i - 1], next[i]] = [next[i], next[i - 1]];
      return next;
    });
    changed();
  }

  // Publishing creates the post right away and opens it in Comments: progress, results and retries live on the post.
  async function publish() {
    if (!ok || uploading) return;
    setPublishing(true);
    const res = await publishPostAction({ destinations, caption, mediaIds: media.map((m) => m.id) });
    if (!res.ok) {
      setPublishing(false);
      notify({ title: res.error, tone: "danger" });
      return;
    }
    router.push(`/dashboard/comments?post=${encodeURIComponent(res.data.postId)}`);
  }

  const dropProps = {
    "data-drop": "",
    "data-over": dragOver || undefined,
    onDragOver: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      setDragOver(true);
    },
    onDragLeave: () => setDragOver(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      addFiles([...e.dataTransfer.files]);
    },
  };

  const mediaEl = !media.length ? (
    <button type="button" className="lk-pved__drop" onClick={() => fileInput.current?.click()} {...dropProps}>
      <CloudArrowUpIn width={22} height={22} />
      <span className="lk-pved__droptitle">Add photos or a video</span>
      <span className="lk-xs lk-muted">Drop files here or click to choose · up to 10</span>
    </button>
  ) : (
    <div className="lk-pved__media" {...dropProps}>
      {media.map((m, i) => (
        <div key={m.id} className="lk-pved__slide" data-media={m.id} data-uploading={m.progress < 100 || undefined}>
          {m.kind === "VIDEO" && m.url ? (
            <video src={m.url} className="lk-pved__blank" muted playsInline preload="metadata" aria-label={`Video ${i + 1}`} />
          ) : m.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded media under /media
            <img src={m.url} alt={`Photo ${i + 1}`} />
          ) : (
            <span className="lk-pved__blank" />
          )}
          <span className="lk-pved__idx">{m.kind === "VIDEO" ? <CirclePlay /> : `${i + 1}/${media.length}`}</span>
          {m.progress < 100 ? (
            <span className="lk-media__bar" role="progressbar" aria-label="Uploading" aria-valuenow={m.progress} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ width: `${m.progress}%` }} />
            </span>
          ) : (
            <span className="lk-pved__tools">
              {i > 0 ? (
                <button type="button" className="lk-pved__tool" aria-label="Move earlier" onClick={() => moveEarlier(m.id)}>
                  <ChevronLeft />
                </button>
              ) : null}
              <button type="button" className="lk-pved__tool" aria-label={`Remove ${m.kind === "VIDEO" ? "video" : "photo"} ${i + 1}`} onClick={() => removeMedia(m.id)}>
                <Xmark />
              </button>
            </span>
          )}
        </div>
      ))}
      {media.length < MAX_MEDIA ? (
        <button type="button" className="lk-pved__slide lk-pved__more" aria-label="Add another photo" onClick={() => fileInput.current?.click()}>
          <Plus width={20} height={20} />
          <span>Add more</span>
        </button>
      ) : null}
    </div>
  );

  const captionEl = (placeholder: string) => (
    <>
      <label className="lk-vh" htmlFor="caption">
        Caption
      </label>
      <textarea
        ref={captionRef}
        className="lk-pved__text"
        id="caption"
        rows={2}
        placeholder={placeholder}
        value={caption}
        onChange={(e) => {
          setCaption(e.target.value);
          changed();
        }}
      />
      <span className="lk-pved__count" data-over={caption.length > max || undefined}>
        {fmt(caption.length)}/{fmt(max)}
      </span>
    </>
  );

  const showChecks = touched || media.length > 0 || caption.length > 0;

  return (
    <div className="lk-np lk-fit">
      <header className="lk-np__head">
        <NextLink className="lk-np__back" href={backHref}>
          <ChevronLeft />
          <span>Comments</span>
        </NextLink>
        <h1 className="lk-np__title">New post</h1>
      </header>
      <section className="card lk-card lk-card--flush lk-np__card" aria-label="New post">
        <div className="lk-np__grid">
          <div className="lk-np__dest">
            <h2 className="lk-np__label">Post to</h2>
            <div className="lk-dest" role="group" aria-label="Post to">
              {connections.map((c) => {
                const label = c.provider === "INSTAGRAM" ? `@${c.handle ?? c.name}` : c.name;
                const avatar = (
                  <span className="lk-dest__avatar">
                    <UserAvatar name={c.name} src={c.provider === "INSTAGRAM" ? avatarUrl : null} size={28} />
                    <NetBadge provider={c.provider} />
                  </span>
                );
                if (c.status !== "CONNECTED")
                  return (
                    <span key={c.id} className="lk-dest__btn lk-dest__btn--off" aria-disabled="true">
                      {avatar}
                      {label}
                      <Button size="sm" variant="ghost" onPress={() => connect.open(c.provider, { reconnect: true })}>
                        Reconnect
                      </Button>
                    </span>
                  );
                const on = destinations.includes(c.id);
                return (
                  <button key={c.id} type="button" className="lk-dest__btn" aria-pressed={on} onClick={() => toggleDest(c.id)}>
                    {avatar}
                    <span>{label}</span>
                    <span className="lk-dest__check">
                      <Check />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="lk-np__editor lk-pub__editor">
            {!shownNet ? (
              <div className="lk-pv lk-pved lk-pved--empty">
                <p className="lk-small lk-muted">Choose where to post to start.</p>
              </div>
            ) : (
              <>
                {nets.length > 1 ? (
                  <Tabs className="lk-np__seg" selectedKey={shownNet} onSelectionChange={(k) => setPv(k as Provider)}>
                    <Tabs.ListContainer>
                      <Tabs.List aria-label="Show as">
                        <Tabs.Tab id="INSTAGRAM">
                          <LogoInstagram width={14} height={14} />
                          Instagram
                          <Tabs.Indicator />
                        </Tabs.Tab>
                        <Tabs.Tab id="FACEBOOK">
                          <LogoFacebook width={14} height={14} />
                          Facebook
                          <Tabs.Indicator />
                        </Tabs.Tab>
                      </Tabs.List>
                    </Tabs.ListContainer>
                  </Tabs>
                ) : null}
                {shownNet === "INSTAGRAM" && ig ? (
                  <div className="lk-pv lk-pved">
                    <div className="lk-pv__head">
                      <UserAvatar name={ig.name} src={avatarUrl} size={30} />
                      <strong className="lk-pv__name">{ig.handle ?? ig.name}</strong>
                    </div>
                    {mediaEl}
                    <div className="lk-pv__icons" aria-hidden>
                      <Heart width={20} height={20} />
                      <Comment width={20} height={20} />
                      <PaperPlane width={20} height={20} />
                      <span className="lk-pv__save">
                        <Bookmark width={20} height={20} />
                      </span>
                    </div>
                    <div className="lk-pved__cap">
                      <strong>{ig.handle ?? ig.name}</strong>
                      {captionEl("Write a caption…")}
                    </div>
                  </div>
                ) : fb ? (
                  <div className="lk-pv lk-pv--fb lk-pved">
                    <div className="lk-pv__head">
                      <UserAvatar name={fb.name} size={30} />
                      <div>
                        <strong className="lk-pv__name">{fb.name}</strong>
                        <div className="lk-xs lk-muted lk-pv__sub">
                          Just now · <Globe width={10} height={10} />
                        </div>
                      </div>
                    </div>
                    <div className="lk-pved__cap lk-pved__cap--fb">{captionEl("What's on your mind?")}</div>
                    {mediaEl}
                    <div className="lk-pv__icons lk-pv__icons--fb lk-small lk-muted" aria-hidden>
                      <span>
                        <Heart />
                        Like
                      </span>
                      <span>
                        <Comment />
                        Comment
                      </span>
                      <span>
                        <ArrowShapeTurnUpRight />
                        Share
                      </span>
                    </div>
                  </div>
                ) : null}
              </>
            )}
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPTED_UPLOAD_TYPES}
              multiple
              hidden
              onChange={(e) => {
                addFiles([...(e.target.files ?? [])]);
                e.target.value = "";
              }}
            />
          </div>
          <div className="lk-np__checks">
            {rejected.length ? (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>{rejected.length === 1 ? "1 file wasn't" : `${rejected.length} files weren't`} added</Alert.Title>
                  <Alert.Description>
                    <ul className="lk-rejects">
                      {rejected.map((r, i) => (
                        <li key={i}>
                          <strong>{r.name}</strong> {r.error}
                        </li>
                      ))}
                    </ul>
                  </Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}
            {showChecks && allChecks.length ? (
              <div className="lk-checks" aria-live="polite">
                {allChecks.map((c, i) => (
                  <div key={i} className={`lk-check lk-check--${c.level === "pending" ? "warning" : c.level}`}>
                    {c.level === "pending" ? <Spinner size="sm" color="current" /> : c.level === "error" ? <CircleExclamation /> : <TriangleExclamation />}
                    <span>
                      {c.net ? <strong className="lk-check__net">{c.net === "INSTAGRAM" ? "Instagram" : "Facebook"}:</strong> : null}
                      {c.net ? " " : null}
                      {c.text}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        <div className="lk-pubbar">
          <span className="lk-composer-foot__status" aria-live="polite">
            {saved ? (
              <>
                <Check />
                Draft saved
              </>
            ) : null}
          </span>
          <Button size="sm" variant="primary" isDisabled={!ok || uploading} isPending={publishing} onPress={() => void publish()}>
            <PaperPlane />
            {publishLabel(selected)}
          </Button>
        </div>
      </section>
    </div>
  );
}
