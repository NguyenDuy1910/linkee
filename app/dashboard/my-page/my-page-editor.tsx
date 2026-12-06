"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CircleCheck, Copy, Eye, EyeSlash, Globe, Palette, PaperPlane, Plus, TrashBin, Xmark } from "@gravity-ui/icons";
import { Button, Chip } from "@heroui/react";
import { BioBadge, BioFace, BioShell, HiddenMark } from "@/components/bio/bio-page";
import { PageCard } from "@/components/bio/page-card";
import { SocialIcon } from "@/components/bio/social-icon";
import { resizeImage } from "@/components/bio/resize-image";
import { uploadMedia } from "@/components/publishing/upload";
import { copyText, notify } from "@/components/ui";
import { discardAction, publishAction, saveDraftAction } from "@/app/actions/my-page";
import { dismissWelcomeAction } from "@/app/actions/onboarding";
import { DesignSheet } from "@/app/dashboard/my-page/design-sheet";
import {
  BIO_MAX,
  DISPLAY_NAME_MAX,
  LINK_TITLE_MAX,
  MAX_LINKS,
  MAX_SOCIAL_LINKS,
  SOCIAL_PLATFORMS,
  checkLinkUrl,
  displayUrl,
  socialLinkSchema,
  socialPlatformLabel,
  titleFromUrl,
  type SocialPlatform,
  type Theme,
} from "@/lib/bio";
import type { PageContent, PageLink } from "@/lib/data/types";

/**
 * My Page — the page is the editor. The page sits in a real-ratio card (375×812, scaled to fit,
 * scrolling inside) and every part is edited where it is: name and bio typed on the page, the photo
 * opens the file picker, a link turns into its own inline editor, “+ Add” turns into “Paste a link”,
 * the social icons open an inline list. Every edit lands in the draft (saved, debounced); Publish
 * puts it live, Discard (with Undo) drops it. Design is the one sheet. Drag links (or Alt+↑/↓) to reorder.
 */

type OpenEditor =
  | { kind: "link"; id: string; before: Pick<PageLink, "title" | "url" | "visible">; urlText: string; error: string | null }
  | { kind: "add"; value: string; error: string | null }
  | { kind: "socials" };

const BEZEL = 8; // .lk-phone--canvas padding
const SOCIAL_PLACEHOLDER: Record<SocialPlatform, string> = {
  instagram: "instagram.com/yourname",
  tiktok: "tiktok.com/@yourname",
  youtube: "youtube.com/@yourname",
  x: "x.com/yourname",
  threads: "threads.net/@yourname",
  facebook: "facebook.com/yourpage",
  linkedin: "linkedin.com/in/yourname",
  github: "github.com/yourname",
  telegram: "t.me/yourname",
  email: "you@example.com",
  website: "yourwebsite.com",
};

/** Key-order independent comparison (server and client objects may list keys differently). */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));
}

