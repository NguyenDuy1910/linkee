"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@heroui/react";
import { BioPage } from "@/components/bio/bio-page";
import { PageCard } from "@/components/bio/page-card";
import { BUTTON_FILLS, BUTTON_SHAPES, FONTS, FONTS_SHOWN, THEMES, THEMES_SHOWN, isTemplateLook, lookTheme, type Theme } from "@/lib/bio";
import { pageFontsClass } from "@/lib/page-fonts";
import type { PageContent, PageLink } from "@/lib/data/types";

/**
 * Design pickers: choices are shown, not described. Templates are real miniature pages in the creator's
 * own name, photo and links; fonts write the name; corners and button styles draw the button. Every
 * group is a radiogroup with roving focus and arrow keys; picking applies at once via onChange.
 */

const SAMPLE_LINKS: PageLink[] = ["Shop my favorites", "Watch my latest video", "Join the newsletter"].map((title, i) => ({ id: `sample${i}`, title, url: "", visible: true }));
const SAMPLE_SOCIALS: PageContent["socials"] = (["instagram", "tiktok", "youtube"] as const).map((platform) => ({ platform, url: "sample" }));
const CORNER_SAMPLE: Record<string, string> = { square: "0px", slight: "3px", rounded: "7px", curved: "10px", pill: "999px" };

/** The page as a preview shows it: sample links and icons stand in while the page has none. */
export function withSamples(content: PageContent): PageContent {
  const own = content.links.filter((l) => l.visible && l.title.trim());
  return { ...content, links: own.length ? own : SAMPLE_LINKS, socials: content.socials.some((x) => x.url.trim()) ? content.socials : SAMPLE_SOCIALS };
}

interface PickerProps {
  theme: Theme;
  onChange: (next: Theme) => void;
  /** The creator's page, for the drawn previews. */
  content: PageContent;
  /** Name to write (onboarding passes the name being typed). */
  name?: string;
}

interface Option {
  value: string;
  label: string;
  className: string;
  inner: ReactNode;
}

