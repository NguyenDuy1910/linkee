"use client";

import { AlertDialog, Button, Spinner } from "@heroui/react";
import { useState, type ReactNode } from "react";

export type DialogTone = "accent" | "danger" | "warning" | "success";

export interface ConfirmDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  title: string;
  description?: ReactNode;
  /** Extra content under the description. */
  children?: ReactNode;
  /** A @gravity-ui/icons element shown in a tinted square above the title. */
  icon?: ReactNode;
  /** Colors the icon; "danger" also makes the confirm button a danger button. */
  tone?: DialogTone;
  confirmLabel: string;
  /** Label while the confirm action runs (e.g. "Publishing…"). */
  pendingLabel?: string;
  cancelLabel?: string;
  isPending?: boolean;
  /** May return a promise: the button shows its pending state until it settles, then the dialog
   *  closes — unless the promise resolves to `false` (keep open, e.g. on an error). */
  onConfirm: () => void | boolean | Promise<unknown>;
  /** Runs when Cancel is pressed (besides closing). */
  onCancel?: () => void;
}

/** Confirmations (HeroUI AlertDialog): Cancel · confirm, closes on Esc, backdrop or ×. */
export function ConfirmDialog({
  isOpen,
  onOpenChange,
  title,
  description,
  children,
  icon,
  tone = "accent",
  confirmLabel,
  pendingLabel,
  cancelLabel = "Cancel",
  isPending,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [running, setRunning] = useState(false);
  const pending = Boolean(isPending) || running;

  async function confirm() {
    const result = onConfirm();
    if (result instanceof Promise) {
      setRunning(true);
      try {
        const value = await result;
        if (value !== false) onOpenChange(false);
      } finally {
        setRunning(false);
      }
    } else if (result !== false) {
      onOpenChange(false);
    }
  }

  return (
    <AlertDialog.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!pending) onOpenChange(open);
      }}
      variant="blur"
      isDismissable={!pending}
      isKeyboardDismissDisabled={pending}
    >
      <AlertDialog.Container size="sm" placement="center">
        <AlertDialog.Dialog>
          <AlertDialog.CloseTrigger aria-label="Close" />
          <AlertDialog.Header>
            {icon ? <div className={`lk-modal-icon lk-modal-icon--${tone}`}>{icon}</div> : null}
            <AlertDialog.Heading>{title}</AlertDialog.Heading>
            {description ? <div className="lk-modal-desc">{description}</div> : null}
          </AlertDialog.Header>
          {children ? <AlertDialog.Body>{children}</AlertDialog.Body> : null}
          <AlertDialog.Footer>
            <Button
              variant="tertiary"
              isDisabled={pending}
              onPress={() => {
                onCancel?.();
                onOpenChange(false);
              }}
            >
              {cancelLabel}
            </Button>
            <Button variant={tone === "danger" ? "danger" : "primary"} isPending={pending} onPress={() => void confirm()}>
              {({ isPending: busy }) => (
                <>
                  {busy ? <Spinner color="current" size="sm" /> : null}
                  {busy && pendingLabel ? pendingLabel : confirmLabel}
                </>
              )}
            </Button>
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  );
}