const counterText = (len: number, max: number) => (max - len <= Math.max(10, Math.round(max * 0.1)) ? `${len}/${max}` : "");
const newLinkId = () => `l_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** The draft as the server stores it: valid social icons only, normalized. */
function toPayload(page: PageContent): PageContent {
  const socials = page.socials.flatMap((s) => {
    const parsed = socialLinkSchema.safeParse(s);
    return parsed.success ? [parsed.data] : [];
  });
  return { ...page, socials };
}

export function MyPageEditor({
  username,
  isPublic,
  showWelcome,
  initialDraft,
  initialLive,
}: {
  username: string;
  isPublic: boolean;
  showWelcome: boolean;
  initialDraft: PageContent;
  initialLive: PageContent;
}) {
  const router = useRouter();
  const pageUrl = `https://linkee.bio/${username}`;

  // State mirrored in refs so document listeners and chained actions always read the latest value.
  const [page, setPageState] = useState(initialDraft);
  const pageRef = useRef(page);
  const setPage = useCallback((next: PageContent) => {
    pageRef.current = next;
    setPageState(next);
  }, []);
  const [live, setLive] = useState(initialLive);
  const [open, setOpenState] = useState<OpenEditor | null>(null);
  const openRef = useRef(open);
  const setOpen = useCallback((next: OpenEditor | null) => {
    openRef.current = next;
    setOpenState(next);
  }, []);

  const [flash, setFlash] = useState<string | null>(null);
  const [welcome, setWelcome] = useState(showWelcome);
  const [designOpen, setDesignOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [typing, setTyping] = useState(false);
  const [scale, setScale] = useState(0.8);
  const [reorderStatus, setReorderStatus] = useState("");

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const editorSlotRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const fieldBefore = useRef<string | null>(null);

  const dirty = canonical(toPayload(page)) !== canonical(live);
  const canAdd = page.links.length < MAX_LINKS;
  // Only worth saying when it blocks something; editable parts show themselves on hover/focus.
  const note = canAdd ? null : `You've reached ${MAX_LINKS} links`;

  const $ = (sel: string) => screenRef.current?.querySelector<HTMLElement>(sel) ?? null;
  const focusSoon = (sel: string) => setTimeout(() => $(sel)?.focus({ preventScroll: true }), 0);

  // ── Draft autosave (debounced) ─────────────────────────────────────────
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastSaved = useRef(canonical(initialDraft));
  const saveNow = useCallback(async () => {
    clearTimeout(saveTimer.current);
    const payload = toPayload(pageRef.current);
    const key = canonical(payload);
    if (key === lastSaved.current) return true;
    const result = await saveDraftAction(payload);
    if (result.ok) lastSaved.current = key;
    else notify({ title: "Couldn't save your changes", description: result.error, tone: "danger" });
    return result.ok;
  }, []);
  useEffect(() => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void saveNow(), 600);
    return () => clearTimeout(saveTimer.current);
  }, [page, saveNow]);

  // ── Card: real ratio, scaled to the room available ─────────────────────
  // Wide screens (.lk-fit, ≥1024px): the window doesn't scroll, so the card takes the canvas' width
  // AND height and the page scrolls inside it. Narrower: the window scrolls and the card grows with the
  // page (styles/my-page.css), so only the width sets the scale.
  const fit = useCallback(() => {
    const box = canvasRef.current;
    if (!box) return;
    let k = (box.clientWidth - 2 * BEZEL) / 375;
    if (matchMedia("(min-width: 1024px)").matches) k = Math.min(k, (box.clientHeight - 2 * BEZEL) / 812);
    setScale(Math.max(0.5, Math.min(1, k)));
  }, []);
  useLayoutEffect(() => {
    fit();
    const box = canvasRef.current;
    const observer = new ResizeObserver(fit);
    if (box) observer.observe(box);
    return () => observer.disconnect();
  }, [fit, welcome]);

  // ── Inline editors: one open at a time ────────────────────────────────
  const updateLink = (id: string, patch: Partial<PageLink>) => setPage({ ...pageRef.current, links: pageRef.current.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) });

  /** Closes the open editor. keep:false (Esc) puts a link back as it was and drops a half-typed new
   *  link. Returns false when it has to stay open: a URL that isn't one. */
  const closeEditor = useCallback(
    ({ keep = true, refocus = false }: { keep?: boolean; refocus?: boolean } = {}): boolean => {
      const was = openRef.current;
      if (!was) return true;
      const cur = pageRef.current;
      if (was.kind === "link") {
        const l = cur.links.find((x) => x.id === was.id);
        if (l && !keep) updateLink(l.id, was.before);
        else if (l) {
          const checked = checkLinkUrl(was.urlText);
          if ("error" in checked) {
            setOpen({ ...was, error: checked.error });
            return false;
          }
          updateLink(l.id, { url: checked.url, title: l.title.trim() || titleFromUrl(checked.url) });
        }
        setOpen(null);
        if (refocus && l) focusSoon(`[data-edit-link="${l.id}"]`);
        return true;
      }
      if (was.kind === "add") {
        const v = was.value.trim();
        if (!keep || !v) {
          setOpen(null);
          if (refocus) focusSoon('[data-edit="add"]');
          return true;
        }
        const checked = checkLinkUrl(v);
        if ("error" in checked) {
          setOpen({ ...was, error: checked.error });
          return false;
        }
        // The new link lands at the bottom with its title filled in, and flashes once.
        const link: PageLink = { id: newLinkId(), title: titleFromUrl(checked.url), url: checked.url, visible: true };
        setPage({ ...cur, links: [...cur.links, link] });
        setOpen(null);
        setFlash(link.id);
        setTimeout(() => {
          $(`[data-edit-link="${link.id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
          if (refocus) $(cur.links.length + 1 < MAX_LINKS ? '[data-edit="add"]' : `[data-edit-link="${link.id}"]`)?.focus({ preventScroll: true });
        }, 0);
        return true;
      }
      // Social icons: rows left without an address don't stay; valid ones are normalized.
      setPage({
        ...cur,
        socials: cur.socials
          .filter((s) => s.url.trim())
          .map((s) => {
            const parsed = socialLinkSchema.safeParse(s);
            return parsed.success ? parsed.data : s;
          }),
      });
      setOpen(null);
      if (refocus) focusSoon('[data-edit="socials"]');
      return true;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reads refs
    [],
  );
  const errorField = () => $(openRef.current?.kind === "link" ? "#le-url" : "#add-url");

  function openEditor(next: OpenEditor, focusSel: string) {
    if (openRef.current && !closeEditor()) {
      errorField()?.focus();
      return;
    }
    // Focus right away (inside the tap) so phones bring up the keyboard.
    flushSync(() => setOpen(next));
    const f = $(focusSel) as HTMLInputElement | HTMLTextAreaElement | null;
    if (!f) return;
    f.focus();
    if ("setSelectionRange" in f && f.value) f.setSelectionRange(f.value.length, f.value.length);
  }

  // Clicks and focus outside the open editor close it (keeping its changes). Toasts and dialogs don't count.
  useEffect(() => {
    let pointerDown = false;
    let pointerTimer: ReturnType<typeof setTimeout> | undefined;
    const outside = (t: EventTarget | null) =>
      !!openRef.current && t instanceof Element && !editorSlotRef.current?.contains(t) && !t.closest('[data-sonner-toaster], .toast, [role="dialog"], .modal__backdrop, [data-toast-region]');
    const onPointerDown = () => {
      pointerDown = true;
      clearTimeout(pointerTimer);
    };
    const onPointerUp = () => {
      clearTimeout(pointerTimer);
      pointerTimer = setTimeout(() => (pointerDown = false), 600);
    };
    const onDocClick = (e: MouseEvent) => {
      pointerDown = false;
      if (!outside(e.target) || closeEditor()) return;
      // A URL that isn't one keeps its editor open; a tap elsewhere on My Page goes back to fixing it.
      if (!rootRef.current?.contains(e.target as Node)) return;
      e.preventDefault();
      e.stopPropagation();
      errorField()?.focus();
    };
    const onFocusIn = (e: FocusEvent) => {
      if (pointerDown || !outside(e.target)) return;
      closeEditor();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointerup", onPointerUp, true);
    document.addEventListener("pointercancel", onPointerUp, true);
    document.addEventListener("click", onDocClick, true);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointerup", onPointerUp, true);
      document.removeEventListener("pointercancel", onPointerUp, true);
      document.removeEventListener("click", onDocClick, true);
      document.removeEventListener("focusin", onFocusIn);
      clearTimeout(pointerTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reads refs
  }, [closeEditor]);

  // Phones: the field being typed in stays in view, above the keyboard and Publish.
  useEffect(() => {
    const center = () => {
      const el = document.activeElement;
      if (el instanceof HTMLElement && canvasRef.current?.contains(el) && el.matches("input, textarea") && matchMedia("(max-width: 767px)").matches) el.scrollIntoView({ block: "center", behavior: "smooth" });
    };
    visualViewport?.addEventListener("resize", center);
    return () => visualViewport?.removeEventListener("resize", center);
  }, []);

  // ── Photo ─────────────────────────────────────────────────────────────
  async function onPhotoPicked(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify({ title: "Choose an image", description: "Use a JPG, PNG, WebP or GIF photo.", tone: "danger" });
      return;
    }
    let photo: Blob;
    try {
      photo = await resizeImage(file);
    } catch {
      notify({ title: "Couldn't read that photo", description: "Try a different image.", tone: "danger" });
      return;
    }
    const uploaded = await uploadMedia(photo, "photo.jpg");
    if (!uploaded.ok) {
      notify({ title: "Couldn't upload that photo", description: uploaded.error, tone: "danger" });
      return;
    }
    setPage({ ...pageRef.current, avatarUrl: uploaded.data.url });
    focusSoon('[data-edit="photo"]');
  }
  function removePhoto() {
    const was = pageRef.current.avatarUrl;
    setPage({ ...pageRef.current, avatarUrl: null });
    focusSoon('[data-edit="photo"]');
    notify({ title: "Photo removed", action: { label: "Undo", onPress: () => setPage({ ...pageRef.current, avatarUrl: was }) } });
  }

  // ── Links ─────────────────────────────────────────────────────────────
  function removeLink(id: string) {
    const cur = pageRef.current;
    const i = cur.links.findIndex((l) => l.id === id);
    if (i < 0) return;
    const o = openRef.current;
    // Deleting from its editor: Undo brings the link back as it was before the editor opened.
    const gone = o?.kind === "link" && o.id === id ? { ...cur.links[i], ...o.before } : cur.links[i];
    if (o?.kind === "link" && o.id === id) setOpen(null);
    const links = cur.links.filter((l) => l.id !== id);
    setPage({ ...cur, links });
    const next = links[i] ?? links[i - 1];
    focusSoon(next ? `[data-edit-link="${next.id}"]` : '[data-edit="add"]');
    notify({
      title: `“${gone.title.trim() || displayUrl(gone.url)}” removed`,
      action: {
        label: "Undo",
        onPress: () => {
          const now = pageRef.current.links.slice();
          now.splice(Math.min(i, now.length), 0, gone);
          setPage({ ...pageRef.current, links: now });
        },
      },
    });
  }
  /** Moves a link; returns the previous order (for Undo) or null when nothing moved. */
  function moveLink(id: string, to: number): string[] | null {
    const links = pageRef.current.links.slice();
    const from = links.findIndex((l) => l.id === id);
    if (from === -1 || to === from || to < 0 || to >= links.length) return null;
    const before = links.map((l) => l.id);
    const [l] = links.splice(from, 1);
    links.splice(to, 0, l);
    setPage({ ...pageRef.current, links });
    return before;
  }
  const undoOrder = (before: string[]) => setPage({ ...pageRef.current, links: pageRef.current.links.slice().sort((a, b) => before.indexOf(a.id) - before.indexOf(b.id)) });
  const toastMoved = (before: string[]) => notify({ title: "Link moved", timeout: 2400, action: { label: "Undo", onPress: () => undoOrder(before) } });

  // ── Reorder by drag (mouse: drag · touch: press and hold) ──────────────
  // Pointer distances are on screen; transforms are in the page's own 375px space (÷ scale).
  const drag = useRef<{
    el: HTMLElement;
    id: string;
    x: number;
    y: number;
    pid: number;
    mouse: boolean;
    active: boolean;
    timer?: ReturnType<typeof setTimeout>;
    items?: HTMLElement[];
    rects?: DOMRect[];
    from?: number;
    to?: number;
  } | null>(null);
  const suppressClick = useRef(false);
  const startDrag = () => {
    const st = drag.current;
    if (!st) return;
    st.active = true;
    st.items = [...(screenRef.current?.querySelectorAll<HTMLElement>("[data-links] > [data-link]") ?? [])];
    st.rects = st.items.map((x) => x.getBoundingClientRect());
    st.from = st.items.indexOf(st.el);
    st.el.dataset.dragging = "true";
    try {
      st.el.setPointerCapture(st.pid);
    } catch {
      /* pointer already released */
    }
  };
  const onLinkPointerDown = (e: ReactPointerEvent<HTMLElement>, id: string) => {
    if (e.button !== 0) return;
    const st = { el: e.currentTarget, id, x: e.clientX, y: e.clientY, pid: e.pointerId, mouse: e.pointerType === "mouse", active: false } as NonNullable<typeof drag.current>;
    drag.current = st;
    if (!st.mouse) st.timer = setTimeout(() => drag.current === st && startDrag(), 350);
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const st = drag.current;
    if (!st || e.pointerId !== st.pid) return;
    const dy = e.clientY - st.y;
    if (!st.active) {
      if (st.mouse && Math.abs(dy) > 5) startDrag();
      else if (!st.mouse && Math.hypot(e.clientX - st.x, dy) > 8) {
        clearTimeout(st.timer); // a scroll, not a drag
        drag.current = null;
      }
      if (!st.active) return;
    }
    const rects = st.rects!;
    const from = st.from!;
    st.el.style.transform = `translateY(${dy / scale}px)`;
    // Slide the other links out of the way so the drop position is obvious.
    const h = rects[from].height + 12 * scale;
    const center = rects[from].top + rects[from].height / 2 + dy;
    st.to = from;
    st.items!.forEach((x, i) => {
      if (i === from) return;
      const mid = rects[i].top + rects[i].height / 2;
      let shift = 0;
      if (i > from && center > mid) {
        shift = -h;
        st.to = Math.max(st.to!, i);
      }
      if (i < from && center < mid) {
        shift = h;
        st.to = Math.min(st.to!, i);
      }
      x.style.transform = shift ? `translateY(${shift / scale}px)` : "";
    });
  };
  const onPointerEnd = (e: ReactPointerEvent) => {
    const st = drag.current;
    if (!st || e.pointerId !== st.pid) return;
    clearTimeout(st.timer);
    drag.current = null;
    if (!st.active) return;
    suppressClick.current = true;
    setTimeout(() => (suppressClick.current = false), 0);
    st.items!.forEach((x) => (x.style.transform = ""));
    delete st.el.dataset.dragging;
    const before = st.to != null ? moveLink(st.id, st.to) : null;
    if (before) toastMoved(before);
  };
  // While a touch drag is active, the finger moves the link instead of scrolling the page.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onTouchMove = (e: TouchEvent) => {
      if (drag.current?.active) e.preventDefault();
    };
    root.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => root.removeEventListener("touchmove", onTouchMove);
  }, []);

  function onLinkKeyDown(e: ReactKeyboardEvent, id: string) {
    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const i = pageRef.current.links.findIndex((l) => l.id === id);
    const before = moveLink(id, i + (e.key === "ArrowUp" ? -1 : 1));
    if (!before) return;
    focusSoon(`[data-edit-link="${id}"]`);
    setReorderStatus(`Moved to position ${pageRef.current.links.findIndex((l) => l.id === id) + 1} of ${pageRef.current.links.length}.`);
    toastMoved(before);
  }

  // ── Page actions ──────────────────────────────────────────────────────
  async function copyLink() {
    await copyText(pageUrl);
    notify({ title: "Link copied", description: pageUrl, tone: "success", timeout: 2600 });
    if (welcome) dismissWelcome();
  }
  function dismissWelcome() {
    setWelcome(false);
    void dismissWelcomeAction();
  }
  async function publish() {
    if (!closeEditor()) return errorField()?.focus();
    setPublishing(true);
    const saved = await saveNow();
    const result = saved ? await publishAction() : null;
    setPublishing(false);
    if (!result) return;
    if (!result.ok) {
      notify({ title: "Couldn't publish", description: result.error, tone: "danger" });
      return;
    }
    setLive(toPayload(pageRef.current));
    setTimeout(() => rootRef.current?.querySelector<HTMLElement>("[data-action='design']")?.focus({ preventScroll: true }), 0);
    notify({ title: "Your page is updated", description: `linkee.bio/${username}`, tone: "success", action: { label: "View", onPress: () => router.push(`/${username}`) } });
  }
  async function discard() {
    const draft = pageRef.current;
    setOpen(null);
    const result = await discardAction();
    if (!result.ok) {
      notify({ title: "Couldn't discard", description: result.error, tone: "danger" });
      return;
    }
    lastSaved.current = canonical(result.data);
    setPage(result.data);
    setLive(result.data);
    notify({
      title: "Changes discarded",
      action: {
        label: "Undo",
        onPress: () => {
          setOpen(null);
          setPage(draft);
        },
      },
    });
  }

  // ── Name and bio ──────────────────────────────────────────────────────
  function profileKeyDown(e: ReactKeyboardEvent<HTMLTextAreaElement>, key: "name" | "bio") {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && key === "name") {
      e.preventDefault();
      const bio = $("#bio-bio") as HTMLTextAreaElement | null;
      bio?.focus();
      bio?.setSelectionRange(bio.value.length, bio.value.length);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      if (fieldBefore.current != null) setPage({ ...pageRef.current, [key === "name" ? "displayName" : "bio"]: fieldBefore.current });
      e.currentTarget.blur();
    }
  }

  function editorKeyDown(e: ReactKeyboardEvent) {
    if (e.nativeEvent.isComposing) return;
    const t = e.target as HTMLElement;
    if (e.key === "Escape") {
      e.preventDefault();
      closeEditor({ keep: false, refocus: true });
    } else if (e.key === "Enter" && t.matches("input, textarea")) {
      e.preventDefault();
      if (!closeEditor({ refocus: true })) errorField()?.focus();
    }
  }

  // ── Social icons ──────────────────────────────────────────────────────
  function addSocial(platform: SocialPlatform) {
    flushSync(() => setPage({ ...pageRef.current, socials: [...pageRef.current.socials, { platform, url: "" }] }));
    $(`#soc-${platform}`)?.focus();
  }
  function removeSocial(platform: SocialPlatform) {
    const cur = pageRef.current;
    const i = cur.socials.findIndex((s) => s.platform === platform);
    const gone = cur.socials[i];
    flushSync(() => setPage({ ...cur, socials: cur.socials.filter((s) => s.platform !== platform) }));
    const inputs = [...(screenRef.current?.querySelectorAll<HTMLElement>("[data-soc-editor] input") ?? [])];
    (inputs[Math.min(i, inputs.length - 1)] ?? $("[data-soc-add]"))?.focus();
    if (gone.url.trim())
      notify({
        title: `${socialPlatformLabel(platform)} removed`,
        action: {
          label: "Undo",
          onPress: () => {
            const now = pageRef.current.socials.slice();
            now.splice(i, 0, gone);
            setPage({ ...pageRef.current, socials: now });
          },
        },
      });
  }

  // ── Drawing ───────────────────────────────────────────────────────────
  const name = page.displayName.trim() || "Your name";
  const socialIcons = page.socials.filter((s) => s.url.trim());
  const usedPlatforms = page.socials.map((s) => s.platform);
  const platformsLeft = page.socials.length < MAX_SOCIAL_LINKS ? SOCIAL_PLATFORMS.filter((p) => !usedPlatforms.includes(p.id)) : [];

  const field = (key: "name" | "bio", value: string, label: string, placeholder: string, max: number, cls: string) => (
    <div className="lk-bio__fieldwrap">
      <textarea
        id={`bio-${key}`}
        className={`${cls} lk-bio__field`}
        data-edit={key}
        rows={1}
        maxLength={max}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        spellCheck={key === "bio"}
        value={value}
        onFocus={(e) => (fieldBefore.current = e.currentTarget.value)}
        onChange={(e) => setPage({ ...pageRef.current, ...(key === "name" ? { displayName: e.target.value.replace(/\s*\n\s*/g, " ") } : { bio: e.target.value }) })}
        onKeyDown={(e) => profileKeyDown(e, key)}
      />
      <span className="lk-bio__count" aria-live="polite">
        {counterText(value.length, max)}
      </span>
    </div>
  );

  const linkEditor = (l: PageLink, o: Extract<OpenEditor, { kind: "link" }>) => (
    <div key={l.id} ref={editorSlotRef} className="lk-bio__link lk-bio__led" data-link={l.id} data-link-editor={l.id} role="group" aria-label="Edit link" onKeyDown={editorKeyDown}>
      <textarea
        className="lk-bio__led-title lk-bio__led-input"
        id="le-title"
        rows={1}
        maxLength={LINK_TITLE_MAX}
        placeholder="Title"
        aria-label="Title"
        autoComplete="off"
        value={l.title}
        onChange={(e) => updateLink(l.id, { title: e.target.value.replace(/\s*\n\s*/g, " ") })}
      />
      <input
        className="lk-bio__led-url lk-bio__led-input"
        id="le-url"
        value={o.urlText}
        placeholder="Paste a link"
        aria-label="URL"
        aria-describedby="le-err"
        inputMode="url"
        autoCapitalize="none"
        spellCheck={false}
        autoComplete="off"
        aria-invalid={o.error ? true : undefined}
        onChange={(e) => setOpen({ ...o, urlText: e.target.value, error: null })}
      />
      <p className="lk-bio__err" id="le-err" role="alert">
        {o.error ?? ""}
      </p>
      <div className="lk-bio__led-row">
        <button
          type="button"
          className="lk-bio__led-btn"
          data-le="visible"
          aria-pressed={l.visible}
          aria-label="Show on page"
          title={l.visible ? "Shown on your page" : "Hidden from visitors"}
          onClick={() => updateLink(l.id, { visible: !l.visible })}
        >
          {l.visible ? <Eye className="lk-icon" /> : <EyeSlash className="lk-icon" />}
        </button>
        <button type="button" className="lk-bio__led-btn" data-le="delete" aria-label="Delete link" title="Delete link" onClick={() => removeLink(l.id)}>
          <TrashBin className="lk-icon" />
        </button>
      </div>
    </div>
  );

  const linkButton = (l: PageLink) => (
    <button
      key={l.id}
      type="button"
      className="lk-bio__link lk-bio__editable"
      data-link={l.id}
      data-edit-link={l.id}
      data-hidden={l.visible ? undefined : "true"}
      data-new={l.id === flash ? "true" : undefined}
      aria-label={`Edit ${l.title.trim() || displayUrl(l.url)}${l.visible ? "" : " (hidden)"}`}
      aria-describedby="reorder-hint"
      onPointerDown={(e) => onLinkPointerDown(e, l.id)}
      onContextMenu={(e) => {
        if (drag.current && !drag.current.mouse) e.preventDefault();
      }}
      onKeyDown={(e) => onLinkKeyDown(e, l.id)}
      onClick={(e) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          e.preventDefault();
          return;
        }
        openEditor({ kind: "link", id: l.id, before: { title: l.title, url: l.url, visible: l.visible }, urlText: displayUrl(l.url), error: null }, "#le-title");
      }}
    >
      {l.visible ? null : <HiddenMark />}
      <span>{l.title.trim() || displayUrl(l.url)}</span>
    </button>
  );

  const socialsOpen = open?.kind === "socials";

  return (
    <div ref={rootRef} className="lk-fit lk-mypage">
      <h1 className="lk-vh">My Page</h1>
      {welcome ? (
        <div className="lk-welcome" role="status">
          <CircleCheck className="lk-icon" />
          <span className="lk-grow">Your page is live. Tap anything on it to edit, then copy your link into your Instagram bio.</span>
          <Button variant="primary" size="sm" onPress={copyLink}>
            Copy link
          </Button>
          <Button variant="ghost" size="sm" isIconOnly aria-label="Dismiss" onPress={dismissWelcome}>
            <Xmark />
          </Button>
        </div>
      ) : null}
      <div className="lk-editor" data-typing={typing ? "" : undefined}>
        <div className="lk-editor__bar">
          <div className="lk-address">
            <Link className="lk-address__link" href={`/${username}`} title="Open your page">
              <Globe className="lk-icon" />
              <span className="truncate">
                linkee.bio/<strong>{username}</strong>
              </span>
            </Link>
            <Button variant="ghost" size="sm" isIconOnly aria-label="Copy page link" onPress={copyLink}>
              <Copy />
            </Button>
            {isPublic ? null : (
              <Link href="/dashboard/settings" className="lk-address__chip">
                <Chip color="warning" variant="soft" size="sm">
                  <EyeSlash />
                  Hidden
                </Chip>
              </Link>
            )}
          </div>
          <Button variant="tertiary" size="sm" data-action="design" onPress={() => setDesignOpen(true)}>
            <Palette />
            Design
          </Button>
        </div>

        <div
          className="lk-canvas"
          ref={canvasRef}
          onFocus={(e) => e.target.matches("input, textarea") && setTyping(true)}
          onBlur={(e) => e.target.matches("input, textarea") && setTyping(false)}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <PageCard size="canvas" scale={scale} screenRef={screenRef}>
            <BioShell theme={page.theme} mode="edit" backdrop={page.avatarUrl}>
              <div className="lk-bio__head">
                <div className="lk-bio__photo">
                  <button type="button" className="lk-bio__avatar-wrap" data-edit="photo" aria-label={page.avatarUrl ? "Change photo" : "Add photo"} onClick={() => fileRef.current?.click()}>
                    <BioFace name={name} avatarUrl={page.avatarUrl} />
                  </button>
                  {page.avatarUrl ? (
                    <button type="button" className="lk-bio__photo-x" data-edit="photo-remove" aria-label="Remove photo" onClick={removePhoto}>
                      <Xmark className="lk-icon" />
                    </button>
                  ) : null}
                </div>
                {field("name", page.displayName, "Name", "Your name", DISPLAY_NAME_MAX, "lk-bio__name")}
                {field("bio", page.bio, "Bio", "Add a short bio", BIO_MAX, "lk-bio__text")}
              </div>

              <div className="lk-bio__links" data-links>
                {page.links.map((l) => (open?.kind === "link" && open.id === l.id ? linkEditor(l, open) : linkButton(l)))}
                {canAdd ? (
                  open?.kind === "add" ? (
                    <div ref={editorSlotRef} className="lk-bio__add lk-bio__add--open" data-add-editor onKeyDown={editorKeyDown}>
                      <input
                        className="lk-bio__add-input"
                        id="add-url"
                        value={open.value}
                        placeholder="Paste a link"
                        aria-label="Paste a link"
                        aria-describedby="add-err"
                        inputMode="url"
                        autoCapitalize="none"
                        spellCheck={false}
                        autoComplete="off"
                        aria-invalid={open.error ? true : undefined}
                        onChange={(e) => setOpen({ kind: "add", value: e.target.value, error: null })}
                      />
                      <p className="lk-bio__err" id="add-err" role="alert">
                        {open.error ?? ""}
                      </p>
                    </div>
                  ) : (
                    <button type="button" className="lk-bio__add" data-edit="add" onClick={() => openEditor({ kind: "add", value: "", error: null }, "#add-url")}>
                      <Plus className="lk-icon" />
                      Add
                    </button>
                  )
                ) : null}
              </div>

              <div className="lk-bio__socarea" ref={socialsOpen ? editorSlotRef : undefined}>
                <div className="lk-bio__socslot">
                  {socialIcons.length ? (
                    <button
                      type="button"
                      className="lk-bio__socials lk-bio__editable"
                      data-edit="socials"
                      aria-expanded={socialsOpen}
                      aria-label="Edit social icons"
                      onClick={() => (socialsOpen ? closeEditor({ refocus: true }) : openEditor({ kind: "socials" }, "[data-soc-editor] input, [data-soc-add]"))}
                    >
                      {socialIcons.map((s) => (
                        <span key={s.platform} className="lk-bio__social">
                          <SocialIcon platform={s.platform} className="lk-icon" />
                        </span>
                      ))}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="lk-bio__ghost"
                      data-edit="socials"
                      aria-expanded={socialsOpen}
                      onClick={() => (socialsOpen ? closeEditor({ refocus: true }) : openEditor({ kind: "socials" }, "[data-soc-editor] input, [data-soc-add]"))}
                    >
                      <Plus className="lk-icon" />
                      Social icons
                    </button>
                  )}
                </div>
                {socialsOpen ? (
                  <div
                    className="lk-bio__soced"
                    data-soc-editor
                    role="group"
                    aria-label="Social icons"
                    onKeyDown={(e) => {
                      if (e.key === "Escape" || (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT")) {
                        e.preventDefault();
                        closeEditor({ refocus: true });
                      }
                    }}
                  >
                    {page.socials.map((s) => (
                      <div key={s.platform} className="lk-bio__socrow">
                        <span className="lk-bio__socrow-icon" aria-hidden>
                          <SocialIcon platform={s.platform} className="lk-icon" />
                        </span>
                        <input
                          id={`soc-${s.platform}`}
                          value={s.url.includes("://") || s.url.startsWith("mailto:") ? displayUrl(s.url) : s.url}
                          placeholder={SOCIAL_PLACEHOLDER[s.platform]}
                          aria-label={socialPlatformLabel(s.platform)}
                          autoCapitalize="none"
                          spellCheck={false}
                          autoComplete="off"
                          onChange={(e) => setPage({ ...pageRef.current, socials: pageRef.current.socials.map((x) => (x.platform === s.platform ? { ...x, url: e.target.value } : x)) })}
                        />
                        <button type="button" className="lk-bio__led-btn" aria-label={`Remove ${socialPlatformLabel(s.platform)}`} title={`Remove ${socialPlatformLabel(s.platform)}`} onClick={() => removeSocial(s.platform)}>
                          <Xmark className="lk-icon" />
                        </button>
                      </div>
                    ))}
                    {platformsLeft.length ? (
                      <div className="lk-bio__socadd" role="group" aria-label="Add an icon">
                        <span className="lk-bio__socadd-label" aria-hidden>
                          <Plus className="lk-icon" />
                          Add
                        </span>
                        {platformsLeft.map((p) => (
                          <button key={p.id} type="button" className="lk-bio__led-btn" data-soc-add={p.id} aria-label={`Add ${p.label}`} title={`Add ${p.label}`} onClick={() => addSocial(p.id)}>
                            <SocialIcon platform={p.id} className="lk-icon" />
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <BioBadge name={name} />
            </BioShell>
          </PageCard>
        </div>

        <div className="lk-publish" data-dirty={dirty ? "" : undefined} aria-live="polite">
          {dirty ? (
            <>
              <span className="lk-publish__state" data-state="draft">
                Unpublished changes
              </span>
              <Button variant="ghost" size="sm" onPress={discard} isDisabled={publishing}>
                Discard
              </Button>
              <Button variant="primary" className="lk-publish__btn" onPress={publish} isPending={publishing}>
                {publishing ? "Publishing…" : "Publish"}
                {publishing ? null : <PaperPlane />}
              </Button>
            </>
          ) : (
            <span className="lk-publish__state">
              <CircleCheck className="lk-icon" />
              Everything is live
            </span>
          )}
        </div>
        {note ? <p className="lk-editor__note">{note}</p> : null}
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void onPhotoPicked(e.target.files?.[0]).finally(() => (e.target.value = ""))} />
      <span id="reorder-hint" className="sr-only">
        Opens the link editor. To reorder, drag it, or press Alt with the up or down arrow.
      </span>
      <span className="sr-only" aria-live="polite">
        {reorderStatus}
      </span>
      <DesignSheet isOpen={designOpen} onOpenChange={setDesignOpen} content={page} onTheme={(theme: Theme) => setPage({ ...pageRef.current, theme })} />
    </div>
  );
}
