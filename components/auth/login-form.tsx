"use client";

import { Alert, Button, Spinner } from "@heroui/react";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { logIn } from "@/app/actions/auth";
import { PasswordField } from "@/components/auth/password-field";
import { BoxField } from "@/components/ui";

/** Log in with email + password. */
export function LoginForm({ initialEmail }: { initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const emailRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    (initialEmail ? passwordRef : emailRef).current?.focus();
  }, [initialEmail]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!email.trim() || !password) {
      setErrors({ email: email.trim() ? undefined : "Add your email", password: password ? undefined : "Add your password" });
      return (email.trim() ? passwordRef : emailRef).current?.focus();
    }
    setErrors({});
    startTransition(async () => {
      const r = await logIn(email, password);
      if (r.ok) return;
      if (r.fieldErrors) return setErrors(r.fieldErrors);
      setFormError(r.error);
      passwordRef.current?.select();
    });
  };

  return (
    <form className="lk-auth__form" noValidate onSubmit={onSubmit}>
      {formError ? (
        <Alert status="danger" role="alert">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{formError}</Alert.Title>
            <Alert.Description>Check for typos and try again.</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}
      <div className="lk-auth__fields">
        <BoxField name="email" label="Email" type="email" autoComplete="email" value={email} onChange={setEmail} error={errors.email} inputRef={emailRef} />
        <PasswordField autoComplete="current-password" value={password} onChange={setPassword} error={errors.password} inputRef={passwordRef} />
      </div>
      <Button type="submit" variant="primary" size="lg" fullWidth isPending={pending}>
        {pending ? (
          <>
            <Spinner size="sm" color="current" />
            Logging in…
          </>
        ) : (
          "Log in"
        )}
      </Button>
    </form>
  );
}
