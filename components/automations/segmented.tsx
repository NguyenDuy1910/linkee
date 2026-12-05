"use client";

import { Tabs } from "@heroui/react";

/** Segmented control (HeroUI Tabs, segment style) without panels: Tone, Posts, Analytics range. */
export function Segmented<T extends string>({
  label,
  labelledBy,
  options,
  value,
  onChange,
  fullWidth = false,
  size,
}: {
  label?: string;
  labelledBy?: string;
  options: ReadonlyArray<{ id: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  fullWidth?: boolean;
  size?: "sm";
}) {
  return (
    <Tabs selectedKey={value} onSelectionChange={(k) => onChange(String(k) as T)} className={fullWidth ? "w-full" : "w-fit"}>
      <Tabs.ListContainer>
        <Tabs.List aria-label={label} aria-labelledby={labelledBy} className={size === "sm" ? "text-[13px]" : undefined}>
          {options.map((o) => (
            <Tabs.Tab key={o.id} id={o.id} className={fullWidth ? "flex-1" : undefined}>
              {o.label}
              <Tabs.Indicator />
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs.ListContainer>
    </Tabs>
  );
}
