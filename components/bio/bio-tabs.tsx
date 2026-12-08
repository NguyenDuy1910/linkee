"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CircleCheck, Copy } from "@gravity-ui/icons";
import { copyText } from "@/components/ui";

/** Switch order on the page and in the editor. */
export type BioTab = "links" | "services" | "offers";
const TAB_LABELS: Record<BioTab, string> = { links: "Links", services: "Services", offers: "Offers" };

/** The Links | Services | Offers switch (segmented, tab semantics). Presentational: the caller owns the state. */
export function BioSwitch({ tabs, value, onChange, idBase }: { tabs: BioTab[]; value: BioTab; onChange: (tab: BioTab) => void; idBase: string }) {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const step = e.key === "ArrowRight" ? 1 : -1;
    const next = tabs[(tabs.indexOf(value) + step + tabs.length) % tabs.length];
    onChange(next);
    (e.currentTarget.parentElement?.querySelector(`#${CSS.escape(`${idBase}-tab-${next}`)}`) as HTMLElement | null)?.focus();
  };
  return (
    <div className="lk-bio__switch" role="tablist" aria-label="Page sections">
      {tabs.map((t) => (
        <button
          key={t}
          type="button"
          role="tab"
          id={`${idBase}-tab-${t}`}
          aria-selected={value === t}
          aria-controls={`${idBase}-panel`}
          tabIndex={value === t ? 0 : -1}
          className="lk-bio__switch-opt"
          onClick={() => onChange(t)}
          onKeyDown={onKeyDown}
        >
          {TAB_LABELS[t]}
        </button>
      ))}
    </div>
  );
}

/** The switch as previews draw it: the first tab selected, not interactive. */
export function StaticSwitch({ tabs }: { tabs: BioTab[] }) {
  return (
    <div className="lk-bio__switch" aria-hidden>
      {tabs.map((t, i) => (
        <span key={t} className="lk-bio__switch-opt" aria-selected={i === 0 ? "true" : undefined}>
          {TAB_LABELS[t]}
        </span>
      ))}
    </div>
  );
}

/** Public page: the non-empty tabs in switch order (the first one selected), every list rendered on the server. */
export function BioTabs({ panels }: { panels: { tab: BioTab; content: ReactNode }[] }) {
  const tabs = panels.map((p) => p.tab);
  const [tab, setTab] = useState<BioTab>(tabs[0]);
  const idBase = useId().replace(/:/g, "");
  return (
    <>
      <BioSwitch tabs={tabs} value={tab} onChange={setTab} idBase={idBase} />
      <div className="lk-bio__panel" id={`${idBase}-panel`} role="tabpanel" aria-labelledby={`${idBase}-tab-${tab}`}>
        {panels.find((p) => p.tab === tab)?.content}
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