function RadioGroup({ label, className, options, value, onPick, firstExtra }: { label: string; className: string; options: Option[]; value: string; onPick: (value: string) => void; firstExtra?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const focusable = options.some((o) => o.value === value) ? value : options[0]?.value;
  const pick = (v: string, fromKey: boolean) => {
    onPick(v);
    requestAnimationFrame(() => {
      const el = ref.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(v)}"]`);
      el?.focus({ preventScroll: true });
      if (fromKey) el?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>, i: number) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      return pick(options[i].value, true);
    }
    const step = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
    const to = e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : step ? (i + step + options.length) % options.length : -1;
    if (to < 0) return;
    e.preventDefault();
    pick(options[to].value, true);
  };
  return (
    <div ref={ref} className={`lk-look ${className}`} role="radiogroup" aria-label={label}>
      {options.map((o, i) => (
        <div
          key={o.value}
          className={`lk-look__opt ${o.className}`}
          role="radio"
          tabIndex={o.value === focusable ? 0 : -1}
          aria-checked={o.value === value}
          aria-label={o.label}
          data-value={o.value}
          data-more-first={i === firstExtra || undefined}
          onClick={() => pick(o.value, false)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {o.inner}
          <span className="lk-look__label">{o.label}</span>
        </div>
      ))}
    </div>
  );
}

const nameOf = (content: PageContent, name?: string) => (name ?? content.displayName).trim() || "Your name";

/**
 * Long option lists show their first `shown` (plus the current pick when it's further down), then a
 * "More …" button shows them all in place (focus moves to the first new option); "Show less" folds
 * them back (focus returns to "More …").
 */
export function useShowMore<T>(items: readonly T[], shown: number, pickedIndex: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const state: "none" | "more" | "less" = items.length <= shown ? "none" : more ? "less" : "more";
  const visible = state !== "more" ? items : pickedIndex >= shown ? [...items.slice(0, shown), items[pickedIndex]] : items.slice(0, shown);
  const toggle = () => {
    setMore(!more);
    requestAnimationFrame(() => {
      if (!more) return ref.current?.querySelector<HTMLElement>(`[data-more-first]`)?.focus();
      ref.current?.scrollIntoView({ block: "nearest" });
      ref.current?.querySelector<HTMLElement>(".lk-more")?.focus({ preventScroll: true });
    });
  };
  return { ref, state, visible, firstExtra: state === "less" ? shown : undefined, toggle };
}

export function ShowMoreButton({ label, state, onPress }: { label: string; state: "none" | "more" | "less"; onPress: () => void }) {
  if (state === "none") return null;
  return (
    <Button variant="ghost" size="sm" className="lk-more" onPress={onPress}>
      {state === "more" ? label : "Show less"}
    </Button>
  );
}

/**
 * Template thumbnails: the creator's page (samples when it has none) in each template. Picking a
 * template sets its whole look (font, corners, button style, colors, background); picking the current
 * one again resets your changes to it (`onReset` gets the look before, for Undo).
 */
export function TemplatePicker({ theme, onChange, content, name, onReset }: PickerProps & { onReset?: (was: Theme) => void }) {
  const base = { ...withSamples(content), displayName: name ?? content.displayName };
  const { ref, state, visible, firstExtra, toggle } = useShowMore(THEMES, THEMES_SHOWN, THEMES.findIndex((t) => t.id === theme.preset));
  const pick = (v: string) => {
    if (v !== theme.preset) return onChange(lookTheme(v));
    if (isTemplateLook(theme)) return;
    onChange(lookTheme(v));
    onReset?.(theme);
  };
  return (
    <div ref={ref} className="lk-pick">
      <RadioGroup
        label="Template"
        className="lk-look--templates"
        value={theme.preset}
        onPick={pick}
        firstExtra={firstExtra}
        options={visible.map((t) => ({
          value: t.id,
          label: t.label,
          className: "lk-look__opt--template",
          inner: (
            <span className="lk-look__thumb" aria-hidden>
              {/* The chosen template shows your tweaks to it; the others their own complete look. */}
              <PageCard size="thumb">
                <BioPage page={{ ...base, theme: t.id === theme.preset ? theme : lookTheme(t.id) }} mode="thumb" />
              </PageCard>
            </span>
          ),
        }))}
      />
      <ShowMoreButton label="More templates" state={state} onPress={toggle} />
    </div>
  );
}

/** Font cards: the creator's name written in each font. The first FONTS_SHOWN, then "More fonts" shows the rest in place. */
export function FontPicker({ theme, onChange, content, name }: PickerProps) {
  const text = nameOf(content, name);
  const { ref, state, visible, firstExtra, toggle } = useShowMore(FONTS, FONTS_SHOWN, FONTS.findIndex((f) => f.id === theme.font));
  return (
    <div ref={ref} className="lk-pick">
      <RadioGroup
        label="Font"
        className={`lk-look--fonts ${pageFontsClass}`}
        value={theme.font}
        onPick={(v) => onChange({ ...theme, font: v as Theme["font"] })}
        firstExtra={firstExtra}
        options={visible.map((f) => ({
          value: f.id,
          label: f.label,
          className: "lk-look__opt--font",
          inner: (
            <span className="lk-look__font" style={{ fontFamily: f.stack, fontSize: `${(19 * f.scale).toFixed(1)}px` }}>
              {text}
            </span>
          ),
        }))}
      />
      <ShowMoreButton label="More fonts" state={state} onPress={toggle} />
    </div>
  );
}

/** Corners: a button outline drawn with each radius. */
export function CornersPicker({ theme, onChange }: PickerProps) {
  return (
    <RadioGroup
      label="Corners"
      className="lk-look--chips lk-look--corners"
      value={theme.buttonShape}
      onPick={(v) => onChange({ ...theme, buttonShape: v as Theme["buttonShape"] })}
      options={BUTTON_SHAPES.map((c) => ({
        value: c.id,
        label: c.label,
        className: "lk-look__opt--chip",
        inner: (
          <span className="lk-look__corner" aria-hidden>
            <i style={{ borderRadius: CORNER_SAMPLE[c.id] ?? c.radius }} />
          </span>
        ),
      }))}
    />
  );
}

/**
 * Button style: each style as a plain button in neutral colors, so the three read apart on any page —
 * Solid filled, Outline an edge, Soft a frosted button over a photo (what it's made for).
 */
export function ButtonStylePicker({ theme, onChange }: PickerProps) {
  const borderRadius = CORNER_SAMPLE[theme.buttonShape] ?? "8px";
  return (
    <RadioGroup
      label="Button style"
      className="lk-look--chips"
      value={theme.buttonFill}
      onPick={(v) => onChange({ ...theme, buttonFill: v as Theme["buttonFill"] })}
      options={BUTTON_FILLS.map((f) => ({
        value: f.id,
        label: f.label,
        className: "lk-look__opt--chip",
        inner: (
          <span className={`lk-look__tile lk-look__tile--${f.id}`} aria-hidden>
            <span className={`lk-look__btn lk-look__btn--${f.id}`} style={{ borderRadius }} />
          </span>
        ),
      }))}
    />
  );
}
