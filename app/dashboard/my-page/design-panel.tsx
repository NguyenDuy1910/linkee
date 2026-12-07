"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ChevronLeft, Plus, Xmark } from "@gravity-ui/icons";
import { Button, Tabs } from "@heroui/react";
import { ButtonStylePicker, CornersPicker, FontPicker, ShowMoreButton, TemplatePicker, useShowMore } from "@/components/bio/look-pickers";
import { prepareBackgroundImage } from "@/components/bio/resize-image";
import { uploadMedia } from "@/components/publishing/upload";
import { notify, Row, RowInput, RowList } from "@/components/ui";
import { BACKGROUND_GRADIENTS, BACKGROUND_SOLIDS, GRADIENTS_SHOWN, SOLIDS_SHOWN, backgroundKind, getTemplate, resolveTheme, type Theme } from "@/lib/bio";
import type { PageContent } from "@/lib/data/types";

type Section = "template" | "background";
type BackgroundTab = "solid" | "gradient" | "image";
const HEX = /^[0-9a-f]{6}$/i;

/** RowList row "Color": a swatch that opens the browser's color picker, and the hex (typed with or without "#"). */
function ColorRow({ id, value, onChange }: { id: string; value: string; onChange: (hex: string) => void }) {
  // What's typed, while it's being typed; otherwise the current color shows.
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <RowList className="lk-colorrow">
      <Row label="Color" htmlFor={id}>
        <span className="lk-colorrow__value">
          <label className="lk-colorrow__swatch" style={{ background: value }}>
            <input type="color" value={value} aria-label="Color picker" onChange={(e) => onChange(e.target.value.toLowerCase())} />
          </label>
          <RowInput
            id={id}
            prefix="#"
            value={typed ?? value.slice(1).toUpperCase()}
            autoComplete="off"
            onChange={(raw) => {
              const hex = raw.trim().replace(/^#/, "");
              setTyped(hex);
              if (HEX.test(hex)) onChange(`#${hex.toLowerCase()}`);
            }}
            onBlur={() => setTyped(null)}
          />
        </span>
      </Row>
    </RowList>
  );
}

/** Solid or gradient swatches: the first `shown` (plus the current one), then "More …" shows them all in place. */
function Swatches({ values, shown, moreLabel, value, onPick }: { values: readonly string[]; shown: number; moreLabel: string; value: Theme["background"]; onPick: (v: string) => void }) {
  const { ref, all, visible, firstExtra, showMore } = useShowMore(values, shown, values.findIndex((v) => v === value));
  return (
    <div ref={ref} className="lk-swatches-wrap">
      <div className="lk-swatches">
        {visible.map((v, i) => (
          <button
            key={v}
            type="button"
            className="lk-swatch"
            style={{ background: v }}
            aria-label={v.startsWith("linear") ? "Gradient" : v}
            aria-pressed={value === v}
            data-more-first={i === firstExtra || undefined}
            onClick={() => onPick(v)}
          />
        ))}
      </div>
      {all ? null : <ShowMoreButton label={moreLabel} onPress={showMore} />}
    </div>
  );
}

/**
 * Design: a panel beside the page (under it on phones), not over it — every pick shows on the page at
 * once. First: Template | Background side by side. Clicking a template opens its Font · Corners ·
 * Button style, with "‹ Templates" back. × or Esc closes the panel.
 */
