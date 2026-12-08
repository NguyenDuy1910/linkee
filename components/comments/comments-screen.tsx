"use client";

import { ArrowRight, ArrowsRotateRight, CircleCheck, Comments as CommentsIcon, Lock, PaperPlane, Plus, Sparkles, TriangleExclamation } from "@gravity-ui/icons";
import { Alert, Button, buttonVariants, Spinner } from "@heroui/react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  checkForNewCommentsAction,
  postAllAction,
  saveReplyDraftAction,
  sendReplyAction,
  setReplyTargetAction,
  setCategoryAction,
  skipAction,
  unskipAction,
  writeAiDraftAction,
} from "@/app/actions/comments";
import { LogoFacebook, LogoInstagram } from "@/components/icons/brand-icons";
import { notify, useConnect, useUpgrade } from "@/components/ui";
import { CATEGORIES, categoryLabel, DM_MAX, isIncoming, type ReplyMode } from "@/lib/data/comment-rules";
import type { Category } from "@/lib/data/types";
import { CommentItem, type CommentHandlers, type ReplyBoxState } from "./comment-item";
import { MediaThumb } from "./media-thumb";
import { PostHead } from "./post-head";
import type { CommentsScreenProps, ConvoView, PostView } from "./types";

/**
 * Comments — built around posts. Pick a post on the left; on the right is the post and its comment
 * threads, as Instagram shows them. Every waiting thread has its reply box right under it, already
 * holding an AI draft (Pro, written one after another when the post opens). Answer by reading down the
 * list and pressing Post, or Post all for every ready draft at once.
 */

const PAGE = 20; // waiting threads shown at once; "Show 20 more" reveals the next ones
type Filter = "ALL" | Category;
type Box = { text: string; ai: boolean; edited: boolean };
/** A reply box's words. `key` = the comment it answers, so a new comment (or Reply on another) starts fresh. */
type DraftState = Box & { key: string };
/** Reply clicked on a comment, shown before the server confirms; dropped when a newer comment arrives. */
type Target = { commentId: string; author: string; last: string };
type Bulk = { postId: string; phase: "confirm" } | { postId: string; phase: "sending"; done: number; total: number };

const EMPTY: Box = { text: "", ai: false, edited: false };
function sleep(ms: number): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  setTimeout(resolve, ms);
  return promise;
}
const lastInKey = (c: ConvoView) => [...c.events].reverse().find(isIncoming)?.id ?? c.id;
const draftKey = (c: ConvoView) => `${lastInKey(c)}:${c.answerCommentId ?? ""}`;
/** The box's leading @mention, replaced when Reply is clicked on someone else. */
const LEADING_MENTION = /^\s*@[\w.]+\s*/;
function without<T>(record: Record<string, T>, key: string): Record<string, T> {
  const next = { ...record };
  delete next[key];
  return next;
}
const toggle = (set: Set<string>, id: string, on: boolean) => {
  const next = new Set(set);
  if (on) next.add(id);
  else next.delete(id);
  return next;
};
const isBusy = (p: PostView) => p.targets.some((t) => t.status === "PENDING" || t.status === "PUBLISHING");
const shortCaption = (caption: string) => `${caption.split(" ").slice(0, 4).join(" ")}…`;

/** The box as the server left it (one stored draft per conversation). */
function fromServer(c: ConvoView): DraftState {
  return { key: draftKey(c), ...(c.draft ? { text: c.draft.text, ai: c.draft.fromAi, edited: false } : EMPTY) };
}
function draftFor(c: ConvoView, drafts: Record<string, DraftState>): DraftState {
  const d = drafts[c.id];
  return d && d.key === draftKey(c) ? d : fromServer(c);
}
/** Where to open: the newest post someone is waiting on, otherwise the newest post. */
function defaultPost(posts: PostView[], convos: ConvoView[]): string | null {
  return (posts.find((p) => convos.some((c) => c.postId === p.id && c.status === "WAITING")) ?? posts[0])?.id ?? null;
}

