"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import type { AnalyticsRange } from "@/lib/data/types";
import { Segmented } from "@/components/automations/segmented";

const OPTIONS = ([7, 30, 90] as const).map((n) => ({ id: String(n), label: `${n} days` }));

export function RangePicker({ range }: { range: AnalyticsRange }) {
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();
  return (
    <Segmented
      label="Range: last"
      size="sm"
      options={OPTIONS}
      value={String(range)}
      onChange={(next) => startTransition(() => router.replace(`${pathname}?range=${next}`, { scroll: false }))}
    />
  );
}
