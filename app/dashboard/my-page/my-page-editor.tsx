"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { ArrowUpRightFromSquare, Calendar, CircleCheck, Copy, Eye, EyeSlash, Globe, Link as LinkIcon, Palette, PaperPlane, Picture, Plus, Tag, TrashBin, Xmark } from "@gravity-ui/icons";
import { Button, Chip, Description, Dropdown, Label } from "@heroui/react";
import { BioBadge, BioFace, BioShell, HiddenMark, OfferCard, ServiceCard } from "@/components/bio/bio-page";
import { BioSwitch, type BioTab } from "@/components/bio/bio-tabs";
import { PageCard } from "@/components/bio/page-card";
import { SocialIcon } from "@/components/bio/social-icon";
import { resizeImage } from "@/components/bio/resize-image";
import { uploadMedia } from "@/components/publishing/upload";
import { copyText, notify } from "@/components/ui";
import { discardAction, publishAction, saveDraftAction } from "@/app/actions/my-page";
import { dismissWelcomeAction } from "@/app/actions/onboarding";
import { DesignPanel } from "@/app/dashboard/my-page/design-panel";
import {
  BIO_MAX,
  DISPLAY_NAME_MAX,
  HIGHLIGHT_LABEL_MAX,
  HIGHLIGHT_VALUE_MAX,
  LINK_TITLE_MAX,
  MAX_HIGHLIGHTS,
  MAX_LINKS,
  MAX_OFFERS,
  MAX_SERVICES,
  MAX_SOCIAL_LINKS,
  OFFER_CODE_MAX,
  OFFER_DESCRIPTION_MAX,
  OFFER_TITLE_MAX,
  SERVICE_DESCRIPTION_MAX,
  SERVICE_PRICE_MAX,
  SERVICE_TITLE_MAX,
  SOCIAL_PLATFORMS,
  checkLinkUrl,
  displayUrl,
  isCalendarDay,
  shownHighlights,
  socialLinkSchema,
  socialPlatformLabel,
  titleFromUrl,
  type SocialPlatform,
  type Theme,
} from "@/lib/bio";
import type { PageContent, PageHighlight, PageLink, PageOffer, PageService } from "@/lib/data/types";

/**
 * My Page — the page is the editor. The page sits in a real-ratio card (375×812, scaled to fit,
 * scrolling inside) and every part is edited where it is: name and bio typed on the page, the photo
 * opens the file picker, highlights are typed under the name, a link turns into its own inline editor,
 * “+ Add” turns into “Paste a link” (while Services or Offers has no tab yet it asks: Link, Service or
 * Offer), the Links | Services | Offers switch (a tab once the page has one of those) flips the list, a
 * service or an offer opens its own inline editor card, the social icons open an inline list. Every
 * edit lands in the draft (saved, debounced); Publish puts it live, Discard (with Undo) drops it; the
 * address opens the live page. Design is a panel beside the page. Drag links, services and offers (or
 * Alt+↑/↓) to reorder.
 */

type OpenEditor =
  | { kind: "link"; id: string; before: Pick<PageLink, "title" | "url" | "visible">; urlText: string; error: string | null }
  | { kind: "add"; value: string; error: string | null }
  /** before: the offer as it was when the editor opened; null for a new one (Esc drops it). */
  | { kind: "offer"; id: string; before: PageOffer | null; urlText: string; error: { field: "title" | "url"; message: string } | null }
  /** before: the service as it was when the editor opened; null for a new one (Esc drops it). */
  | { kind: "service"; id: string; before: PageService | null; urlText: string; error: { field: "title" | "url"; message: string } | null }
  | { kind: "socials" };
type List = "links" | "services" | "offers";
/** The data attribute each list's items carry (focus after reorder). */
const ITEM_ATTR: Record<List, string> = { links: "data-edit-link", services: "data-edit-service", offers: "data-edit-offer" };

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
const newOfferId = () => `o_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const newServiceId = () => `s_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** The draft as the server stores it: valid social icons only, normalized; highlights with nothing typed dropped. */
function toPayload(page: PageContent): PageContent {
  const socials = page.socials.flatMap((s) => {
    const parsed = socialLinkSchema.safeParse(s);
    return parsed.success ? [parsed.data] : [];
  });
  return { ...page, socials, highlights: shownHighlights(page.highlights) };
}