export function CommentsScreen(props: CommentsScreenProps) {
  const { plan, avatarUrl, connections, autoReplyOn, posts, initialPostId, upgradeFor } = props;
  const [targets, setTargets] = useState<Record<string, Target>>({});
  const convos = props.convos.map((c) => {
    const t = targets[c.id];
    return t && t.last === lastInKey(c) ? { ...c, answerCommentId: t.commentId, answerTo: t.author } : c;
  });
  const router = useRouter();
  const upgrade = useUpgrade();
  const connect = useConnect();

  const ig = connections.find((c) => c.provider === "INSTAGRAM") ?? null;
  const connected = ig?.status === "CONNECTED";
  const broken = !!ig && !connected;
  const pro = plan === "PRO";
  const aiOn = pro && connected && props.aiAvailable;
  const canPublish = pro && connections.some((c) => c.status === "CONNECTED");
  const handle = ig?.handle ?? ig?.name ?? props.userName;

  const validInitial = initialPostId && posts.some((p) => p.id === initialPostId) ? initialPostId : null;
  const [postId, setPostId] = useState<string | null>(() => validInitial ?? defaultPost(posts, convos));
  const [seenInitial, setSeenInitial] = useState(validInitial);
  const [cat, setCat] = useState<Filter>("ALL");
  const [active, setActive] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, DraftState>>({});
  const [gen, setGen] = useState<Set<string>>(new Set());
  const [aiErr, setAiErr] = useState<Record<string, string>>({});
  const [rowState, setRowState] = useState<Record<string, "sending" | "failed">>({});
  /** Where each box's last send went: Post ("public") or DM. Retry goes the same way. */
  const [sentVia, setSentVia] = useState<Record<string, ReplyMode>>({});
  const [sendErr, setSendErr] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [stay, setStay] = useState<Set<string>>(new Set());
  const [confirmFor, setConfirmFor] = useState<string | null>(null);
  const [catEdit, setCatEdit] = useState<string | null>(null);
  const [bulk, setBulk] = useState<Bulk | null>(null);
  const [shown, setShown] = useState({ post: null as string | null, cat: "ALL" as Filter, n: PAGE });
  const [run, setRun] = useState({ done: 0, total: 0, on: false });
  const [leftOverride, setLeftOverride] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);
  const aiLeft = leftOverride ?? props.aiLeft;

  // The plan changed (upgrade): boxes start over from what the server offers on this plan.
  const [seenPlan, setSeenPlan] = useState(plan);
  if (plan !== seenPlan) {
    setSeenPlan(plan);
    setDrafts({});
    setLeftOverride(null);
  }
  // A link to another post (?post=, e.g. after New post) opens it.
  if (validInitial && validInitial !== seenInitial) {
    setSeenInitial(validInitial);
    if (validInitial !== postId) choosePostState(validInitial);
  }
  // The open post disappeared (e.g. Instagram disconnected): open the default one.
  if (postId !== null && !posts.some((p) => p.id === postId)) {
    choosePostState(defaultPost(posts, convos));
  } else if (postId === null && posts.length) {
    choosePostState(defaultPost(posts, convos));
  }

  function choosePostState(id: string | null) {
    setPostId(id);
    setCat("ALL");
    setActive(null);
    setBulk(null);
    setConfirmFor(null);
    setCatEdit(null);
    setStay(new Set());
  }

  // ── Derived ─────────────────────────────────────────────────────────────
  const post = posts.find((p) => p.id === postId) ?? null;
  const ofPostAll = convos.filter((c) => c.postId === postId);
  const isTop = (c: ConvoView) => c.status === "WAITING" || stay.has(c.id);
  // Waiting threads come first (one answered just now keeps its place); the rest keep Instagram's order.
  const ofPost = [...ofPostAll.filter(isTop), ...ofPostAll.filter((c) => !isTop(c))];
  const inTab = (c: ConvoView) => cat === "ALL" || c.category === cat;
  const limit = shown.post === postId && shown.cat === cat ? shown.n : PAGE;
  const visible = ofPost.filter(inTab);
  const topAll = visible.filter(isTop);
  const top = topAll.slice(0, limit);
  const more = Math.max(0, topAll.length - limit);
  const rest = visible.filter((c) => !isTop(c));
  const waitingOn = (id: string) => convos.filter((c) => c.postId === id && c.status === "WAITING").length;
  const waitingHere = post ? waitingOn(post.id) : 0;
  const totalWaiting = convos.filter((c) => c.status === "WAITING").length;
  const hasBox = (c: ConvoView) => c.status === "WAITING" || open.has(c.id);
  const ready = top.filter((c) => {
    const d = draftFor(c, drafts);
    return c.status === "WAITING" && d.text.trim() && !gen.has(c.id) && rowState[c.id] !== "sending";
  });
  const igOnPost = !!post && post.targets.some((t) => t.provider === "INSTAGRAM");
  const activeId = active && top.concat(rest).some((c) => c.id === active && hasBox(c)) ? active : (top.find(hasBox)?.id ?? null);

  // ── Latest values for async flows (AI draft queue, keyboard) ──────────────
  const live = useRef({ convos, drafts, gen, postId, aiOn, aiLeft, top, activeId });
  useLayoutEffect(() => {
    live.current = { convos, drafts, gen, postId, aiOn, aiLeft, top, activeId };
  });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // ── Focus requests (after an answer, focus the next waiting box) ─────────
  const focusReq = useRef<{ id: string; target: "box" | "row" | "keep" } | null>(null);
  useEffect(() => {
    const req = focusReq.current;
    if (!req) return;
    focusReq.current = null;
    const el =
      req.target === "box"
        ? document.getElementById(`rb-${req.id}`)
        : req.target === "keep"
          ? document.querySelector<HTMLElement>(`[data-keep-for="${CSS.escape(req.id)}"]`)
          : document.querySelector<HTMLElement>(`[data-cmt="${CSS.escape(req.id)}"]`);
    el?.focus({ preventScroll: true });
    document.querySelector(`[data-cmt="${CSS.escape(req.id)}"]`)?.scrollIntoView({ block: "nearest" });
  });

  // ── Box updates ───────────────────────────────────────────────────────────
  function updateDraft(c: ConvoView, fn: (d: DraftState) => DraftState) {
    setDrafts((prev) => ({ ...prev, [c.id]: fn(draftFor(c, prev)) }));
  }
  const convoById = (id: string) => live.current.convos.find((c) => c.id === id);

  // Typing is saved debounced (per box) so drafts survive a reload.
  const saveTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  function saveLater(id: string, box: Box) {
    clearTimeout(saveTimers.current.get(id));
    saveTimers.current.set(
      id,
      setTimeout(() => {
        saveTimers.current.delete(id);
        void saveReplyDraftAction(id, box.text, box.ai);
      }, 600),
    );
  }

  // ── AI drafts: written for every waiting comment on the open post, one after another ──
  const queue = useRef<string[]>([]);
  const runId = useRef(0);
  const pumping = useRef<number | null>(null);
  const tried = useRef(new Set<string>()); // `${id}:${key}` already auto-drafted
  const streams = useRef(new Map<string, number>()); // typing cancels a draft streaming into the box
  const runCount = useRef({ done: 0, total: 0 });

  async function writeDraft(id: string): Promise<boolean> {
    const c = convoById(id);
    if (!c) return false;
    setGen((s) => toggle(s, id, true));
    setAiErr((s) => without(s, id));
    setConfirmFor((f) => (f === id ? null : f));
    const res = await writeAiDraftAction(id);
    if (!mounted.current) return false;
    setGen((s) => toggle(s, id, false));
    if (!res.ok) {
      setAiErr((s) => ({ ...s, [id]: res.error }));
      return false;
    }
    setLeftOverride(res.data.left);
    const full = res.data.text;
    const token = (streams.current.get(id) ?? 0) + 1;
    streams.current.set(id, token);
    // Stream it in, like the model does; stop if the creator starts typing.
    for (let i = 4; i < full.length; i += 4) {
      if (!mounted.current || streams.current.get(id) !== token) return true;
      const text = full.slice(0, i);
      updateDraft(c, (d) => ({ ...d, text, ai: true, edited: false }));
      await sleep(12);
    }
    if (streams.current.get(id) !== token) return true;
    updateDraft(c, (d) => ({ ...d, text: full, ai: true, edited: false }));
    return true;
  }

  function enqueue(ids: string[]) {
    const now = live.current;
    if (!now.aiOn) return;
    const add = ids.filter((id) => {
      const c = convoById(id);
      if (!c || queue.current.includes(id) || now.gen.has(id)) return false;
      const d = draftFor(c, now.drafts);
      const key = `${id}:${d.key}`;
      if (d.text.trim() || tried.current.has(key)) return false;
      tried.current.add(key);
      return true;
    });
    if (!add.length) return;
    if (pumping.current !== runId.current) {
      runId.current += 1;
      runCount.current = { done: 0, total: 0 };
    }
    queue.current.push(...add);
    runCount.current.total += add.length;
    setRun({ ...runCount.current, on: true });
    if (pumping.current !== runId.current) void pump();
  }

  async function pump() {
    const me = (pumping.current = runId.current);
    while (queue.current.length && runId.current === me && mounted.current) {
      if (live.current.aiLeft <= 0) {
        untryQueue();
        break;
      }
      const id = queue.current.shift() as string;
      const c = convoById(id);
      if (!c || c.status !== "WAITING" || draftFor(c, live.current.drafts).text.trim()) {
        runCount.current.done += 1;
        continue;
      }
      const ok = await writeDraft(id);
      if (runId.current !== me) break;
      runCount.current.done += 1;
      setRun({ ...runCount.current, on: true });
      // AI is down: that row says so; every box still works by hand.
      if (!ok) untryQueue();
    }
    if (pumping.current === me) {
      pumping.current = null;
      runCount.current = { done: 0, total: 0 };
      if (mounted.current) setRun({ done: 0, total: 0, on: false });
    }
  }
  /** Drafts not started yet are written next time the post opens. */
  function untryQueue() {
    for (const id of queue.current) {
      const c = convoById(id);
      if (c) tried.current.delete(`${id}:${draftFor(c, live.current.drafts).key}`);
    }
    queue.current = [];
  }
  function stopDrafts() {
    untryQueue();
    runId.current += 1;
    pumping.current = null;
    runCount.current = { done: 0, total: 0 };
    setRun({ done: 0, total: 0, on: false });
  }

  // Opening a post (or a comment arriving on it) drafts every waiting comment, top to bottom.
  const waitingKey = ofPost
    .filter((c) => c.status === "WAITING")
    .map((c) => `${c.id}:${lastInKey(c)}`)
    .join(",");
  useEffect(() => {
    enqueue(waitingKey ? waitingKey.split(",").map((k) => k.split(":")[0]) : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the waiting set or AI access changes
  }, [waitingKey, aiOn]);
  useEffect(() => stopDrafts, [postId]); // eslint-disable-line react-hooks/exhaustive-deps -- leaving the post stops its queue

  // ── Publishing in the background: poll while a target is in flight, toast when it settles ──
  const anyBusy = posts.some(isBusy);
  useEffect(() => {
    if (!anyBusy) return;
    const t = setInterval(() => router.refresh(), 800);
    return () => clearInterval(t);
  }, [anyBusy, router]);
  const busySeen = useRef(new Set<string>());
  useEffect(() => {
    for (const p of posts) {
      if (isBusy(p)) busySeen.current.add(p.id);
      else if (busySeen.current.delete(p.id)) {
        const failed = p.targets.some((t) => t.status === "FAILED");
        notify(
          failed
            ? { title: "Published, with one issue", description: "Facebook didn't accept it yet. Retry is on the post.", tone: "warning" }
            : { title: "Your post is live", description: `Posted to ${p.targets.length === 1 ? "1 place" : `${p.targets.length} places`}.`, tone: "success" },
        );
      }
    }
  }, [posts]);

  // Arrived from New post without access (Free): the upgrade dialog, once.
  useEffect(() => {
    if (!upgradeFor) return;
    upgrade.open(upgradeFor);
    const url = new URL(window.location.href);
    url.searchParams.delete("upgrade");
    window.history.replaceState(null, "", url);
  }, [upgradeFor]); // eslint-disable-line react-hooks/exhaustive-deps -- open once per arrival

  // Keep ?post= in the address bar so a reload (or New post's back link) returns here.
  useEffect(() => {
    if (!postId) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("post") === postId) return;
    url.searchParams.set("post", postId);
    window.history.replaceState(null, "", url);
  }, [postId]);

  // ── Actions ───────────────────────────────────────────────────────────────
  function openPost(id: string) {
    choosePostState(id);
    requestAnimationFrame(() => document.querySelector(`[data-rail] [data-post="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" }));
  }

  /** After a row is answered: the next box waiting below it (or above), ready to type. */
  function moveOn(c: ConvoView) {
    const rows = live.current.top;
    const i = rows.findIndex((x) => x.id === c.id);
    const next = rows.slice(i + 1).find((x) => x.status === "WAITING" && x.id !== c.id) ?? rows.find((x) => x.status === "WAITING" && x.id !== c.id);
    setActive(next?.id ?? null);
    if (next) focusReq.current = { id: next.id, target: "box" };
  }

  function markAnswered(id: string) {
    setRowState((r) => without(r, id));
    setOpen((s) => toggle(s, id, false));
    setAiErr((s) => without(s, id));
    setStay((s) => toggle(s, id, true));
    setTargets((t) => without(t, id));
    const c = convoById(id);
    if (c) updateDraft(c, (d) => ({ ...d, ...EMPTY }));
  }

  /** Sends the box's words: Post (a public reply under the comment) or DM. */
  async function postRow(id: string, via: ReplyMode) {
    const c = convoById(id);
    if (!c) return;
    const d = draftFor(c, live.current.drafts);
    const text = d.text.trim();
    if (!text || live.current.gen.has(id) || rowState[id] === "sending" || !connected) return;
    if (via === "dm" && (!c.dmAllowed || text.length > DM_MAX)) return; // never try a DM Instagram wouldn't deliver
    const wasWaiting = c.status === "WAITING";
    const who = c.answerTo ?? c.person;
    clearTimeout(saveTimers.current.get(id));
    setSentVia((v) => ({ ...v, [id]: via }));
    setRowState((r) => ({ ...r, [id]: "sending" }));
    const res = await sendReplyAction({ convoId: id, via, text, fromAi: d.ai });
    if (!mounted.current) return;
    if (!res.ok) {
      setRowState((r) => ({ ...r, [id]: "failed" }));
      setSendErr((e) => ({ ...e, [id]: res.error }));
      return;
    }
    markAnswered(id);
    if (wasWaiting) moveOn(c);
    notify({
      title: via === "dm" ? "DM sent" : "Reply posted",
      description: via === "dm" ? `Delivered to ${who}'s Instagram messages.` : `Replied to ${who} in the thread on Instagram.`,
      tone: "success",
      timeout: 2200,
    });
  }

  async function postAll() {
    if (!postId) return;
    const list = ready;
    if (!list.length) return setBulk(null);
    const items = list.map((c) => {
      const box = draftFor(c, drafts);
      clearTimeout(saveTimers.current.get(c.id));
      return { convoId: c.id, text: box.text, fromAi: box.ai };
    });
    setBulk({ postId, phase: "sending", done: 0, total: list.length });
    setSentVia((v) => ({ ...v, ...Object.fromEntries(list.map((c) => [c.id, "public" as const])) }));
    setRowState((r) => ({ ...r, ...Object.fromEntries(list.map((c) => [c.id, "sending" as const])) }));
    const tick = setInterval(() => setBulk((b) => (b?.phase === "sending" ? { ...b, done: Math.min(b.done + 1, b.total - 1) } : b)), 420);
    const res = await postAllAction(postId, items);
    clearInterval(tick);
    if (!mounted.current) return;
    setBulk(null);
    if (!res.ok) {
      setRowState((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !list.some((c) => c.id === k))));
      notify({ title: res.error, tone: "danger" });
      return;
    }
    let ok = 0;
    let bad = 0;
    for (const item of list) {
      const r = res.data.find((x) => x.convoId === item.id);
      if (r?.ok) {
        ok += 1;
        markAnswered(item.id);
      } else if (r) {
        bad += 1;
        setRowState((s) => ({ ...s, [item.id]: "failed" }));
        setSendErr((e) => ({ ...e, [item.id]: r.error }));
      } else setRowState((s) => without(s, item.id));
    }
    if (!bad) notify({ title: `${ok} ${ok === 1 ? "reply" : "replies"} posted`, description: "Each one is in its thread on Instagram.", tone: "success", timeout: 2800 });
    else {
      notify({ title: `${ok} posted, ${bad} didn't go through`, description: "Retry is under that thread.", tone: "warning", timeout: 4200 });
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-post-error] [data-retry]")?.focus({ preventScroll: true }));
    }
  }

  async function skip(id: string) {
    const c = convoById(id);
    if (!c) return;
    const res = await skipAction(id);
    if (!res.ok) return notify({ title: res.error, tone: "danger" });
    setRowState((r) => without(r, id)); // a failed reply that's skipped stops asking for Retry
    setStay((s) => toggle(s, id, true));
    moveOn(c);
    notify({ title: "Skipped", action: { label: "Undo", onPress: () => void unskipAction(id) } });
  }

  async function recategorize(id: string, next: Category) {
    const c = convoById(id);
    setCatEdit(null);
    if (!c || c.category === next) return;
    const prev = c.category;
    const prevBy = c.categoryByYou;
    const res = await setCategoryAction(id, next);
    if (!res.ok) return notify({ title: res.error, tone: "danger" });
    if (cat !== "ALL" && cat !== next)
      notify({ title: `Moved to ${categoryLabel(next)}`, timeout: 3000, action: { label: "Undo", onPress: () => void setCategoryAction(id, prev, prevBy) } });
  }

  function newDraft(id: string, force = false) {
    const c = convoById(id);
    if (!c) return;
    const d = draftFor(c, live.current.drafts);
    // Never overwrite words the creator typed without asking.
    if (!force && d.text.trim() && (!d.ai || d.edited)) {
      setConfirmFor(id);
      focusReq.current = { id, target: "keep" };
      return;
    }
    void writeDraft(id);
  }

  async function checkNew() {
    setChecking(true);
    const res = await checkForNewCommentsAction();
    setChecking(false);
    if (!res.ok) return notify({ title: res.error, tone: "danger" });
    const { count, postId: newOn, caption } = res.data;
    if (count)
      notify({
        title: `${count} new ${count === 1 ? "comment" : "comments"}`,
        description: caption ? `On “${shortCaption(caption)}”` : undefined,
        action: newOn ? { label: "Open", onPress: () => openPost(newOn) } : undefined,
      });
    else notify({ title: "You're up to date", description: "No new comments since the last check.", timeout: 2200 });
  }

  const on: CommentHandlers = {
    onText(id, text) {
      const c = convoById(id);
      if (!c) return;
      const cur = draftFor(c, live.current.drafts);
      streams.current.set(id, (streams.current.get(id) ?? 0) + 1);
      // Cleared the AI draft? What comes next is the creator's own words.
      const box: Box = !text.trim() ? { text, ai: false, edited: false } : { text, ai: cur.ai, edited: cur.ai ? true : cur.edited };
      updateDraft(c, (x) => ({ ...x, ...box }));
      saveLater(id, box);
    },
    onSubmit: (id, via) => void postRow(id, via),
    onNewDraft: (id) => newDraft(id),
    onUpgradeAi: () => upgrade.open("AI drafts"),
    onSkip: (id) => void skip(id),
    onClose: (id) => setOpen((s) => toggle(s, id, false)),
    onKeep(id) {
      setConfirmFor(null);
      focusReq.current = { id, target: "box" };
    },
    onReplace(id) {
      setConfirmFor(null);
      newDraft(id, true);
    },
    onReply(id, commentId) {
      const c = convoById(id);
      const e = c?.events.find((x) => x.id === commentId);
      if (!c || e?.type !== "COMMENT") return;
      setOpen((s) => toggle(s, id, true));
      setActive(id);
      focusReq.current = { id, target: "box" };
      const next: ConvoView = { ...c, answerCommentId: commentId, answerTo: e.author };
      setTargets((t) => ({ ...t, [id]: { commentId, author: e.author, last: lastInKey(c) } }));
      const cur = draftFor(c, live.current.drafts);
      const mention = `@${e.author.replace(/^@/, "")} `;
      const typed = !!cur.text.trim() && (!cur.ai || cur.edited);
      // Your own words stay; only the @mention in front changes. An untouched AI draft is rewritten for this comment.
      const box: Box = typed ? { text: mention + cur.text.replace(LEADING_MENTION, ""), ai: false, edited: false } : { text: mention, ai: false, edited: false };
      streams.current.set(id, (streams.current.get(id) ?? 0) + 1);
      setDrafts((prev) => ({ ...prev, [id]: { ...box, key: draftKey(next) } }));
      const redraft = !typed && live.current.aiOn && c.status === "WAITING";
      if (!redraft) saveLater(id, box);
      void setReplyTargetAction(id, commentId).then((res) => {
        if (!mounted.current) return;
        if (!res.ok) {
          setTargets((t) => without(t, id));
          notify({ title: res.error, tone: "danger" });
          return;
        }
        if (redraft) void writeDraft(id);
        router.refresh();
      });
    },
    onCatEdit(id) {
      setCatEdit(id);
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-setcat-for="${CSS.escape(id)}"][aria-checked="true"]`)?.focus());
    },
    onSetCat: (id, next) => void recategorize(id, next),
    onFocusBox: (id) => setActive(id),
  };

  // Keyboard: J/K moves between reply boxes, Enter types in one, Esc steps back out, ⌘/Ctrl+Enter posts it.
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});
  useLayoutEffect(() => {
    keyHandler.current = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const t = e.target as HTMLElement;
      const inBox = t.dataset?.rbText;
      const onRow = t.matches?.("[data-cmt]") ? t.dataset.cmt : undefined;
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        const id = inBox ?? onRow;
        if (id) {
          e.preventDefault();
          void postRow(id, "public");
        }
        return;
      }
      if (inBox && e.key === "Escape") {
        e.preventDefault();
        t.closest<HTMLElement>("[data-cmt]")?.focus();
        return;
      }
      if (onRow && e.key === "Enter") {
        const box = document.getElementById(`rb-${onRow}`);
        if (box) {
          e.preventDefault();
          box.focus();
        }
        return;
      }
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k !== "j" && k !== "k") return;
      const rows = [...document.querySelectorAll<HTMLElement>("[data-cmt]")].filter((el) => el.querySelector("[data-rb]"));
      if (!rows.length) return;
      const i = rows.findIndex((el) => el.dataset.cmt === live.current.activeId);
      const n = rows[i < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, i + (k === "j" ? 1 : -1)))];
      e.preventDefault();
      setActive(n.dataset.cmt ?? null);
      n.focus({ preventScroll: true });
      n.scrollIntoView({ block: "nearest" });
    };
  });
  useEffect(() => {
    const fn = (e: KeyboardEvent) => keyHandler.current(e);
    document.addEventListener("keydown", fn);
    return () => document.removeEventListener("keydown", fn);
  }, []);

  // ── Render ────────────────────────────────────────────────────────────────
  if (!connections.length) {
    return (
      <>
        <h1 className="lk-vh">Comments</h1>
        <section className="card lk-card">
          <div className="lk-empty">
            <div className="lk-empty__icon lk-empty__icon--accent">
              <CommentsIcon width={20} height={20} />
            </div>
            <h2>Your posts and their comments, together</h2>
            <p>Connect Instagram to answer comments, and Instagram or a Facebook Page to publish. Nothing is posted without you.</p>
            <div className="lk-row lk-row--wrap lk-cm__connect">
              <Button variant="primary" onPress={() => connect.open("INSTAGRAM")}>
                <LogoInstagram width={16} height={16} />
                Connect Instagram
              </Button>
              <Button variant="tertiary" onPress={() => connect.open("FACEBOOK")}>
                <LogoFacebook width={16} height={16} />
                Connect a Facebook Page
              </Button>
            </div>
            <p className="lk-xs lk-muted">Instagram needs a professional account (Business or Creator).</p>
          </div>
        </section>
      </>
    );
  }

  const newPostHref = `/dashboard/comments/new${postId ? `?from=${encodeURIComponent(postId)}` : ""}`;
  const newPost = !pro ? (
    <Button size="sm" variant="primary" onPress={() => upgrade.open("New post")} aria-label="New post (Pro)">
      <Lock />
      New post
    </Button>
  ) : canPublish ? (
    <NextLink href={newPostHref} className={buttonVariants({ variant: "primary", size: "sm" })} data-new-post="">
      <Plus />
      New post
    </NextLink>
  ) : (
    <Button size="sm" variant="primary" isDisabled aria-label="New post (reconnect an account to publish)">
      <Plus />
      New post
    </Button>
  );

  const statusLine = broken ? (
    <>
      <TriangleExclamation aria-hidden />
      Reconnect Instagram to reply.
    </>
  ) : run.on && run.total ? (
    <>
      <Sparkles aria-hidden />
      Writing AI drafts… {Math.min(run.done + 1, run.total)} of {run.total}
      <span className="lk-typing" aria-hidden>
        <i />
        <i />
        <i />
      </span>
    </>
  ) : null;

  const waitingInTab = top.filter((c) => c.status === "WAITING").length;
  let bulkUi: React.ReactNode = null;
  if (connected) {
    if (bulk?.phase === "confirm" && bulk.postId === postId) {
      const n = ready.length;
      bulkUi = (
        <>
          <span className="lk-bulk__q">
            Post {n} {n === 1 ? "reply" : "replies"}?
          </span>
          <Button size="sm" variant="ghost" onPress={() => setBulk(null)}>
            Cancel
          </Button>
          <Button size="sm" variant="primary" isDisabled={!n} onPress={() => void postAll()} autoFocus>
            Post
          </Button>
        </>
      );
    } else if (bulk?.phase === "sending" && bulk.postId === postId) {
      bulkUi = (
        <span className="lk-bulk__q" role="status">
          <Spinner size="sm" color="current" />
          Posting {Math.min(bulk.done + 1, bulk.total)} of {bulk.total}…
        </span>
      );
    } else if (waitingInTab) {
      bulkUi = !pro ? (
        <Button size="sm" variant="primary" onPress={() => upgrade.open("Post all")} aria-label={`Post all ${waitingInTab} (Pro)`}>
          <Lock />
          Post all {waitingInTab}
        </Button>
      ) : (
        <Button size="sm" variant="primary" isDisabled={!ready.length} onPress={() => postId && setBulk({ postId, phase: "confirm" })}>
          {ready.length ? `Post all ${ready.length}` : "Post all"}
        </Button>
      );
    }
  }

  const tabCount = (id: Filter) => ofPost.filter((c) => id === "ALL" || c.category === id).length;
  const tabs = [{ id: "ALL" as Filter, label: "All" }, ...CATEGORIES].filter((o) => o.id === "ALL" || o.id === cat || tabCount(o.id));
  const nextPost = post && !waitingHere ? posts.find((p) => waitingOn(p.id) > 0) : undefined;

  const renderRow = (c: ConvoView) => {
    const d = draftFor(c, drafts);
    const box: ReplyBoxState | null = hasBox(c)
      ? {
          text: d.text,
          ai: d.ai,
          writing: gen.has(c.id),
          sending: rowState[c.id] === "sending",
          via: sentVia[c.id] ?? "public",
          failed: rowState[c.id] === "failed" ? (sendErr[c.id] ?? `Instagram didn't accept this ${sentVia[c.id] === "dm" ? "DM" : "reply"}.`) : null,
          aiError: aiErr[c.id] ?? null,
          confirm: confirmFor === c.id,
        }
      : null;
    return (
      <CommentItem
        key={c.id}
        c={c}
        handle={handle}
        avatarUrl={avatarUrl}
        active={c.id === activeId}
        catEditing={catEdit === c.id}
        box={box}
        pro={pro}
        ai={props.aiAvailable}
        broken={!connected}
        aiLeft={aiLeft}
        on={on}
      />
    );
  };

  return (
    <div className="lk-fit">
      <h1 className="lk-vh">Comments</h1>
      <div className="lk-pagehead">
        <p className="lk-sub" data-total>
          {ig ? `@${handle} · ` : ""}
          {totalWaiting ? `${totalWaiting} waiting across your posts` : "All caught up"}
          {ig ? (
            <>
              {" · "}
              <NextLink className="lk-sublink" href="/dashboard/automations?section=auto-reply">
                {autoReplyOn && pro ? "Auto-reply on" : "Auto-reply off"}
              </NextLink>
            </>
          ) : null}
        </p>
        <div className="lk-row">
          <Button size="sm" variant="ghost" isIconOnly aria-label="Check for new comments" isDisabled={!ig || broken} isPending={checking} onPress={() => void checkNew()}>
            <ArrowsRotateRight />
          </Button>
          {newPost}
        </div>
      </div>
      {broken ? (
        <Alert status="warning" className="lk-cm__banner">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Instagram stopped accepting this connection</Alert.Title>
            <Alert.Description>This happens when a password changes or access expires. Reconnect to keep replying — nothing is lost.</Alert.Description>
          </Alert.Content>
          <Button size="sm" variant="primary" onPress={() => connect.open("INSTAGRAM", { reconnect: true })}>
            Reconnect
          </Button>
        </Alert>
      ) : null}
      <section className="card lk-card lk-card--flush lk-hub" data-hub>
        <nav className="lk-hub__rail" aria-label="Posts" data-rail>
          {posts.length ? (
            posts.map((p) => {
              const todo = waitingOn(p.id);
              const issue = p.targets.find((t) => t.status === "FAILED" || t.status === "UNCONFIRMED");
              const img = p.media[0];
              return (
                <button key={p.id} type="button" className="lk-railrow" data-post={p.id} aria-current={p.id === postId} onClick={() => openPost(p.id)}>
                  <span className="lk-railrow__img">
                    {img ? <MediaThumb media={img} /> : <span className="lk-railrow__noimg" />}
                    {todo ? <span className="lk-railrow__n">{todo}</span> : null}
                  </span>
                  <span className="lk-railrow__body">
                    <span className="lk-railrow__cap">{p.caption || "(No caption)"}</span>
                    {isBusy(p) ? (
                      <span className="lk-cat">
                        <Spinner size="sm" color="current" />
                        Publishing…
                      </span>
                    ) : issue ? (
                      <span className="lk-cat lk-cat--warn">
                        <TriangleExclamation aria-hidden />
                        {issue.provider === "FACEBOOK" ? "Facebook" : "Instagram"} needs a look
                      </span>
                    ) : todo ? (
                      <span className="lk-cat lk-cat--todo">{todo} waiting</span>
                    ) : (
                      <span className="lk-cat">{p.when}</span>
                    )}
                  </span>
                </button>
              );
            })
          ) : (
            <p className="lk-hub__railempty">Posts you publish show up here.</p>
          )}
        </nav>
        <div className="lk-hub__main" data-main>
          {!post ? (
            <div className="lk-empty">
              <div className="lk-empty__icon">
                <PaperPlane width={20} height={20} />
              </div>
              <h2>No posts yet</h2>
              <p>Publish from here and its comments will collect under it.</p>
              {canPublish ? (
                <NextLink href="/dashboard/comments/new" className={buttonVariants({ variant: "primary", size: "sm" })}>
                  <Plus />
                  New post
                </NextLink>
              ) : null}
            </div>
          ) : (
            <div className="lk-hub__scroll" data-main-scroll>
              <PostHead
                key={post.id}
                post={post}
                handle={handle}
                avatarUrl={avatarUrl}
                permalink={props.igLinks[post.id] ?? null}
              />
              <div className="lk-hub__bar" data-bar>
                <div className="lk-hub__barrow">
                  <h2 className="lk-hub__title">
                    Comments
                    {waitingHere ? <span className="lk-hub__wait"> · {waitingHere} waiting</span> : null}
                  </h2>
                  <span className="lk-grow" />
                  <div className="lk-bulk">{bulkUi}</div>
                </div>
                <p className="lk-hub__status" aria-live="polite">
                  {statusLine}
                </p>
                {igOnPost && ofPost.length ? (
                  <div className="lk-catchips" role="radiogroup" aria-label="Filter by category">
                    {tabs.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        className="lk-catchip"
                        role="radio"
                        aria-checked={cat === o.id}
                        data-cat={o.id === "ALL" ? undefined : o.id}
                        onClick={() => {
                          setCat(o.id);
                          setBulk(null);
                          setStay(new Set());
                        }}
                      >
                        {o.label}
                        <span className="lk-catchip__n">{tabCount(o.id)}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="lk-comments" data-comments>
                {!igOnPost ? (
                  <p className="lk-hub__note">This post is only on Facebook. Linkee shows Instagram comments.</p>
                ) : !ofPost.length ? (
                  <p className="lk-hub__note">No comments yet. They show up here as they come in.</p>
                ) : (
                  <>
                    {nextPost ? (
                      <div className="lk-hub__next">
                        <CircleCheck aria-hidden />
                        <span className="lk-grow">All caught up on this post.</span>
                        <button type="button" className="lk-hub__nextbtn" onClick={() => openPost(nextPost.id)}>
                          {nextPost.media[0] ? <MediaThumb media={nextPost.media[0]} /> : null}
                          {waitingOn(nextPost.id)} waiting on the next post
                          <ArrowRight aria-hidden />
                        </button>
                      </div>
                    ) : null}
                    {top.map(renderRow)}
                    {more ? (
                      <div className="lk-c__more">
                        <Button
                          size="sm"
                          variant="tertiary"
                          onPress={() => {
                            const first = top.length;
                            setShown({ post: postId, cat, n: limit + PAGE });
                            const n = topAll[first];
                            if (n) {
                              setActive(n.id);
                              focusReq.current = { id: n.id, target: "row" };
                            }
                          }}
                        >
                          Show {Math.min(PAGE, more)} more
                        </Button>
                        <span className="lk-xs lk-muted">{more} more waiting</span>
                      </div>
                    ) : null}
                    {rest.map(renderRow)}
                    {!top.length && !rest.length ? (
                      <p className="lk-hub__note">
                        No {categoryLabel(cat as Category).toLowerCase()} on this post.{" "}
                        <button type="button" className="lk-rb__link" onClick={() => setCat("ALL")}>
                          Show all
                        </button>
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
