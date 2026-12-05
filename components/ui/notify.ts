"use client";

import { toast } from "@heroui/react";

export type NotifyTone = "default" | "success" | "warning" | "danger";

export interface NotifyOptions {
  title: string;
  description?: string;
  tone?: NotifyTone;
  /** One action button (e.g. Undo, Open). The toast closes after it runs. */
  action?: { label: string; onPress: () => void };
  /** Milliseconds; 0 keeps the toast open. Default 4200 (6200 with an action, as in the preview). */
  timeout?: number;
  /** Spinner instead of the icon (e.g. "Finishing Instagram connection…" with `timeout: 0`). */
  isLoading?: boolean;
}

/** Shows a HeroUI toast. Returns its id, for `dismissNotify(id)`. */
export function notify({ title, description, tone = "default", action, timeout, isLoading }: NotifyOptions): string {
  const id: string = toast(title, {
    description,
    variant: tone,
    isLoading,
    timeout: timeout ?? (action ? 6200 : 4200),
    actionProps: action
      ? {
          children: action.label,
          variant: "secondary",
          size: "sm",
          onPress: () => {
            action.onPress();
            toast.close(id);
          },
        }
      : undefined,
  });
  return id;
}

export function dismissNotify(id: string): void {
  toast.close(id);
}
