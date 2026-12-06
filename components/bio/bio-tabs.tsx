"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CircleCheck, Copy } from "@gravity-ui/icons";
import { copyText } from "@/components/ui";

export type BioTab = "links" | "offers";

/** The Links | Offers switch (segmented, tab semantics). Presentational: the caller owns the state. */
export function BioSwitch({ value, onChange, idBase }: { value: BioTab; onChange: (tab: BioTab) => void; idBase: string }) {
  const tabs: { id: BioTab; label: string }[] = [
    { id: "links", label: "Links" },
    { id: "offers", label: "Offers" },
  ];
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = value === "links" ? "offers" : "links";
    onChange(next);
    (e.currentTarget.parentElement?.querySelector(`#${CSS.escape(`${idBase}-tab-${next}`)}`) as HTMLElement | null)?.focus();
  };
  return (
    <div className="lk-bio__switch" role="tablist" aria-label="Links and offers">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={`${idBase}-tab-${t.id}`}
          aria-selected={value === t.id}
          aria-controls={`${idBase}-panel`}
          tabIndex={value === t.id ? 0 : -1}
          className="lk-bio__switch-opt"
          onClick={() => onChange(t.id)}
          onKeyDown={onKeyDown}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Public page: Links (default; Offers when there are no links) | Offers, both lists rendered on the server. */
export function BioTabs({ links, offers, defaultTab = "links" }: { links: ReactNode; offers: ReactNode; defaultTab?: BioTab }) {
  const [tab, setTab] = useState<BioTab>(defaultTab);
  const idBase = useId().replace(/:/g, "");
  return (
    <>
      <BioSwitch value={tab} onChange={setTab} idBase={idBase} />
      <div className="lk-bio__panel" id={`${idBase}-panel`} role="tabpanel" aria-labelledby={`${idBase}-tab-${tab}`}>
        {tab === "links" ? links : offers}
      </div>
    </>
  );
}

/** An offer's code: tap to copy, says "Copied" for a moment. */
export function OfferCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      className="lk-bio__code"
      data-copied={copied ? "true" : undefined}
      aria-label={copied ? `Code ${code} copied` : `Copy code ${code}`}
      onClick={async () => {
        if (!(await copyText(code))) return;
        setCopied(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), 1800);
      }}
    >
      <span className="lk-bio__code-text">{code}</span>
      <span className="lk-bio__code-state" aria-hidden>
        {copied ? <CircleCheck className="lk-icon" /> : <Copy className="lk-icon" />}
        {copied ? "Copied" : null}
      </span>
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied" : ""}
      </span>
    </button>
  );
}
