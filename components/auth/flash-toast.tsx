"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { notify } from "@/components/ui";

const FLASH_COOKIE = "linkee_flash";

function takeFlash(): { title: string; description?: string; tone?: "default" | "success" | "danger"; timeout?: number } | null {
  const raw = document.cookie.split("; ").find((c) => c.startsWith(`${FLASH_COOKIE}=`));
  if (!raw) return null;
  document.cookie = `${FLASH_COOKIE}=; path=/; max-age=0; samesite=lax`;
  try {
    const b64 = raw.slice(FLASH_COOKIE.length + 1).replace(/-/g, "+").replace(/_/g, "/");
    const value = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
    return value && typeof value.title === "string" ? value : null;
  } catch {
    return null;
  }
}

/** Shows the toast a Server Function left in the `linkee_flash` cookie (see lib/flash.ts), once. */
export function FlashToast() {
  const pathname = usePathname();
  const search = useSearchParams();
  useEffect(() => {
    const flash = takeFlash();
    if (flash) notify(flash);
  }, [pathname, search]);
  return null;
}
