"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@heroui/react";
import { BioPage } from "@/components/bio/bio-page";
import { PageCard } from "@/components/bio/page-card";
import { BUTTON_FILLS, BUTTON_SHAPES, FONTS, FONTS_SHOWN, THEMES, lookTheme, resolveTheme, type Theme } from "@/lib/bio";
import { pageFontsClass } from "@/lib/page-fonts";
import type { PageContent, PageLink } from "@/lib/data/types";

/**
 * Design pickers: choices are shown, not described. Templates are real miniature pages in the creator's
 * own name, photo and links; fonts write the name; corners and button styles draw the button. Every
 * group is a radiogroup with roving focus and arrow keys; picking applies at once via onChange.
 */

const SAMPLE_LINKS: PageLink[] = ["Shop my favorites", "Watch my latest video", "Join the newsletter"].map((title, i) => ({ id: `sample${i}`, title, url: "", visible: true }));
const SAMPLE_SOCIALS: PageContent["socials"] = (["instagram", "tiktok", "youtube"] as const).map((platform) => ({ platform, url: "sample" }));
const CORNER_SAMPLE: Record<string, string> = { square: "3px", rounded: "8px", pill: "999px" };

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

function RadioGroup({ label, className, options, value, onPick }: { label: string; className: string; options: Option[]; value: string; onPick: (value: string) => void }) {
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

/** Template thumbnails: the creator's page (samples when it has none) in each template. Picking one also sets its font, corners and button style. */
export function TemplatePicker({ theme, onChange, content, name }: PickerProps) {
  const base = { ...withSamples(content), displayName: name ?? content.displayName };
  return (
    <RadioGroup
      label="Template"
      className="lk-look--templates"
      value={theme.preset}
      onPick={(v) => onChange(lookTheme(v))}
      options={THEMES.map((t) => ({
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
  );
}

/** Font cards: the creator's name written in each font. The first FONTS_SHOWN, then "More fonts" shows the rest in place. */
export function FontPicker({ theme, onChange, content, name }: PickerProps) {
  const text = nameOf(content, name);
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  // A page on one of the extra fonts (picked earlier, or by a template) shows them all.
  const all = more || FONTS.findIndex((f) => f.id === theme.font) >= FONTS_SHOWN;
  const showMore = () => {
    setMore(true);
    requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>(`[data-value="${FONTS[FONTS_SHOWN].id}"]`)?.focus());
  };
  return (
    <div ref={ref} className="lk-fonts">
      <RadioGroup
        label="Font"
        className={`lk-look--fonts ${pageFontsClass}`}
        value={theme.font}
        onPick={(v) => onChange({ ...theme, font: v as Theme["font"] })}
        options={(all ? FONTS : FONTS.slice(0, FONTS_SHOWN)).map((f) => ({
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
      {all ? null : (
        <Button variant="ghost" size="sm" onPress={showMore}>
          More fonts
        </Button>
      )}
    </div>
  );
}

/** Corners: a button outline drawn with each radius. */
export function CornersPicker({ theme, onChange }: PickerProps) {
  return (
    <RadioGroup
      label="Corners"
      className="lk-look--chips"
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

/** Button style: each style drawn as a real button on the page's own background and colors. */
export function ButtonStylePicker({ theme, onChange }: PickerProps) {
  return (
    <RadioGroup
      label="Button style"
      className="lk-look--chips"
      value={theme.buttonFill}
      onPick={(v) => onChange({ ...theme, buttonFill: v as Theme["buttonFill"] })}
      options={BUTTON_FILLS.map((f) => {
        const r = resolveTheme({ ...theme, buttonFill: f.id });
        const button: CSSProperties = { background: r.button.background, color: r.button.color, borderColor: r.button.border, borderRadius: CORNER_SAMPLE[theme.buttonShape] ?? "8px" };
        return {
          value: f.id,
          label: f.label,
          className: "lk-look__opt--chip",
          inner: (
            <span className="lk-look__tile" style={{ background: r.background }} aria-hidden>
              <span className="lk-look__btn" style={button}>
                <i />
              </span>
            </span>
          ),
        };
      })}
    />
  );
}
