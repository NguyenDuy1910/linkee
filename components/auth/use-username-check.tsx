"use client";

import { CircleCheck } from "@gravity-ui/icons";
import { useEffect, useState, type ReactNode } from "react";
import { checkUsernameAction } from "@/app/actions/account";
import type { UsernameCheck } from "@/lib/data/accounts";

/**
 * Live username availability (Sign up, onboarding): asks the server as the user types and returns
 * what the field shows: an error with a "Try <suggestion>" button, or a green "… is available".
 */
export function useUsernameCheck(value: string, onSuggest: (username: string) => void): { error: ReactNode; ok: ReactNode; check: UsernameCheck | null } {
  const [check, setCheck] = useState<UsernameCheck | null>(null);
  const [checked, setChecked] = useState("");

  useEffect(() => {
    const username = value.trim();
    if (!username) return;
    let live = true;
    const timer = setTimeout(async () => {
      const r = await checkUsernameAction(username, { setup: true });
      if (live) {
        setCheck(r);
        setChecked(username);
      }
    }, 200);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [value]);

  // A stale answer (for what was typed before) isn't shown.
  const current = value.trim() && checked === value.trim() ? check : null;
  if (!current?.message) return { error: null, ok: null, check: current };
  if (current.available)
    return {
      error: null,
      ok: (
        <span className="lk-ok">
          <CircleCheck aria-hidden />
          {current.message}
        </span>
      ),
      check: current,
    };
  return {
    error: current.suggestion ? (
      <span className="lk-avail">
        {current.message} ·{" "}
        <button type="button" className="lk-textlink" onClick={() => onSuggest(current.suggestion!)}>
          Try {current.suggestion}
        </button>
      </span>
    ) : (
      current.message
    ),
    ok: null,
    check: current,
  };
}
