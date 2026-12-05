"use client";

import { Eye, EyeSlash } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useState, type ReactNode, type Ref } from "react";
import { BoxField } from "@/components/ui";

/** Password box with a Show / Hide password toggle. */
export function PasswordField({
  autoComplete,
  value,
  onChange,
  error,
  description,
  inputRef,
}: {
  autoComplete: "new-password" | "current-password";
  value: string;
  onChange: (value: string) => void;
  error?: ReactNode;
  description?: ReactNode;
  inputRef?: Ref<HTMLInputElement | HTMLTextAreaElement>;
}) {
  const [shown, setShown] = useState(false);
  return (
    <BoxField
      name="password"
      label="Password"
      type={shown ? "text" : "password"}
      value={value}
      onChange={onChange}
      autoComplete={autoComplete}
      error={error}
      description={description}
      inputRef={inputRef}
      suffix={
        <Button variant="ghost" size="sm" isIconOnly aria-label={shown ? "Hide password" : "Show password"} onPress={() => setShown((s) => !s)}>
          {shown ? <EyeSlash /> : <Eye />}
        </Button>
      }
    />
  );
}
