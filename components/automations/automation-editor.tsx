"use client";

import { Button, Label, Modal, Switch } from "@heroui/react";
import { CircleCheckFill, CircleExclamation, Heart, Plus, TrashBin, Xmark } from "@gravity-ui/icons";
import { useState, useTransition } from "react";
import { BoxField, SheetFooter, notify } from "@/components/ui";
import { saveAutomationAction } from "@/app/actions/automations";
import {
  AUTOMATION_LINK_TITLE_MAX,
  AUTOMATION_MAX_REPLIES,
  AUTOMATION_NAME_MAX,
  DM_MAX,
  KEYWORD_HINT,
  RULES_NOTE,
  normalizeKeyword,
} from "@/lib/data/automation-rules";
import type { Automation } from "@/lib/data/types";
import { TagChips } from "@/components/automations/tag-chips";
import { Segmented } from "@/components/automations/segmented";
import type { PickablePost } from "@/components/automations/comment-to-dm-section";

export interface EditorMe {
  handle: string;
  name: string;
  avatarUrl: string | null;
}

interface Draft {
  name: string;
  keywords: string[];
  posts: "ANY" | string[];
  replyOn: boolean;
  replies: string[];
  dm: string;
  link: { title: string; url: string };
}

type Errors = Partial<Record<"kw" | "posts" | "reply" | "dm" | "linkUrl", string>>;

const short = (t: string, n: number) => (t.length > n ? `${t.slice(0, n).trim()}…` : t);

