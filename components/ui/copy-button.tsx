"use client";

import { Copy } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { notify } from "@/components/ui/notify";

export interface CopyButtonProps {
  text: string;
  label?: string;
  /** Toast title after copying; the copied text is its description. */
  toastTitle?: string;
  variant?: "primary" | "secondary" | "tertiary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  /** Icon only; `label` becomes the aria-label. */
  iconOnly?: boolean;
  className?: string;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Copies `text` and confirms with a toast (as `L.copy` in the preview). */
export function CopyButton({ text, label = "Copy", toastTitle = "Link copied", variant = "tertiary", size = "md", iconOnly, className }: CopyButtonProps) {
  return (
    <Button
      variant={variant}
      size={size}
      isIconOnly={iconOnly}
      aria-label={iconOnly ? label : undefined}
      className={className}
      onPress={async () => {
        await copyText(text);
        // The preview confirms even where the clipboard is blocked; the text is in the toast to copy by hand.
        notify({ title: toastTitle, description: text, tone: "success", timeout: 2600 });
      }}
    >
      <Copy aria-hidden />
      {iconOnly ? null : label}
    </Button>
  );
}
