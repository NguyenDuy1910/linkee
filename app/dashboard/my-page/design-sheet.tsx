"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Plus, Xmark } from "@gravity-ui/icons";
import { Modal, Tabs } from "@heroui/react";
import { ButtonStylePicker, CornersPicker, FontPicker, ShowMoreButton, TemplatePicker, useShowMore } from "@/components/bio/look-pickers";
import { prepareBackgroundImage } from "@/components/bio/resize-image";
import { uploadMedia } from "@/components/publishing/upload";
import { notify, Row, RowInput, RowList } from "@/components/ui";
import { BACKGROUND_GRADIENTS, BACKGROUND_SOLIDS, GRADIENTS_SHOWN, SOLIDS_SHOWN, backgroundKind, resolveTheme, type Theme } from "@/lib/bio";
import type { PageContent } from "@/lib/data/types";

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

/** Design: the one sheet. Every pick applies to the draft at once; × / Esc / tap outside close it. */
export function DesignSheet({
  isOpen,
  onOpenChange,
  content,
  onTheme,
  ownerId,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  content: PageContent;
  onTheme: (theme: Theme) => void;
  /** Admin editing someone's page: uploads go to the page owner. */
  ownerId?: string;
}) {
  const theme = content.theme;
  const [tab, setTab] = useState<BackgroundTab>(backgroundKind(theme.background) ?? "solid");
  const [uploading, setUploading] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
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

  // Start on the chosen template (it's a swipeable row on phones).
  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => {
      const el = bodyRef.current?.querySelector<HTMLElement>('.lk-look--templates [aria-checked="true"]');
      el?.scrollIntoView({ inline: "center", block: "nearest" });
      el?.focus({ preventScroll: true });
    }, 50);
    return () => clearTimeout(t);
  }, [isOpen]);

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
    <Modal.Backdrop className="lk-sheet-backdrop" isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="lk-sheet lk-sheet--design">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Design</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <div data-sheet-body ref={bodyRef}>
              <section className="lk-dsec">
                <h3>Template</h3>
                <TemplatePicker {...picker} />
              </section>
              <section className="lk-dsec">
                <h3>Font</h3>
                <FontPicker {...picker} />
              </section>
              <div className="lk-dsec__pair">
                <section className="lk-dsec">
                  <h3>Corners</h3>
                  <CornersPicker {...picker} />
                </section>
                <section className="lk-dsec">
                  <h3>Button style</h3>
                  <ButtonStylePicker {...picker} />
                  <ColorRow id="design-button-color" value={resolved.accent} onChange={(accent) => onTheme({ ...themeRef.current, accent })} />
                </section>
              </div>
              <section className="lk-dsec">
                <div className="lk-dsec__head">
                  <h3>Background</h3>
                  <Tabs selectedKey={tab} onSelectionChange={(k) => setTab(k as BackgroundTab)}>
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
                </div>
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
            </div>
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
