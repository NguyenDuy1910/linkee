"use client";

import { Check } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { giveAccessAction } from "@/app/actions/admin";
import { BoxField } from "@/components/ui";

/**
 * One Admin › Users row: the account's cells (`children`, server-rendered), then Edit page and — while
 * nobody can log in to the account — Give access, opened inline under the row. Once given, the row
 * shows "✓ Access given · value" with Change; after the client logs in it shows neither.
 */
export function UserRow({
  userId,
  hasPage,
  hasLogin,
  accessGiven,
  children,
}: {
  userId: string;
  hasPage: boolean;
  hasLogin: boolean;
  accessGiven: string | null;
  children: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const rootRef = useRef<HTMLLIElement>(null);
  const returnFocus = useRef(false);
  const formId = `access-${userId}`;

  // Closing the field puts focus back on what opened it (Give access, or Change once saved).
  useEffect(() => {
    if (editing || !returnFocus.current) return;
    returnFocus.current = false;
    rootRef.current?.querySelector<HTMLElement>("[data-access-trigger]")?.focus();
  }, [editing, accessGiven]);

  const open = () => {
    setValue(accessGiven ?? "");
    setError(null);
    setEditing(true);
  };
  const close = () => {
    returnFocus.current = true;
    setEditing(false);
  };
  const save = () =>
    startTransition(async () => {
      const r = await giveAccessAction(userId, value);
      if (!r.ok) {
        setError(r.fieldErrors?.access ?? r.error);
        return;
      }
      close();
    });

  return (
    <li ref={rootRef}>
      <div className="lk-admin-urow">
        {children}
        <span className="lk-admin-urow__actions">
          {hasPage ? (
            <Link href={`/admin/users/${userId}/page`} className="button button--secondary button--sm">
              Edit page
            </Link>
          ) : null}
          {!hasLogin && !accessGiven ? (
            <Button
              size="sm"
              variant="secondary"
              aria-expanded={editing}
              aria-controls={editing ? formId : undefined}
              onPress={editing ? close : open}
              data-access-trigger
            >
              Give access
            </Button>
          ) : null}
        </span>
      </div>
      {!hasLogin && (editing || accessGiven) ? (
        <div className="lk-admin-access">
          {editing ? (
            <form
              id={formId}
              className="lk-admin-access__form"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape" && !pending) close();
              }}
            >
              <BoxField
                name={`${formId}-value`}
                label="Email or @instagram"
                value={value}
                onChange={(v) => {
                  setValue(v);
                  setError(null);
                }}
                inputMode="email"
                autoComplete="off"
                autoFocus
                error={error}
              />
              <Button type="submit" variant="primary" isPending={pending}>
                Save
              </Button>
            </form>
          ) : (
            <p className="lk-admin-access__given">
              <Check className="lk-icon" aria-hidden />
              <span className="lk-ellipsis">Access given · {accessGiven}</span>
              <Button size="sm" variant="ghost" onPress={open} data-access-trigger>
                Change
              </Button>
            </p>
          )}
        </div>
      ) : null}
    </li>
  );
}
