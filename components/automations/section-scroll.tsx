"use client";

import { useEffect } from "react";

/** `?section=comment-to-dm|auto-reply|reply-style` scrolls that section into view. */
export function SectionScroll({ section }: { section: string | null }) {
  useEffect(() => {
    if (!section) return;
    const t = setTimeout(() => document.getElementById(section)?.scrollIntoView({ block: "start" }), 30);
    return () => clearTimeout(t);
  }, [section]);
  return null;
}
