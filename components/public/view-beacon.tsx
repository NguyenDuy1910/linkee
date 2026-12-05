"use client";

import { useEffect, useRef } from "react";

/**
 * Counts one page view per page load: a beacon to `POST /<username>/view` once the page is shown in a
 * real browser. Counting here instead of while rendering keeps prefetches, link-preview bots and
 * repeated server renders out of Analytics.
 */
export function ViewBeacon({ username }: { username: string }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    const url = `/${encodeURIComponent(username)}/view`;
    if (!navigator.sendBeacon?.(url)) void fetch(url, { method: "POST", keepalive: true }).catch(() => {});
  }, [username]);
  return null;
}