export function DesignPanel({
  onClose,
  content,
  onTheme,
  ownerId,
}: {
  onClose: () => void;
  content: PageContent;
  onTheme: (theme: Theme) => void;
  /** Admin editing someone's page: uploads go to the page owner. */
  ownerId?: string;
}) {
  const theme = content.theme;
  const [step, setStep] = useState<"templates" | "customize">("templates");
  const [section, setSection] = useState<Section>("template");
  const [tab, setTab] = useState<BackgroundTab>(backgroundKind(theme.background) ?? "solid");
  const [uploading, setUploading] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // The latest theme, for an upload that finishes later and for Undo.
  const themeRef = useRef(theme);
  useEffect(() => {
    themeRef.current = theme;
  });
  const resolved = resolveTheme(theme);
  const image = typeof theme.background === "object" ? theme.background : null;
  // A new background drops a custom text color; the button keeps its Color.
  const setBackground = (background: Theme["background"]) => onTheme({ ...themeRef.current, background, text: undefined });
  const picker = { theme, onChange: onTheme, content };

  // Each step starts at the top with focus on its heading; the templates step on the chosen template.
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
    if (step !== "templates") return;
    const t = setTimeout(() => bodyRef.current?.querySelector<HTMLElement>('.lk-look--templates [aria-checked="true"]')?.scrollIntoView({ inline: "center", block: "nearest" }), 50);
    return () => clearTimeout(t);
  }, [step]);

  // Customizing is a history entry, so every usual "back" returns to Templates: the mouse's back button,
  // a two-finger swipe on a trackpad, Alt+←, a phone's back gesture — as well as "‹ Templates" and Esc.
  const inHistory = useRef(false);
  const customize = () => {
    if (!inHistory.current) {
      window.history.pushState(null, "");
      inHistory.current = true;
    }
    setStep("customize");
  };
  const back = () => (inHistory.current ? window.history.back() : setStep("templates"));
  useEffect(() => {
    const onPop = () => {
      if (!inHistory.current) return;
      inHistory.current = false;
      setStep("templates");
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // Closed while customizing: drop the entry so the next Back leaves My Page as usual.
      if (inHistory.current) window.history.back();
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    e.preventDefault();
    if (step === "customize") back();
    else onClose();
  };
  async function onImagePicked(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify({ title: "Choose an image", description: "Use a JPG, PNG, WebP or GIF photo.", tone: "danger" });
      return;
    }
    setUploading(true);
    try {
      let prepared: { blob: Blob; color: string };
      try {
        prepared = await prepareBackgroundImage(file);
      } catch {
        notify({ title: "Couldn't read that image", description: "Try a different image.", tone: "danger" });
        return;
      }
      const uploaded = await uploadMedia(prepared.blob, "background.jpg", undefined, { ownerId });
      if (!uploaded.ok) {
        notify({ title: "Couldn't upload that image", description: uploaded.error, tone: "danger" });
        return;
      }
      setBackground({ image: uploaded.data.url, color: prepared.color });
    } finally {
      setUploading(false);
    }
  }

  function removeImage() {
    const was = themeRef.current.background;
    setBackground(undefined);
    notify({ title: "Image removed", action: { label: "Undo", onPress: () => setBackground(was) } });
  }

  const defaultSwatch = (
    <button
      type="button"
      className="lk-swatch lk-swatch--default"
      style={{ background: resolveTheme({ ...theme, background: undefined }).background } as CSSProperties}
      aria-label="Template default"
      title="Template default"
      aria-pressed={!theme.background}
      onClick={() => setBackground(undefined)}
    />
  );
  const swatches = (values: readonly string[], shown: number, moreLabel: string) => (
    <Swatches key={moreLabel} values={values} shown={shown} moreLabel={moreLabel} value={theme.background} onPick={setBackground} />
  );

  return (
    <aside className="lk-design" aria-labelledby="design-title" onKeyDown={onKeyDown}>
      <header className="lk-design__head">
        {step === "customize" ? (
          <Button variant="ghost" size="sm" className="lk-design__back" onPress={back}>
            <ChevronLeft />
            Templates
          </Button>
        ) : null}
        <h2 id="design-title" ref={headingRef} tabIndex={-1}>
          {step === "templates" ? "Design" : getTemplate(theme.preset).label}
        </h2>
        <Button variant="ghost" size="sm" isIconOnly aria-label="Close design" onPress={onClose}>
          <Xmark />
        </Button>
      </header>
      <div className="lk-design__body" ref={bodyRef}>
        {step === "templates" ? (
          <>
            <Tabs className="lk-design__tabs" selectedKey={section} onSelectionChange={(k) => setSection(k as Section)}>
              <Tabs.ListContainer>
                <Tabs.List aria-label="Design">
                  <Tabs.Tab id="template">
                    Template
                    <Tabs.Indicator />
                  </Tabs.Tab>
                  <Tabs.Tab id="background">
                    Background
                    <Tabs.Indicator />
                  </Tabs.Tab>
                </Tabs.List>
              </Tabs.ListContainer>
            </Tabs>
            {section === "template" ? (
              <TemplatePicker {...picker} onOpen={customize} />
            ) : (
              <section className="lk-dsec" aria-label="Background">
                <Tabs className="lk-bgtabs" selectedKey={tab} onSelectionChange={(k) => setTab(k as BackgroundTab)}>
                  <Tabs.ListContainer>
                    <Tabs.List aria-label="Background type">
                      <Tabs.Tab id="solid">
                        Solid
                        <Tabs.Indicator />
                      </Tabs.Tab>
                      <Tabs.Tab id="gradient">
                        Gradient
                        <Tabs.Indicator />
                      </Tabs.Tab>
                      <Tabs.Tab id="image">
                        Image
                        <Tabs.Indicator />
                      </Tabs.Tab>
                    </Tabs.List>
                  </Tabs.ListContainer>
                </Tabs>
                <div className="lk-bgpick">
                  {defaultSwatch}
                  {tab === "solid" ? swatches(BACKGROUND_SOLIDS, SOLIDS_SHOWN, "More colors") : null}
                  {tab === "gradient" ? swatches(BACKGROUND_GRADIENTS, GRADIENTS_SHOWN, "More gradients") : null}
                  {tab === "image" ? (
                    <div className="lk-bgimage">
                      {image ? (
                        <span className="lk-bgimage__pick">
                          <button type="button" className="lk-bgimage__thumb" aria-label="Change image" title="Change image" aria-busy={uploading || undefined} disabled={uploading} onClick={() => fileRef.current?.click()}>
                            {/* eslint-disable-next-line @next/next/no-img-element -- an upload served by /media */}
                            <img src={image.image} alt="" />
                          </button>
                          <button type="button" className="lk-bgimage__x" aria-label="Remove image" title="Remove image" disabled={uploading} onClick={removeImage}>
                            <Xmark className="lk-icon" aria-hidden />
                          </button>
                        </span>
                      ) : (
                        <button type="button" className="lk-bgimage__add" aria-busy={uploading || undefined} disabled={uploading} onClick={() => fileRef.current?.click()}>
                          <Plus className="lk-icon" aria-hidden />
                          {uploading ? "Uploading…" : "Upload"}
                        </button>
                      )}
                      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void onImagePicked(e.target.files?.[0]).finally(() => (e.target.value = ""))} />
                    </div>
                  ) : null}
                </div>
                {tab === "solid" ? <ColorRow id="design-background-color" value={resolved.baseColor} onChange={setBackground} /> : null}
              </section>
            )}
          </>
        ) : (
          <>
            <section className="lk-dsec">
              <h3>Font</h3>
              <FontPicker {...picker} />
            </section>
            <section className="lk-dsec">
              <h3>Corners</h3>
              <CornersPicker {...picker} />
            </section>
            <section className="lk-dsec">
              <h3>Button style</h3>
              <ButtonStylePicker {...picker} />
              <ColorRow id="design-button-color" value={resolved.accent} onChange={(accent) => onTheme({ ...themeRef.current, accent })} />
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
