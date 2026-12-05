"use client";

import { CircleExclamation } from "@gravity-ui/icons";
import { Input, TextArea } from "@heroui/react";
import { useState, type ReactNode, type Ref } from "react";

/** Field pattern 2: record rows — label left, value/control right, one line each, hairline separators. */
export function RowList({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={["lk-rowlist", className].filter(Boolean).join(" ")}>{children}</div>;
}

export interface RowProps {
  label: string;
  /** Id of the control in `children`; makes the label a <label for>. */
  htmlFor?: string;
  error?: ReactNode;
  children: ReactNode;
}

export function Row({ label, htmlFor, error, children }: RowProps) {
  const errorId = htmlFor ? `${htmlFor}-err` : undefined;
  return (
    <div className="lk-rowlist__row" data-invalid={error ? "true" : undefined}>
      {htmlFor ? (
        <label className="lk-rowlist__label" htmlFor={htmlFor}>
          {label}
        </label>
      ) : (
        <span className="lk-rowlist__label">{label}</span>
      )}
      <div className="lk-rowlist__value">
        {children}
        {error ? (
          <div className="lk-field__meta">
            <span className="field-error" data-visible="true" role="alert" id={errorId}>
              <CircleExclamation className="lk-icon" aria-hidden />
              {error}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export interface RowInputProps {
  /** Pair with `<Row htmlFor={id}>`. */
  id: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  type?: "text" | "email" | "url" | "tel";
  /** Muted text before the value (e.g. "linkee.bio/"). */
  prefix?: string;
  placeholder?: string;
  /** Counter while typing / when over. */
  maxLength?: number;
  multiline?: boolean;
  invalid?: boolean;
  autoComplete?: string;
  autoFocus?: boolean;
  inputRef?: Ref<HTMLInputElement | HTMLTextAreaElement>;
}

/** Borderless control for a Row (Instagram "Edit profile" style). */
export function RowInput({
  id,
  name,
  value,
  defaultValue,
  onChange,
  onBlur,
  type = "text",
  prefix,
  placeholder,
  maxLength,
  multiline,
  invalid,
  autoComplete,
  autoFocus,
  inputRef,
}: RowInputProps) {
  const [typed, setTyped] = useState(defaultValue ?? "");
  const length = (value ?? typed).length;
  const common = {
    id,
    name: name ?? id,
    value,
    defaultValue: value === undefined ? defaultValue : undefined,
    placeholder,
    autoComplete,
    autoFocus,
    onBlur,
    className: "lk-rowinput",
    "aria-invalid": invalid || undefined,
    "aria-describedby": invalid ? `${id}-err` : undefined,
  };
  const handle = (v: string) => {
    if (value === undefined) setTyped(v);
    onChange?.(v);
  };
  return (
    <span className="lk-rowinput-wrap">
      {prefix ? (
        <span className="lk-rowinput__prefix" aria-hidden="true">
          {prefix}
        </span>
      ) : null}
      {multiline ? (
        <TextArea {...common} rows={1} ref={inputRef as Ref<HTMLTextAreaElement>} onChange={(e) => handle(e.target.value)} />
      ) : (
        <Input {...common} type={type} ref={inputRef as Ref<HTMLInputElement>} onChange={(e) => handle(e.target.value)} />
      )}
      {maxLength ? (
        <span className="lk-field__count" data-over={length > maxLength || undefined} aria-hidden={length <= maxLength}>
          {length.toLocaleString("en-US")}/{maxLength.toLocaleString("en-US")}
        </span>
      ) : null}
    </span>
  );
}
