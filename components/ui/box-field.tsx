"use client";

import { CircleExclamation } from "@gravity-ui/icons";
import { Description, FieldError, Input, Label, TextArea, TextField } from "@heroui/react";
import { useImperativeHandle, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from "react";

export interface BoxFieldProps {
  name: string;
  label: string;
  /** Defaults to `name`. */
  id?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  type?: "text" | "email" | "password" | "url" | "tel" | "search";
  /** Inside the box, before the value (e.g. "linkee.bio/"). */
  prefix?: string;
  /** At the right of the box (e.g. a show-password button). */
  suffix?: ReactNode;
  /** Shown only while focused (the label stands in for it while the field is empty). */
  placeholder?: string;
  error?: ReactNode;
  description?: ReactNode;
  /** Shows a counter (while typing or when over the limit); the limit itself is validated server-side. */
  maxLength?: number;
  multiline?: boolean;
  rows?: number;
  readOnly?: boolean;
  disabled?: boolean;
  required?: boolean;
  autoComplete?: string;
  inputMode?: "text" | "email" | "url" | "tel" | "search" | "numeric" | "decimal" | "none";
  autoFocus?: boolean;
  inputRef?: Ref<HTMLInputElement | HTMLTextAreaElement>;
  className?: string;
}

/** Field pattern 1: label INSIDE the filled box (Sign up, Log in, Add/Edit link, automation editor…). */
export function BoxField({
  name,
  label,
  id,
  value,
  defaultValue,
  onChange,
  onBlur,
  onKeyDown,
  type = "text",
  prefix,
  suffix,
  placeholder,
  error,
  description,
  maxLength,
  multiline,
  rows = 3,
  readOnly,
  disabled,
  required,
  autoComplete,
  inputMode,
  autoFocus,
  inputRef,
  className,
}: BoxFieldProps) {
  const fieldId = id ?? name;
  const inputEl = useRef<HTMLInputElement>(null);
  const textEl = useRef<HTMLTextAreaElement>(null);
  const [typed, setTyped] = useState(defaultValue ?? "");
  const length = (value ?? typed).length;
  const invalid = Boolean(error);
  // Expose whichever control is rendered.
  useImperativeHandle(inputRef, () => (textEl.current ?? inputEl.current) as HTMLInputElement | HTMLTextAreaElement);

  const boxClass = ["lk-box", prefix && "lk-box--prefix", multiline && "lk-box--multi"].filter(Boolean).join(" ");
  // An empty placeholder keeps `:placeholder-shown` working for the floating label.
  const ph = placeholder || " ";

  return (
    <TextField
      id={fieldId}
      name={name}
      value={value}
      defaultValue={value === undefined ? defaultValue : undefined}
      onChange={(v) => {
        if (value === undefined) setTyped(v);
        onChange?.(v);
      }}
      onBlur={onBlur}
      type={type}
      isInvalid={invalid}
      isReadOnly={readOnly}
      isDisabled={disabled}
      isRequired={required}
      validationBehavior="aria"
      autoComplete={autoComplete}
      inputMode={inputMode}
      autoFocus={autoFocus}
      className={["lk-field lk-boxfield", className].filter(Boolean).join(" ")}
    >
      <div
        className={boxClass}
        data-invalid={invalid || undefined}
        data-readonly={readOnly || undefined}
        onMouseDown={(e) => {
          // Tapping anywhere in the filled box (not only on the text) focuses its control.
          const target = e.target as HTMLElement;
          if (target.closest("input, textarea, button, a, .lk-box__suffix")) return;
          e.preventDefault();
          (textEl.current ?? inputEl.current)?.focus();
        }}
      >
        <Label className="lk-box__label">{label}</Label>
        <div className="lk-box__main">
          {prefix ? (
            <span className="lk-box__prefix" aria-hidden="true">
              {prefix}
            </span>
          ) : null}
          {multiline ? (
            <TextArea ref={textEl} rows={rows} placeholder={ph} className="lk-box__input" onKeyDown={onKeyDown} />
          ) : (
            <Input ref={inputEl} placeholder={ph} className="lk-box__input" onKeyDown={onKeyDown} />
          )}
        </div>
        {suffix ? <div className="lk-box__suffix">{suffix}</div> : null}
        {maxLength ? (
          <span className="lk-field__count" data-over={length > maxLength || undefined} aria-hidden={length <= maxLength}>
            {length.toLocaleString("en-US")}/{maxLength.toLocaleString("en-US")}
          </span>
        ) : null}
      </div>
      {error || description ? (
        <div className="lk-field__meta">
          {error ? (
            <FieldError className="field-error">
              <CircleExclamation className="lk-icon" aria-hidden />
              {error}
            </FieldError>
          ) : (
            <Description className="description">{description}</Description>
          )}
        </div>
      ) : null}
    </TextField>
  );
}
