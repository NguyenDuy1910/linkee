"use client";

import { Button, Spinner } from "@heroui/react";

export interface SheetFooterProps {
  /** Cancel closes the sheet. Omit for a single full-width Save. */
  onCancel?: () => void;
  saveLabel?: string;
  isPending?: boolean;
  isDisabled?: boolean;
  /** Save as a click handler; without it Save is a submit button (for `form`, or the enclosing <form>). */
  onSave?: () => void;
  /** Id of the <form> Save submits when the footer sits outside it. */
  form?: string;
}

/** Footer for sheets/dialogs that edit something: Cancel · Save, equal width. */
export function SheetFooter({ onCancel, saveLabel = "Save", isPending, isDisabled, onSave, form }: SheetFooterProps) {
  return (
    <footer className={`modal__footer lk-sheetfoot${onCancel ? "" : " lk-sheetfoot--single"}`}>
      {onCancel ? (
        <Button variant="tertiary" onPress={onCancel}>
          Cancel
        </Button>
      ) : null}
      <Button
        variant="primary"
        type={onSave ? "button" : "submit"}
        form={form}
        onPress={onSave}
        isPending={isPending}
        isDisabled={isDisabled}
      >
        {({ isPending: pending }) => (
          <>
            {pending ? <Spinner color="current" size="sm" /> : null}
            {saveLabel}
          </>
        )}
      </Button>
    </footer>
  );
}
