import "server-only";
import { cookies } from "next/headers";

/**
 * One-shot toast shown after a server redirect (log in, OAuth return, log out…). Set from Server
 * Functions / Route Handlers only; `<FlashToast />` (components/auth/flash-toast.tsx) shows it on
 * the next page and clears the cookie. Not httpOnly on purpose: the client reads it.
 */
export const FLASH_COOKIE = "linkee_flash";

export interface Flash {
  title: string;
  description?: string;
  tone?: "default" | "success" | "danger";
  /** Milliseconds; 0 keeps it until dismissed. */
  timeout?: number;
}

export async function setFlash(flash: Flash): Promise<void> {
  const store = await cookies();
  // base64url: cookie-safe whatever the text holds (quotes, commas, semicolons, "—").
  store.set(FLASH_COOKIE, Buffer.from(JSON.stringify(flash)).toString("base64url"), { path: "/", sameSite: "lax", maxAge: 60 });
}