function Av({ name, img, size }: { name: string; img?: string | null; size: number }) {
  return (
    <span className="lk-av" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {img ? <img src={img} alt="" /> : name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

function initialDraft(existing: Automation | null): Draft {
  if (existing) {
    return {
      name: existing.name,
      keywords: [...existing.keywords],
      posts: existing.posts === "ANY" ? "ANY" : [...existing.posts],
      replyOn: existing.replies.length > 0,
      replies: existing.replies.length ? [...existing.replies] : [""],
      dm: existing.dm,
      link: existing.link ? { ...existing.link } : { title: "", url: "" },
    };
  }
  // A new automation starts empty; the fields' placeholders show what goes where.
  return { name: "", keywords: [], posts: "ANY", replyOn: true, replies: [""], dm: "", link: { title: "", url: "" } };
}

export function AutomationEditor({
  existing,
  others,
  posts,
  me,
  onClose,
  onDelete,
}: {
  existing: Automation | null;
  others: Automation[];
  posts: PickablePost[];
  me: EditorMe;
  onClose: () => void;
  onDelete: (a: Automation) => void;
}) {
  const [d, setD] = useState<Draft>(() => initialDraft(existing));
  const [kwText, setKwText] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [picked, setPicked] = useState<string[]>(d.posts === "ANY" ? [] : d.posts);
  const [pending, startTransition] = useTransition();
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const clearError = (k: keyof Errors) => setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  const usedBy = (k: string) => others.find((a) => a.keywords.includes(k));

  const addKeyword = () => {
    const n = normalizeKeyword(kwText);
    if (!n) return;
    if ("error" in n) return setErrors((e) => ({ ...e, kw: n.error }));
    const other = usedBy(n.keyword);
    if (other) return setErrors((e) => ({ ...e, kw: `${n.keyword} is already used by “${other.name}”` }));
    if (!d.keywords.includes(n.keyword)) set({ keywords: [...d.keywords, n.keyword] });
    setKwText("");
  };

  const focusFirst = (errs: Errors) => {
    const ids = { kw: "au-kw", posts: "", reply: "au-reply-0", dm: "au-dm", linkUrl: "au-link-url" } as const;
    const first = (["kw", "posts", "reply", "dm", "linkUrl"] as const).find((k) => errs[k]);
    if (first === "posts") document.querySelector<HTMLElement>(".lk-autoed__posts button")?.focus();
    else if (first) document.getElementById(ids[first])?.focus();
  };

  const save = () => {
    let keywords = d.keywords;
    const pendingKw = normalizeKeyword(kwText);
    if (pendingKw && "keyword" in pendingKw && !keywords.includes(pendingKw.keyword)) keywords = [...keywords, pendingKw.keyword];
    if (pendingKw && "keyword" in pendingKw) setKwText("");
    if (keywords !== d.keywords) set({ keywords });

    const errs: Errors = {};
    const taken = keywords.map((k) => [k, usedBy(k)] as const).find(([, a]) => a);
    if (!keywords.length) errs.kw = "Add at least one keyword";
    else if (taken) errs.kw = `${taken[0]} is already used by “${taken[1]!.name}”`;
    if (d.posts !== "ANY" && !d.posts.length) errs.posts = "Choose at least one post, or Any post";
    const replies = d.replyOn ? d.replies.map((r) => r.trim()).filter(Boolean) : [];
    if (d.replyOn && !replies.length) errs.reply = "Write a reply, or turn the public reply off";
    if (!d.dm.trim()) errs.dm = "Write the DM";
    else if (d.dm.length > DM_MAX) errs.dm = `Keep the DM under ${DM_MAX.toLocaleString("en-US")} characters`;
    if (!d.link.url.trim() && d.link.title.trim()) errs.linkUrl = "Add a URL for this link, or clear the title";
    if (Object.keys(errs).length) {
      setErrors(errs);
      return void setTimeout(() => focusFirst(errs), 0);
    }

    startTransition(async () => {
      const r = await saveAutomationAction({
        id: existing?.id,
        name: d.name,
        keywords,
        posts: d.posts,
        replies: d.replyOn ? d.replies : [],
        dm: d.dm,
        link: d.link.url.trim() || d.link.title.trim() ? d.link : null,
      });
      if (!r.ok) {
        const fe = r.fieldErrors ?? {};
        const mapped: Errors = { kw: fe.keywords, posts: fe.posts, reply: fe.replies, dm: fe.dm, linkUrl: fe.linkUrl };
        if (!Object.values(mapped).some(Boolean)) return void notify({ title: r.error, tone: "danger" });
        setErrors(mapped);
        return void setTimeout(() => focusFirst(mapped), 0);
      }
      onClose();
      notify({
        title: existing ? "Automation saved" : "Automation is on",
        description: `New comments with ${r.data.keywords.join(", ")} get a DM${r.data.replies.length ? " and a reply" : ""}.`,
        tone: "success",
      });
    });
  };

  // ── Live Instagram preview ──
  const kw = d.keywords[0] || "PRICE";
  const reply = d.replyOn ? (d.replies.find((r) => r.trim()) ?? "").trim() : "";
  const linkTitle = d.link.title.trim() || (d.link.url.trim() ? "Open link" : "");

  return (
    <Modal.Backdrop className="lk-sheet-backdrop" isOpen onOpenChange={(open) => !open && !pending && onClose()}>
      <Modal.Container size="lg" scroll="inside">
        <Modal.Dialog className="lk-sheet lk-sheet--automation" aria-labelledby="au-title">
          <Modal.Header>
            <Modal.Heading id="au-title">{existing ? "Edit automation" : "New automation"}</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <div className="lk-autoed">
              <div className="lk-autoed__form">
                <BoxField
                  name="au-name"
                  label="Name"
                  value={d.name}
                  onChange={(v) => set({ name: v })}
                  placeholder="Moon jar price"
                  maxLength={AUTOMATION_NAME_MAX}
                  autoComplete="off"
                />
                <div className="lk-auto__field">
                  <BoxField
                    name="au-kw"
                    label="Keywords"
                    value={kwText}
                    onChange={(v) => {
                      setKwText(v);
                      clearError("kw");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === "," || (e.key === " " && kwText.trim())) {
                        e.preventDefault();
                        addKeyword();
                      } else if (e.key === "Backspace" && !kwText && d.keywords.length) set({ keywords: d.keywords.slice(0, -1) });
                    }}
                    description={KEYWORD_HINT}
                    error={errors.kw}
                    placeholder={d.keywords.length ? "Add another…" : "Type a word and press Enter"}
                    autoComplete="off"
                  />
                  <TagChips items={d.keywords} onRemove={(i) => set({ keywords: d.keywords.filter((_, j) => j !== i) })} />
                </div>

                <div className="lk-auto__field" role="group" aria-labelledby="au-posts-label">
                  <span className="lk-auto__label" id="au-posts-label">
                    Posts
                  </span>
                  <Segmented
                    label="Posts"
                    size="sm"
                    fullWidth
                    options={[
                      { id: "ANY", label: "Any post" },
                      { id: "SOME", label: "Specific posts" },
                    ]}
                    value={d.posts === "ANY" ? "ANY" : "SOME"}
                    onChange={(v) => {
                      if (d.posts !== "ANY") setPicked(d.posts);
                      set({ posts: v === "ANY" ? "ANY" : d.posts === "ANY" ? [...picked] : d.posts });
                      clearError("posts");
                    }}
                  />
                  {d.posts === "ANY" ? (
                    <p className="lk-auto__hint">Every Instagram post, including new ones.</p>
                  ) : posts.length ? (
                    <div className="lk-autoed__posts" role="group" aria-label="Choose posts">
                      {posts.map((p) => {
                        const on = (d.posts as string[]).includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            className="lk-autopost"
                            aria-pressed={on}
                            onClick={() => {
                              const cur = d.posts as string[];
                              set({ posts: on ? cur.filter((x) => x !== p.id) : [...cur, p.id] });
                              clearError("posts");
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {p.imageUrl ? <img src={p.imageUrl} alt="" /> : <i className="lk-autopost__ph" />}
                            <span>{short(p.caption, 40)}</span>
                            <CircleCheckFill className="lk-autopost__tick" aria-hidden />
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="lk-auto__hint">No Instagram posts yet. Choose Any post, or publish one first.</p>
                  )}
                  {errors.posts && (
                    <p className="lk-auto__error" role="alert">
                      <CircleExclamation aria-hidden />
                      {errors.posts}
                    </p>
                  )}
                </div>

                <div className="lk-auto__field" role="group" aria-labelledby="au-reply-label">
                  <div className="lk-row lk-row--between">
                    <span className="lk-auto__label" id="au-reply-label">
                      Public reply <span className="lk-muted">(optional)</span>
                    </span>
                    <Switch
                      size="sm"
                      isSelected={d.replyOn}
                      onChange={(on) => {
                        set({ replyOn: on });
                        clearError("reply");
                      }}
                    >
                      <Switch.Content>
                        <Label className="lk-vh">Reply to the comment publicly</Label>
                        <Switch.Control>
                          <Switch.Thumb />
                        </Switch.Control>
                      </Switch.Content>
                    </Switch>
                  </div>
                  {d.replyOn ? (
                    <>
                      {d.replies.map((r, i) => (
                        <div key={i} className="lk-autoed__variant">
                          <BoxField
                            name={`au-reply-${i}`}
                            label={d.replies.length > 1 ? `Reply ${i + 1}` : "Reply"}
                            value={r}
                            onChange={(v) => {
                              set({ replies: d.replies.map((x, j) => (j === i ? v : x)) });
                              clearError("reply");
                            }}
                            placeholder="Thanks! Please check your DMs"
                            error={i === 0 ? errors.reply : undefined}
                          />
                          {d.replies.length > 1 && (
                            <Button
                              isIconOnly
                              variant="ghost"
                              size="sm"
                              aria-label={`Remove reply ${i + 1}`}
                              onPress={() => set({ replies: d.replies.filter((_, j) => j !== i) })}
                            >
                              <Xmark />
                            </Button>
                          )}
                        </div>
                      ))}
                      <div className="lk-row lk-row--between lk-row--wrap">
                        <p className="lk-auto__hint" style={{ margin: 0 }}>
                          {d.replies.length > 1
                            ? "Linkee picks one at random, so your replies don't all look the same."
                            : "Add a few versions so your replies don't all look the same."}
                        </p>
                        {d.replies.length < AUTOMATION_MAX_REPLIES && (
                          <Button variant="ghost" size="sm" onPress={() => set({ replies: [...d.replies, ""] })}>
                            <Plus aria-hidden />
                            Add another reply
                          </Button>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="lk-auto__hint">Off. Only the DM is sent.</p>
                  )}
                </div>

                <div className="lk-auto__field" role="group" aria-labelledby="au-dm-label">
                  <span className="lk-auto__label" id="au-dm-label">
                    DM
                  </span>
                  <BoxField
                    name="au-dm"
                    label="Message"
                    value={d.dm}
                    onChange={(v) => {
                      set({ dm: v });
                      clearError("dm");
                    }}
                    multiline
                    maxLength={DM_MAX}
                    placeholder="Hi! Here's the link you asked for:"
                    error={errors.dm}
                  />
                  <div className="lk-autoed__pair">
                    <BoxField
                      name="au-link-title"
                      label="Link title"
                      value={d.link.title}
                      onChange={(v) => {
                        set({ link: { ...d.link, title: v } });
                        clearError("linkUrl");
                      }}
                      placeholder="Shop now"
                      maxLength={AUTOMATION_LINK_TITLE_MAX}
                      autoComplete="off"
                    />
                    <BoxField
                      name="au-link-url"
                      label="URL"
                      value={d.link.url}
                      onChange={(v) => {
                        set({ link: { ...d.link, url: v } });
                        clearError("linkUrl");
                      }}
                      placeholder="yoursite.com/shop"
                      inputMode="url"
                      autoComplete="off"
                      error={errors.linkUrl}
                    />
                  </div>
                  <p className="lk-auto__hint">Optional. The link shows as a button under your message.</p>
                </div>
                <p className="lk-auto__note">{RULES_NOTE}</p>
                {existing && (
                  <Button variant="ghost" size="sm" className="lk-autoed__delete text-danger" onPress={() => onDelete(existing)}>
                    <TrashBin aria-hidden />
                    Delete automation
                  </Button>
                )}
              </div>

              <figure className="lk-autoed__preview">
                <figcaption className="lk-auto__label">Preview</figcaption>
                <div aria-live="off">
                  <div className="lk-igthread">
                    <div className="lk-igc">
                      <Av name={me.name} img={me.avatarUrl} size={32} />
                      <div className="lk-igc__body">
                        <b>{me.handle}</b>
                        <p>Comment {kw} to get the link in your DMs!</p>
                      </div>
                    </div>
                    <div className="lk-igc">
                      <Av name="follower" size={32} />
                      <div className="lk-igc__body">
                        <b>follower</b> <span className="lk-igc__time">Now</span>
                        <p>{kw}</p>
                        <span className="lk-igc__act">Reply</span>
                      </div>
                      <Heart className="lk-igc__like" aria-hidden />
                    </div>
                    {reply && (
                      <div className="lk-igc lk-igc--nested">
                        <Av name={me.name} img={me.avatarUrl} size={28} />
                        <div className="lk-igc__body">
                          <b>{me.handle}</b> <span className="lk-igc__time">Now</span>
                          <p>{reply}</p>
                          <span className="lk-igc__act">Reply</span>
                        </div>
                        <Heart className="lk-igc__like" aria-hidden />
                      </div>
                    )}
                  </div>
                  <div className="lk-igdm" style={{ marginTop: 10 }}>
                    <div className="lk-igdm__head">
                      <Av name="follower" size={24} />
                      <b>follower</b>
                      <span className="lk-muted">· DM from {me.handle}</span>
                    </div>
                    <div className="lk-igdm__bubble">
                      {d.dm.trim() ? <p>{d.dm.trim()}</p> : <p className="lk-igdm__empty">Your message shows here</p>}
                      {linkTitle && <span className="lk-igdm__btn">{linkTitle}</span>}
                    </div>
                  </div>
                </div>
              </figure>
            </div>
          </Modal.Body>
          <SheetFooter onCancel={onClose} onSave={save} isPending={pending} />
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