export function MyPageEditor({
  username,
  isPublic,
  showWelcome,
  initialDraft,
  initialLive,
  ownerId,
}: {
  username: string;
  isPublic: boolean;
  showWelcome: boolean;
  initialDraft: PageContent;
  initialLive: PageContent;
  /** Admin › Users › Edit page: the account whose page this is (every save/upload goes to it). */
  ownerId?: string;
}) {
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
  const designBtnRef = useRef<HTMLButtonElement>(null);
  // Closing the panel puts focus back on the Design button.
  const closeDesign = useCallback(() => {
    setDesignOpen(false);
    requestAnimationFrame(() => designBtnRef.current?.focus());
  }, []);
  const [publishing, setPublishing] = useState(false);
  const [typing, setTyping] = useState(false);
  const [scale, setScale] = useState(0.8);
  const [reorderStatus, setReorderStatus] = useState("");
  const [tab, setTab] = useState<BioTab>("links");
  const [imageUploading, setImageUploading] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const editorSlotRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageFileRef = useRef<HTMLInputElement>(null);
  const fieldBefore = useRef<string | null>(null);

  const draftPayload = toPayload(page);
  const dirty = canonical(draftPayload) !== canonical(live);
  const canAdd = page.links.length < MAX_LINKS;
  const canAddService = page.services.length < MAX_SERVICES;
  const canAddOffer = page.offers.length < MAX_OFFERS;
  // Services and Offers get a tab once the page has one (hidden and ended ones too, so they stay manageable).
  const hasServices = page.services.length > 0;
  const hasOffers = page.offers.length > 0;
  const tabs: BioTab[] = ["links", ...(hasServices ? (["services"] as const) : []), ...(hasOffers ? (["offers"] as const) : [])];
  const shownTab: BioTab = tabs.includes(tab) ? tab : "links";
  // Only worth saying when it blocks something; editable parts show themselves on hover/focus.
  const note =
    shownTab === "offers"
      ? canAddOffer
        ? null
        : `You've reached ${MAX_OFFERS} offers`
      : shownTab === "services"
        ? canAddService
          ? null
          : `You've reached ${MAX_SERVICES} services`
        : canAdd
          ? null
          : `You've reached ${MAX_LINKS} links`;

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
    const result = await saveDraftAction(payload, ownerId);
    if (result.ok) lastSaved.current = key;
    else notify({ title: "Couldn't save your changes", description: result.error, tone: "danger" });
    return result.ok;
  }, [ownerId]);
  useEffect(() => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void saveNow(), 600);
    return () => clearTimeout(saveTimer.current);
  }, [page, saveNow]);

  // ── Card: real ratio, scaled to the room available ─────────────────────
  // Wide screens (.lk-fit, ≥1024px): the window doesn't scroll, so the card takes the canvas' width
  // AND height and the page scrolls inside it. Narrower: the window scrolls and the card grows with the
  // page (styles/my-page.css), so only the width sets the scale — except while Design is open there:
  // the whole card shrinks into the room above the panel, so every pick shows on the full page.
  const fit = useCallback(() => {
    const box = canvasRef.current;
    if (!box) return;
    let k = box.clientWidth / 375;
    if (matchMedia("(min-width: 1024px)").matches) k = Math.min(k, box.clientHeight / 812);
    else if (designOpen) {
      const panel = rootRef.current?.querySelector<HTMLElement>(".lk-design")?.offsetHeight ?? 0;
      const room = window.innerHeight - panel - box.getBoundingClientRect().top - 12;
      return setScale(Math.max(0.2, Math.min(1, k, room / 812)));
    }
    setScale(Math.max(0.5, Math.min(1, k)));
  }, [designOpen]);
  useLayoutEffect(() => {
    // Opening Design on a narrow screen starts from the top of the page, right above the panel.
    if (designOpen && !matchMedia("(min-width: 1024px)").matches) window.scrollTo({ top: 0 });
    fit();
    const box = canvasRef.current;
    const observer = new ResizeObserver(fit);
    if (box) observer.observe(box);
    return () => observer.disconnect();
  }, [fit, welcome, designOpen]);

  // ── Inline editors: one open at a time ────────────────────────────────
  const updateLink = (id: string, patch: Partial<PageLink>) => setPage({ ...pageRef.current, links: pageRef.current.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  const updateOffer = (id: string, patch: Partial<PageOffer>) => setPage({ ...pageRef.current, offers: pageRef.current.offers.map((o) => (o.id === id ? { ...o, ...patch } : o)) });
  const updateService = (id: string, patch: Partial<PageService>) =>
    setPage({ ...pageRef.current, services: pageRef.current.services.map((s) => (s.id === id ? { ...s, ...patch } : s)) });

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
      if (was.kind === "offer") {
        const o = cur.offers.find((x) => x.id === was.id);
        const blank = !!o && !o.title.trim() && !o.description.trim() && !o.code.trim() && !was.urlText.trim() && !o.imageUrl && !o.expiresAt;
        // Esc puts an offer back as it was; a new offer goes away only while it's still blank (Esc on a
        // filled-in new offer keeps it, so nothing typed is lost).
        if (!o || (!keep && was.before) || (blank && !was.before)) {
          if (o && was.before) updateOffer(o.id, was.before);
          else if (o) {
            const offers = cur.offers.filter((x) => x.id !== o.id);
            setPage({ ...cur, offers });
            // Dropping the only offer takes the switch away: back to Links.
            if (!offers.length) setTab("links");
          }
          setOpen(null);
          if (refocus) focusSoon(o && was.before ? `[data-edit-offer="${o.id}"]` : pageRef.current.offers.length ? '[data-edit="add-offer"]' : '[data-edit="add"]');
          return true;
        }
        if (!o.title.trim()) {
          setOpen({ ...was, error: { field: "title", message: "Add a title" } });
          return false;
        }
        let url = "";
        if (was.urlText.trim()) {
          const checked = checkLinkUrl(was.urlText);
          if ("error" in checked) {
            setOpen({ ...was, error: { field: "url", message: checked.error } });
            return false;
          }
          url = checked.url;
        }
        updateOffer(o.id, { url, title: o.title.trim() });
        setOpen(null);
        if (!was.before) setFlash(o.id);
        if (refocus) focusSoon(`[data-edit-offer="${o.id}"]`);
        return true;
      }
      if (was.kind === "service") {
        const s = cur.services.find((x) => x.id === was.id);
        const blank = !!s && !s.title.trim() && !s.price.trim() && !s.description.trim() && !was.urlText.trim() && !s.imageUrl;
        // Esc puts a service back as it was; a new service goes away only while it's still blank.
        if (!s || (!keep && was.before) || (blank && !was.before)) {
          if (s && was.before) updateService(s.id, was.before);
          else if (s) {
            const services = cur.services.filter((x) => x.id !== s.id);
            setPage({ ...cur, services });
            // Dropping the only service takes its tab away: back to Links.
            if (!services.length) setTab("links");
          }
          setOpen(null);
          if (refocus) focusSoon(s && was.before ? `[data-edit-service="${s.id}"]` : pageRef.current.services.length ? '[data-edit="add-service"]' : '[data-edit="add"]');
          return true;
        }
        if (!s.title.trim()) {
          setOpen({ ...was, error: { field: "title", message: "Add a title" } });
          return false;
        }
        let url = "";
        if (was.urlText.trim()) {
          const checked = checkLinkUrl(was.urlText);
          if ("error" in checked) {
            setOpen({ ...was, error: { field: "url", message: checked.error } });
            return false;
          }
          url = checked.url;
        }
        updateService(s.id, { url, title: s.title.trim(), price: s.price.trim() });
        setOpen(null);
        if (!was.before) setFlash(s.id);
        if (refocus) focusSoon(`[data-edit-service="${s.id}"]`);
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
  const errorField = () => {
    const o = openRef.current;
    return $(
      o?.kind === "link"
        ? "#le-url"
        : o?.kind === "offer"
          ? o.error?.field === "title"
            ? "#oe-title"
            : "#oe-url"
          : o?.kind === "service"
            ? o.error?.field === "title"
              ? "#se-title"
              : "#se-url"
            : "#add-url",
    );
  };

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

  // Clicks and focus outside the open editor close it (keeping its changes). Toasts, dialogs and menus
  // don't count (the click that lands on a "+ Add" menu item comes after the editor it opened).
  useEffect(() => {
    let pointerDown = false;
    let pointerTimer: ReturnType<typeof setTimeout> | undefined;
    const outside = (t: EventTarget | null) =>
      !!openRef.current && t instanceof Element && !editorSlotRef.current?.contains(t) && !t.closest('[data-sonner-toaster], .toast, [role="dialog"], [role="menu"], .modal__backdrop, [data-toast-region]');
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

  // ── Photo, service and offer images ───────────────────────────────────
  /** Picked file → resized upload → its `/media/<key>` URL (null after telling why it didn't work). */
  async function uploadImage(file: File | undefined, what: "photo" | "image"): Promise<string | null> {
    if (!file) return null;
    if (!file.type.startsWith("image/")) {
      notify({ title: "Choose an image", description: "Use a JPG, PNG, WebP or GIF photo.", tone: "danger" });
      return null;
    }
    let blob: Blob;
    try {
      blob = await resizeImage(file);
    } catch {
      notify({ title: `Couldn't read that ${what}`, description: "Try a different image.", tone: "danger" });
      return null;
    }
    const uploaded = await uploadMedia(blob, `${what}.jpg`, undefined, { ownerId });
    if (!uploaded.ok) {
      notify({ title: `Couldn't upload that ${what}`, description: uploaded.error, tone: "danger" });
      return null;
    }
    return uploaded.data.url;
  }
  async function onPhotoPicked(file: File | undefined) {
    const url = await uploadImage(file, "photo");
    if (!url) return;
    setPage({ ...pageRef.current, avatarUrl: url });
    focusSoon('[data-edit="photo"]');
  }
  async function onCardImagePicked(list: "services" | "offers", id: string, file: File | undefined) {
    if (!file) return;
    setImageUploading(true);
    const url = await uploadImage(file, "image");
    setImageUploading(false);
    if (!url) return;
    if (list === "services") updateService(id, { imageUrl: url });
    else updateOffer(id, { imageUrl: url });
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
  // ── Offers ────────────────────────────────────────────────────────────
  function addOffer() {
    if (openRef.current && !closeEditor()) {
      errorField()?.focus();
      return;
    }
    if (pageRef.current.offers.length >= MAX_OFFERS) return;
    const offer: PageOffer = { id: newOfferId(), title: "", description: "", code: "", url: "", imageUrl: null, expiresAt: null, visible: true };
    // The first offer (from the "+ Add" menu) brings the switch, on Offers.
    flushSync(() => {
      setPage({ ...pageRef.current, offers: [...pageRef.current.offers, offer] });
      setTab("offers");
    });
    openEditor({ kind: "offer", id: offer.id, before: null, urlText: "", error: null }, "#oe-title");
    $("[data-offer-editor]")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  function removeOffer(id: string) {
    const cur = pageRef.current;
    const i = cur.offers.findIndex((o) => o.id === id);
    if (i < 0) return;
    const ed = openRef.current;
    const editing = ed?.kind === "offer" && ed.id === id;
    // Deleting from its editor: Undo brings the offer back as it was before the editor opened (a new one stays gone).
    const gone = editing ? ed.before : cur.offers[i];
    if (editing) setOpen(null);
    const offers = cur.offers.filter((o) => o.id !== id);
    setPage({ ...cur, offers });
    const next = offers[i] ?? offers[i - 1];
    // Deleting the last offer takes the switch away: back to Links.
    if (!next) setTab("links");
    focusSoon(next ? `[data-edit-offer="${next.id}"]` : '[data-edit="add"]');
    if (!gone) return;
    notify({
      title: `“${gone.title.trim() || "Offer"}” removed`,
      action: {
        label: "Undo",
        onPress: () => {
          const now = pageRef.current.offers.slice();
          now.splice(Math.min(i, now.length), 0, gone);
          setPage({ ...pageRef.current, offers: now });
        },
      },
    });
  }
  // ── Services ──────────────────────────────────────────────────────────
  function addService() {
    if (openRef.current && !closeEditor()) {
      errorField()?.focus();
      return;
    }
    if (pageRef.current.services.length >= MAX_SERVICES) return;
    const service: PageService = { id: newServiceId(), title: "", price: "", description: "", url: "", imageUrl: null, visible: true };
    // The first service (from the "+ Add" menu) brings its tab, selected.
    flushSync(() => {
      setPage({ ...pageRef.current, services: [...pageRef.current.services, service] });
      setTab("services");
    });
    openEditor({ kind: "service", id: service.id, before: null, urlText: "", error: null }, "#se-title");
    $("[data-service-editor]")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  function removeService(id: string) {
    const cur = pageRef.current;
    const i = cur.services.findIndex((s) => s.id === id);
    if (i < 0) return;
    const ed = openRef.current;
    const editing = ed?.kind === "service" && ed.id === id;
    // Deleting from its editor: Undo brings the service back as it was before the editor opened (a new one stays gone).
    const gone = editing ? ed.before : cur.services[i];
    if (editing) setOpen(null);
    const services = cur.services.filter((s) => s.id !== id);
    setPage({ ...cur, services });
    const next = services[i] ?? services[i - 1];
    // Deleting the last service takes its tab away: back to Links.
    if (!next) setTab("links");
    focusSoon(next ? `[data-edit-service="${next.id}"]` : '[data-edit="add"]');
    if (!gone) return;
    notify({
      title: `“${gone.title.trim() || "Service"}” removed`,
      action: {
        label: "Undo",
        onPress: () => {
          const now = pageRef.current.services.slice();
          now.splice(Math.min(i, now.length), 0, gone);
          setPage({ ...pageRef.current, services: now });
        },
      },
    });
  }
  function switchTab(next: BioTab) {
    if (next === tab) return;
    if (openRef.current && !closeEditor()) {
      errorField()?.focus();
      return;
    }
    setTab(next);
  }

  // ── Highlights ────────────────────────────────────────────────────────
  const setHighlights = (highlights: PageHighlight[]) => setPage({ ...pageRef.current, highlights });
  function addHighlight() {
    const cur = pageRef.current.highlights;
    if (cur.length >= MAX_HIGHLIGHTS) return;
    flushSync(() => setHighlights([...cur, { value: "", label: "" }]));
    $(`#hl-value-${cur.length}`)?.focus();
  }
  function removeHighlight(i: number) {
    const cur = pageRef.current.highlights;
    const gone = cur[i];
    flushSync(() => setHighlights(cur.filter((_, k) => k !== i)));
    ($(`#hl-value-${Math.min(i, cur.length - 2)}`) ?? $('[data-edit="add-highlight"]'))?.focus();
    if (gone && (gone.value.trim() || gone.label.trim()))
      notify({
        title: "Highlight removed",
        action: {
          label: "Undo",
          onPress: () => {
            const now = pageRef.current.highlights.slice();
            now.splice(Math.min(i, now.length), 0, gone);
            setHighlights(now.slice(0, MAX_HIGHLIGHTS));
          },
        },
      });
  }
  function highlightKeyDown(e: ReactKeyboardEvent<HTMLInputElement>, i: number, part: "value" | "label") {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      if (part === "value") $(`#hl-label-${i}`)?.focus();
      else e.currentTarget.blur();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.currentTarget.blur();
    }
  }

  // ── Reorder (links, services and offers) ──────────────────────────────
  /** Applies a new order to one list. */
  const reorderList = (list: List, order: <T extends { id: string }>(items: T[]) => T[]) => {
    const cur = pageRef.current;
    setPage(
      list === "links" ? { ...cur, links: order(cur.links) } : list === "services" ? { ...cur, services: order(cur.services) } : { ...cur, offers: order(cur.offers) },
    );
  };
  /** Moves a link, a service or an offer; returns the previous order (for Undo) or null when nothing moved. */
  function moveItem(list: List, id: string, to: number): string[] | null {
    const ids = pageRef.current[list].map((x) => x.id);
    const from = ids.indexOf(id);
    if (from === -1 || to === from || to < 0 || to >= ids.length) return null;
    reorderList(list, (items) => {
      const next = items.slice();
      const [x] = next.splice(from, 1);
      next.splice(to, 0, x);
      return next;
    });
    return ids;
  }
  const undoOrder = (list: List, before: string[]) => reorderList(list, (items) => items.slice().sort((a, b) => before.indexOf(a.id) - before.indexOf(b.id)));
  const toastMoved = (list: List, before: string[]) =>
    notify({
      title: list === "links" ? "Link moved" : list === "services" ? "Service moved" : "Offer moved",
      timeout: 2400,
      action: { label: "Undo", onPress: () => undoOrder(list, before) },
    });

  // ── Reorder by drag (mouse: drag · touch: press and hold) ──────────────
  // Pointer distances are on screen; transforms are in the page's own 375px space (÷ scale).
  const drag = useRef<{
    el: HTMLElement;
    list: List;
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
    st.items = [...(screenRef.current?.querySelectorAll<HTMLElement>(`[data-reorder="${st.list}"] > [data-item]`) ?? [])];
    st.rects = st.items.map((x) => x.getBoundingClientRect());
    st.from = st.items.indexOf(st.el);
    st.el.dataset.dragging = "true";
    try {
      st.el.setPointerCapture(st.pid);
    } catch {
      /* pointer already released */
    }
  };
  const onItemPointerDown = (e: ReactPointerEvent<HTMLElement>, list: List, id: string) => {
    if (e.button !== 0) return;
    const st = { el: e.currentTarget, list, id, x: e.clientX, y: e.clientY, pid: e.pointerId, mouse: e.pointerType === "mouse", active: false } as NonNullable<typeof drag.current>;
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
    // Slide the other items out of the way so the drop position is obvious.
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
    const before = st.to != null ? moveItem(st.list, st.id, st.to) : null;
    if (before) toastMoved(st.list, before);
  };
  // While a touch drag is active, the finger moves the item instead of scrolling the page.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onTouchMove = (e: TouchEvent) => {
      if (drag.current?.active) e.preventDefault();
    };
    root.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => root.removeEventListener("touchmove", onTouchMove);
  }, []);

  function onItemKeyDown(e: ReactKeyboardEvent, list: List, id: string) {
    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const i = pageRef.current[list].findIndex((x) => x.id === id);
    const before = moveItem(list, id, i + (e.key === "ArrowUp" ? -1 : 1));
    if (!before) return;
    focusSoon(`[${ITEM_ATTR[list]}="${id}"]`);
    setReorderStatus(`Moved to position ${pageRef.current[list].findIndex((x) => x.id === id) + 1} of ${pageRef.current[list].length}.`);
    toastMoved(list, before);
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
    const result = saved ? await publishAction(ownerId) : null;
    setPublishing(false);
    if (!result) return;
    if (!result.ok) {
      notify({ title: "Couldn't publish", description: result.error, tone: "danger" });
      return;
    }
    setLive(toPayload(pageRef.current));
    setTimeout(() => rootRef.current?.querySelector<HTMLElement>("[data-action='design']")?.focus({ preventScroll: true }), 0);
    notify({ title: "Your page is live", tone: "success" });
  }
  async function discard() {
    const draft = pageRef.current;
    setOpen(null);
    const result = await discardAction(ownerId);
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
    } else if (e.key === "Enter" && t.matches("input, textarea") && !t.matches("[data-multiline]")) {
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
    <div key={l.id} ref={editorSlotRef} className="lk-bio__link lk-bio__led" data-item data-link={l.id} data-link-editor={l.id} role="group" aria-label="Edit link" onKeyDown={editorKeyDown}>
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
      data-item
      data-link={l.id}
      data-edit-link={l.id}
      data-hidden={l.visible ? undefined : "true"}
      data-new={l.id === flash ? "true" : undefined}
      aria-label={`Edit ${l.title.trim() || displayUrl(l.url)}${l.visible ? "" : " (hidden)"}`}
      aria-describedby="reorder-hint"
      onPointerDown={(e) => onItemPointerDown(e, "links", l.id)}
      onContextMenu={(e) => {
        if (drag.current && !drag.current.mouse) e.preventDefault();
      }}
      onKeyDown={(e) => onItemKeyDown(e, "links", l.id)}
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

  const offerEditor = (o: PageOffer, ed: Extract<OpenEditor, { kind: "offer" }>) => (
    <div key={o.id} ref={editorSlotRef} className="lk-bio__offer lk-bio__led lk-bio__oed" data-item data-offer-editor={o.id} role="group" aria-label="Edit offer" onKeyDown={editorKeyDown}>
      <div className="lk-bio__oed-top">
        <div className="lk-bio__oed-imgwrap">
          <button
            type="button"
            className="lk-bio__oed-img"
            data-filled={o.imageUrl ? "true" : undefined}
            aria-busy={imageUploading || undefined}
            aria-label={o.imageUrl ? "Change image" : "Add image"}
            title={o.imageUrl ? "Change image" : "Add image"}
            onClick={() => !imageUploading && imageFileRef.current?.click()}
          >
            {o.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- uploads
              <img src={o.imageUrl} alt="" />
            ) : (
              <span className="lk-bio__oed-img-label">
                <Picture className="lk-icon" />
                {imageUploading ? "Uploading…" : "Image"}
              </span>
            )}
          </button>
          {o.imageUrl ? (
            <button type="button" className="lk-bio__photo-x" aria-label="Remove image" title="Remove image" onClick={() => updateOffer(o.id, { imageUrl: null })}>
              <Xmark className="lk-icon" />
            </button>
          ) : null}
          {/* Inside the editor, so picking a file doesn't count as a tap outside it. */}
          <input ref={imageFileRef} type="file" accept="image/*" hidden onChange={(e) => void onCardImagePicked("offers", o.id, e.target.files?.[0]).finally(() => (e.target.value = ""))} />
        </div>
        <textarea
          className="lk-bio__led-title lk-bio__led-input"
          id="oe-title"
          rows={1}
          maxLength={OFFER_TITLE_MAX}
          placeholder="Title"
          aria-label="Title"
          aria-describedby="oe-err"
          aria-invalid={ed.error?.field === "title" ? true : undefined}
          autoComplete="off"
          value={o.title}
          onChange={(e) => {
            updateOffer(o.id, { title: e.target.value.replace(/\s*\n\s*/g, " ") });
            if (ed.error?.field === "title") setOpen({ ...ed, error: null });
          }}
        />
      </div>
      <textarea
        className="lk-bio__oed-desc lk-bio__led-input"
        id="oe-desc"
        data-multiline
        rows={1}
        maxLength={OFFER_DESCRIPTION_MAX}
        placeholder="Description (optional)"
        aria-label="Description"
        value={o.description}
        onChange={(e) => updateOffer(o.id, { description: e.target.value })}
      />
      <input
        className="lk-bio__oed-code lk-bio__led-input"
        id="oe-code"
        maxLength={OFFER_CODE_MAX}
        placeholder="Code (optional)"
        aria-label="Code"
        autoCapitalize="characters"
        spellCheck={false}
        autoComplete="off"
        value={o.code}
        onChange={(e) => updateOffer(o.id, { code: e.target.value.replace(/\s+/g, " ") })}
      />
      <input
        className="lk-bio__led-url lk-bio__led-input"
        id="oe-url"
        value={ed.urlText}
        placeholder="Link (optional)"
        aria-label="Link"
        aria-describedby="oe-err"
        inputMode="url"
        autoCapitalize="none"
        spellCheck={false}
        autoComplete="off"
        aria-invalid={ed.error?.field === "url" ? true : undefined}
        onChange={(e) => setOpen({ ...ed, urlText: e.target.value, error: ed.error?.field === "url" ? null : ed.error })}
      />
      <div className="lk-bio__oed-day">
        <label htmlFor="oe-day">Ends on</label>
        <input id="oe-day" type="date" value={o.expiresAt ?? ""} onChange={(e) => updateOffer(o.id, { expiresAt: isCalendarDay(e.target.value) ? e.target.value : null })} />
        {o.expiresAt ? (
          <button type="button" className="lk-bio__led-btn" aria-label="No end date" title="No end date" onClick={() => updateOffer(o.id, { expiresAt: null })}>
            <Xmark className="lk-icon" />
          </button>
        ) : null}
      </div>
      <p className="lk-bio__err" id="oe-err" role="alert">
        {ed.error?.message ?? ""}
      </p>
      <div className="lk-bio__led-row">
        <button
          type="button"
          className="lk-bio__led-btn"
          data-le="visible"
          aria-pressed={o.visible}
          aria-label="Show on page"
          title={o.visible ? "Shown on your page" : "Hidden from visitors"}
          onClick={() => updateOffer(o.id, { visible: !o.visible })}
        >
          {o.visible ? <Eye className="lk-icon" /> : <EyeSlash className="lk-icon" />}
        </button>
        <button type="button" className="lk-bio__led-btn" data-le="delete" aria-label="Delete offer" title="Delete offer" onClick={() => removeOffer(o.id)}>
          <TrashBin className="lk-icon" />
        </button>
      </div>
    </div>
  );

  const offerButton = (o: PageOffer) => (
    <button
      key={o.id}
      type="button"
      className="lk-bio__offer lk-bio__editable"
      data-item
      data-edit-offer={o.id}
      data-hidden={o.visible ? undefined : "true"}
      data-new={o.id === flash ? "true" : undefined}
      aria-label={`Edit ${o.title.trim() || "offer"}${o.visible ? "" : " (hidden)"}`}
      aria-describedby="offer-reorder-hint"
      onPointerDown={(e) => onItemPointerDown(e, "offers", o.id)}
      onContextMenu={(e) => {
        if (drag.current && !drag.current.mouse) e.preventDefault();
      }}
      onKeyDown={(e) => onItemKeyDown(e, "offers", o.id)}
      onClick={(e) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          e.preventDefault();
          return;
        }
        openEditor({ kind: "offer", id: o.id, before: o, urlText: o.url ? displayUrl(o.url) : "", error: null }, "#oe-title");
      }}
    >
      <OfferCard offer={o} />
      {o.visible ? null : (
        <span className="lk-bio__offer-flag">
          <EyeSlash className="lk-icon" />
          Hidden
        </span>
      )}
    </button>
  );

  const serviceEditor = (s: PageService, ed: Extract<OpenEditor, { kind: "service" }>) => (
    <div key={s.id} ref={editorSlotRef} className="lk-bio__offer lk-bio__led lk-bio__oed" data-item data-service-editor={s.id} role="group" aria-label="Edit service" onKeyDown={editorKeyDown}>
      <div className="lk-bio__oed-top">
        <div className="lk-bio__oed-imgwrap">
          <button
            type="button"
            className="lk-bio__oed-img"
            data-filled={s.imageUrl ? "true" : undefined}
            aria-busy={imageUploading || undefined}
            aria-label={s.imageUrl ? "Change image" : "Add image"}
            title={s.imageUrl ? "Change image" : "Add image"}
            onClick={() => !imageUploading && imageFileRef.current?.click()}
          >
            {s.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- uploads
              <img src={s.imageUrl} alt="" />
            ) : (
              <span className="lk-bio__oed-img-label">
                <Picture className="lk-icon" />
                {imageUploading ? "Uploading…" : "Image"}
              </span>
            )}
          </button>
          {s.imageUrl ? (
            <button type="button" className="lk-bio__photo-x" aria-label="Remove image" title="Remove image" onClick={() => updateService(s.id, { imageUrl: null })}>
              <Xmark className="lk-icon" />
            </button>
          ) : null}
          {/* Inside the editor, so picking a file doesn't count as a tap outside it. */}
          <input ref={imageFileRef} type="file" accept="image/*" hidden onChange={(e) => void onCardImagePicked("services", s.id, e.target.files?.[0]).finally(() => (e.target.value = ""))} />
        </div>
        <textarea
          className="lk-bio__led-title lk-bio__led-input"
          id="se-title"
          rows={1}
          maxLength={SERVICE_TITLE_MAX}
          placeholder="Title"
          aria-label="Title"
          aria-describedby="se-err"
          aria-invalid={ed.error?.field === "title" ? true : undefined}
          autoComplete="off"
          value={s.title}
          onChange={(e) => {
            updateService(s.id, { title: e.target.value.replace(/\s*\n\s*/g, " ") });
            if (ed.error?.field === "title") setOpen({ ...ed, error: null });
          }}
        />
      </div>
      <input
        className="lk-bio__sed-price lk-bio__led-input"
        id="se-price"
        maxLength={SERVICE_PRICE_MAX}
        placeholder="Price (optional)"
        aria-label="Price"
        autoComplete="off"
        value={s.price}
        onChange={(e) => updateService(s.id, { price: e.target.value.replace(/\s+/g, " ") })}
      />
      <textarea
        className="lk-bio__oed-desc lk-bio__led-input"
        id="se-desc"
        data-multiline
        rows={1}
        maxLength={SERVICE_DESCRIPTION_MAX}
        placeholder="Description (optional)"
        aria-label="Description"
        value={s.description}
        onChange={(e) => updateService(s.id, { description: e.target.value })}
      />
      <input
        className="lk-bio__led-url lk-bio__led-input"
        id="se-url"
        value={ed.urlText}
        placeholder="Link (optional)"
        aria-label="Link"
        aria-describedby="se-err"
        inputMode="url"
        autoCapitalize="none"
        spellCheck={false}
        autoComplete="off"
        aria-invalid={ed.error?.field === "url" ? true : undefined}
        onChange={(e) => setOpen({ ...ed, urlText: e.target.value, error: ed.error?.field === "url" ? null : ed.error })}
      />
      <p className="lk-bio__err" id="se-err" role="alert">
        {ed.error?.message ?? ""}
      </p>
      <div className="lk-bio__led-row">
        <button
          type="button"
          className="lk-bio__led-btn"
          data-le="visible"
          aria-pressed={s.visible}
          aria-label="Show on page"
          title={s.visible ? "Shown on your page" : "Hidden from visitors"}
          onClick={() => updateService(s.id, { visible: !s.visible })}
        >
          {s.visible ? <Eye className="lk-icon" /> : <EyeSlash className="lk-icon" />}
        </button>
        <button type="button" className="lk-bio__led-btn" data-le="delete" aria-label="Delete service" title="Delete service" onClick={() => removeService(s.id)}>
          <TrashBin className="lk-icon" />
        </button>
      </div>
    </div>
  );

  const serviceButton = (s: PageService) => (
    <button
      key={s.id}
      type="button"
      className="lk-bio__offer lk-bio__editable"
      data-item
      data-edit-service={s.id}
      data-hidden={s.visible ? undefined : "true"}
      data-new={s.id === flash ? "true" : undefined}
      aria-label={`Edit ${s.title.trim() || "service"}${s.visible ? "" : " (hidden)"}`}
      aria-describedby="service-reorder-hint"
      onPointerDown={(e) => onItemPointerDown(e, "services", s.id)}
      onContextMenu={(e) => {
        if (drag.current && !drag.current.mouse) e.preventDefault();
      }}
      onKeyDown={(e) => onItemKeyDown(e, "services", s.id)}
      onClick={(e) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          e.preventDefault();
          return;
        }
        openEditor({ kind: "service", id: s.id, before: s, urlText: s.url ? displayUrl(s.url) : "", error: null }, "#se-title");
      }}
    >
      <ServiceCard service={s} />
      {s.visible ? null : (
        <span className="lk-bio__offer-flag">
          <EyeSlash className="lk-icon" />
          Hidden
        </span>
      )}
    </button>
  );

  const highlightsRow = page.highlights.length ? (
    <ul
      className="lk-bio__stats"
      aria-label="Highlights"
      onBlur={(e) => {
        // Leaving the row drops highlights with nothing typed in.
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        const kept = shownHighlights(pageRef.current.highlights);
        if (kept.length !== pageRef.current.highlights.length) setHighlights(kept);
      }}
    >
      {page.highlights.map((h, i) => (
        <li key={i} className="lk-bio__stat">
          <input
            id={`hl-value-${i}`}
            className="lk-bio__stat-value lk-bio__stat-input"
            maxLength={HIGHLIGHT_VALUE_MAX}
            placeholder="90k views"
            aria-label={`Highlight ${i + 1}`}
            autoComplete="off"
            value={h.value}
            onChange={(e) => setHighlights(pageRef.current.highlights.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)))}
            onKeyDown={(e) => highlightKeyDown(e, i, "value")}
          />
          <input
            id={`hl-label-${i}`}
            className="lk-bio__stat-label lk-bio__stat-input"
            maxLength={HIGHLIGHT_LABEL_MAX}
            placeholder="in 30 days"
            aria-label={`Highlight ${i + 1} label`}
            autoComplete="off"
            value={h.label}
            onChange={(e) => setHighlights(pageRef.current.highlights.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))}
            onKeyDown={(e) => highlightKeyDown(e, i, "label")}
          />
          <button type="button" className="lk-bio__stat-x" aria-label={`Remove highlight ${i + 1}`} title="Remove highlight" onClick={() => removeHighlight(i)}>
            <Xmark className="lk-icon" />
          </button>
        </li>
      ))}
      {page.highlights.length < MAX_HIGHLIGHTS ? (
        <li className="lk-bio__stat lk-bio__stat--add">
          <button type="button" className="lk-bio__stat-add" data-edit="add-highlight" aria-label="Add a highlight" onClick={addHighlight}>
            <Plus className="lk-icon" />
            Add
          </button>
        </li>
      ) : null}
    </ul>
  ) : (
    <button type="button" className="lk-bio__ghost lk-bio__ghost--stats" data-edit="add-highlight" onClick={addHighlight}>
      <Plus className="lk-icon" />
      Highlights
    </button>
  );

  const socialsOpen = open?.kind === "socials";

  const addLink = () => openEditor({ kind: "add", value: "", error: null }, "#add-url");
  // While Services or Offers has no tab yet, "+ Add" on Links asks what to add; otherwise each tab adds its own kind.
  const addControl =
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
    ) : hasServices && hasOffers ? (
      canAdd ? (
        <button type="button" className="lk-bio__add" data-edit="add" onClick={addLink}>
          <Plus className="lk-icon" />
          Add
        </button>
      ) : null
    ) : (
      <Dropdown>
        <Dropdown.Trigger className="lk-bio__add" data-edit="add">
          <Plus className="lk-icon" />
          Add
        </Dropdown.Trigger>
        <Dropdown.Popover placement="bottom" className="lk-add-menu">
          <Dropdown.Menu
            aria-label="Add"
            disabledKeys={[...(canAdd ? [] : ["link"]), ...(canAddService ? [] : ["service"]), ...(canAddOffer ? [] : ["offer"])]}
            onAction={(key) => (key === "service" ? addService() : key === "offer" ? addOffer() : addLink())}
          >
            <Dropdown.Item id="link" textValue="Link">
              <span className="lk-add-menu__icon">
                <LinkIcon className="lk-icon" aria-hidden />
              </span>
              <span className="lk-add-menu__text">
                <Label>Link</Label>
                <Description>Any URL</Description>
              </span>
            </Dropdown.Item>
            <Dropdown.Item id="service" textValue="Service">
              <span className="lk-add-menu__icon">
                <Calendar className="lk-icon" aria-hidden />
              </span>
              <span className="lk-add-menu__text">
                <Label>Service</Label>
                <Description>Something people can book</Description>
              </span>
            </Dropdown.Item>
            <Dropdown.Item id="offer" textValue="Offer">
              <span className="lk-add-menu__icon">
                <Tag className="lk-icon" aria-hidden />
              </span>
              <span className="lk-add-menu__text">
                <Label>Offer</Label>
                <Description>Discount code, deal or freebie</Description>
              </span>
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    );
  const linkList = (
    <div className="lk-bio__links" data-links data-reorder="links">
      {page.links.map((l) => (open?.kind === "link" && open.id === l.id ? linkEditor(l, open) : linkButton(l)))}
      {addControl}
    </div>
  );
  const publishState = dirty ? (
    <span className="lk-publish__state" data-state="draft">
      Unpublished changes
    </span>
  ) : (
    <span className="lk-publish__state">
      <CircleCheck className="lk-icon" />
      Everything is live
    </span>
  );

  return (
    <div ref={rootRef} className="lk-fit lk-mypage" data-design={designOpen ? "" : undefined}>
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
            <a className="lk-address__link" href={`/${username}`} target="_blank" rel="noopener">
              <Globe className="lk-icon lk-address__globe" />
              <span className="truncate">
                linkee.bio/<strong>{username}</strong>
              </span>
              <ArrowUpRightFromSquare className="lk-icon lk-address__out" aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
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
          <div className="lk-editor__actions">
            <Button variant={designOpen ? "secondary" : "tertiary"} size="sm" data-action="design" aria-expanded={designOpen} ref={designBtnRef} onPress={() => setDesignOpen((o) => !o)}>
              <Palette />
              Design
            </Button>
          </div>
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
            <BioShell theme={page.theme} mode="edit" photo={page.avatarUrl}>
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
                {highlightsRow}
                {field("bio", page.bio, "Bio", "Add a short bio", BIO_MAX, "lk-bio__text")}
              </div>

              {tabs.length > 1 ? (
                <>
                  <BioSwitch tabs={tabs} value={shownTab} onChange={switchTab} idBase="ed" />
                  <div className="lk-bio__panel" id="ed-panel" role="tabpanel" aria-labelledby={`ed-tab-${shownTab}`}>
                    {shownTab === "offers" ? (
                      <>
                        <div className="lk-bio__offers" data-reorder="offers">
                          {page.offers.map((o) => (open?.kind === "offer" && open.id === o.id ? offerEditor(o, open) : offerButton(o)))}
                        </div>
                        {canAddOffer ? (
                          <button type="button" className="lk-bio__add" data-edit="add-offer" onClick={addOffer}>
                            <Plus className="lk-icon" />
                            Add
                          </button>
                        ) : null}
                      </>
                    ) : shownTab === "services" ? (
                      <>
                        <div className="lk-bio__offers" data-reorder="services">
                          {page.services.map((s) => (open?.kind === "service" && open.id === s.id ? serviceEditor(s, open) : serviceButton(s)))}
                        </div>
                        {canAddService ? (
                          <button type="button" className="lk-bio__add" data-edit="add-service" onClick={addService}>
                            <Plus className="lk-icon" />
                            Add
                          </button>
                        ) : null}
                      </>
                    ) : (
                      linkList
                    )}
                  </div>
                </>
              ) : (
                linkList
              )}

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
          {publishState}
          {dirty ? (
            <>
              <Button variant="ghost" size="sm" onPress={discard} isDisabled={publishing}>
                Discard
              </Button>
              <Button variant="primary" className="lk-publish__btn" onPress={publish} isPending={publishing}>
                {publishing ? "Publishing…" : "Publish"}
                {publishing ? null : <PaperPlane />}
              </Button>
            </>
          ) : null}
        </div>
        {note ? <p className="lk-editor__note">{note}</p> : null}
      </div>
      {designOpen ? <DesignPanel content={page} ownerId={ownerId} onClose={closeDesign} onTheme={(theme: Theme) => setPage({ ...pageRef.current, theme })} /> : null}
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void onPhotoPicked(e.target.files?.[0]).finally(() => (e.target.value = ""))} />
      <span id="reorder-hint" className="sr-only">
        Opens the link editor. To reorder, drag it, or press Alt with the up or down arrow.
      </span>
      <span id="offer-reorder-hint" className="sr-only">
        Opens the offer editor. To reorder, drag it, or press Alt with the up or down arrow.
      </span>
      <span id="service-reorder-hint" className="sr-only">
        Opens the service editor. To reorder, drag it, or press Alt with the up or down arrow.
      </span>
      <span className="sr-only" aria-live="polite">
        {reorderStatus}
      </span>
    </div>
  );
}
