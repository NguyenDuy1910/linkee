"use client";

import { Tabs } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export interface UrlTab {
  id: string;
  label: string;
  count?: number;
  /** Where picking the tab navigates (filters live in the URL). */
  href: string;
}

/** Segmented filter tabs whose state is the URL (HeroUI Tabs without panels). */
export function UrlTabs({ label, value, tabs }: { label: string; value: string; tabs: UrlTab[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState(value);
  const [, startTransition] = useTransition();
  // A navigation elsewhere (search, back button) changes `value`: follow it.
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setSelected(value);
  }
  return (
    <Tabs
      selectedKey={selected}
      onSelectionChange={(key) => {
        const tab = tabs.find((t) => t.id === String(key));
        if (!tab) return;
        setSelected(tab.id);
        startTransition(() => router.push(tab.href, { scroll: false }));
      }}
      className="lk-admin-tabs"
    >
      <Tabs.ListContainer>
        <Tabs.List aria-label={label}>
          {tabs.map((t) => (
            <Tabs.Tab key={t.id} id={t.id}>
              {t.label}
              {t.count === undefined ? null : <span className="lk-admin-tabs__count">{t.count.toLocaleString("en-US")}</span>}
              <Tabs.Indicator />
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs.ListContainer>
    </Tabs>
  );
}
