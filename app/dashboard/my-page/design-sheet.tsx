"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Plus } from "@gravity-ui/icons";
import { Modal, Tabs } from "@heroui/react";
import { ButtonStylePicker, CornersPicker, FontPicker, TemplatePicker } from "@/components/bio/look-pickers";
import { BACKGROUND_GRADIENTS, BACKGROUND_SOLIDS, resolveTheme, type Theme } from "@/lib/bio";
import type { PageContent } from "@/lib/data/types";

/** Design: the one sheet. Every pick applies to the draft at once; × / Esc / tap outside close it. */
export function DesignSheet({ isOpen, onOpenChange, content, onTheme }: { isOpen: boolean; onOpenChange: (open: boolean) => void; content: PageContent; onTheme: (theme: Theme) => void }) {
  const theme = content.theme;
  const [bgMode, setBgMode] = useState<"solid" | "gradient">(theme.background?.startsWith("linear") ? "gradient" : "solid");
  const bodyRef = useRef<HTMLDivElement>(null);
  const setBackground = (background: string | undefined) => onTheme({ ...theme, background: background as Theme["background"], text: undefined, accent: undefined });
  const custom = theme.background && !theme.background.startsWith("linear") ? theme.background : "#ffffff";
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
                  </section>
                </div>
                <section className="lk-dsec">
                  <div className="lk-dsec__head">
                    <h3>Background</h3>
                    <Tabs selectedKey={bgMode} onSelectionChange={(k) => setBgMode(k as "solid" | "gradient")}>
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
                        </Tabs.List>
                      </Tabs.ListContainer>
                    </Tabs>
                  </div>
                  <div className="lk-swatches">
                    <button
                      type="button"
                      className="lk-swatch lk-swatch--default"
                      style={{ background: resolveTheme({ ...theme, background: undefined }).background } as CSSProperties}
                      aria-label="Template default"
                      title="Template default"
                      aria-pressed={!theme.background}
                      onClick={() => setBackground(undefined)}
                    />
                    {(bgMode === "solid" ? BACKGROUND_SOLIDS : BACKGROUND_GRADIENTS).map((v) => (
                      <button
                        key={v}
                        type="button"
                        className="lk-swatch"
                        style={{ background: v }}
                        aria-label={v.startsWith("linear") ? "Gradient" : v}
                        aria-pressed={theme.background === v}
                        onClick={() => setBackground(v)}
                      />
                    ))}
                    {bgMode === "solid" ? (
                      <label className="lk-swatch lk-swatch--custom" title="Custom color">
                        <Plus className="lk-icon" />
                        <input type="color" value={custom} aria-label="Custom background color" onChange={(e) => setBackground(e.target.value.toLowerCase())} />
                      </label>
                    ) : null}
                  </div>
                </section>
              </div>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
  );
}
