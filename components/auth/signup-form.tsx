"use client";

import { Button, Spinner } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { signUp } from "@/app/actions/auth";
import { PasswordField } from "@/components/auth/password-field";
import { useUsernameCheck } from "@/components/auth/use-username-check";
import { BoxField, notify } from "@/components/ui";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Field = "username" | "name" | "email" | "password";

/** Sign up with email: username (live availability), name, email, password. */
export function SignupForm({ initialUsername, refName }: { initialUsername: string; refName: string | null }) {
  const router = useRouter();
  const [values, setValues] = useState({ username: initialUsername, name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [pending, startTransition] = useTransition();
  const refs = useRef<Partial<Record<Field, HTMLInputElement | HTMLTextAreaElement | null>>>({});
  const formRef = useRef<HTMLFormElement>(null);

  const set = (field: Field, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    if (field === "password" && value.length >= 8) setErrors((e) => ({ ...e, password: undefined }));
  };
  const username = useUsernameCheck(values.username, (suggestion) => {
    set("username", suggestion);
    setErrors((e) => ({ ...e, username: undefined }));
    refs.current.username?.focus();
  });

  useEffect(() => {
    // Google first: one tap is the fastest way in.
    formRef.current?.closest(".lk-auth__card")?.querySelector<HTMLElement>('[data-provider="google"]')?.focus();
  }, []);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next: Partial<Record<Field, string>> = {};
    if (!values.username.trim()) next.username = "Choose a username";
    else if (username.check && !username.check.available) next.username = username.check.message ?? "Choose a username";
    if (!values.name.trim()) next.name = "Add your name";
    if (!EMAIL_PATTERN.test(values.email.trim())) next.email = values.email ? "That email doesn't look right" : "Add your email";
    if (values.password.length < 8) next.password = "Use at least 8 characters";
    setErrors(next);
    const first = (Object.keys(next) as Field[])[0];
    if (first) return refs.current[first]?.focus();

    startTransition(async () => {
      const r = await signUp({ ...values, ref: refName });
      if (r.ok) return;
      setErrors((r.fieldErrors ?? {}) as Partial<Record<Field, string>>);
      if (r.error === "EMAIL_EXISTS") {
        refs.current.email?.focus();
        notify({ title: "You already have an account", description: "Log in instead — your page is waiting.", action: { label: "Log in", onPress: () => router.push("/login") } });
        return;
      }
      const firstServer = Object.keys(r.fieldErrors ?? {})[0] as Field | undefined;
      if (firstServer) refs.current[firstServer]?.focus();
      else notify({ title: r.error, tone: "danger" });
    });
  };

  // A submit error shows until the user types again; then the live check takes over.
  const usernameError = errors.username ?? (values.username ? username.error : null);

  return (
    <form ref={formRef} className="lk-auth__form" noValidate onSubmit={onSubmit}>
      <div className="lk-auth__fields">
        <BoxField
          name="username"
          label="Username"
          prefix="linkee.bio/"
          placeholder="yourname"
          autoComplete="username"
          value={values.username}
          onChange={(v) => {
            set("username", v.toLowerCase().replace(/\s/g, ""));
            setErrors((e) => ({ ...e, username: undefined }));
          }}
          error={usernameError}
          description={values.username ? username.ok : null}
          inputRef={(el) => {
            refs.current.username = el;
          }}
        />
        <BoxField
          name="name"
          label="Name"
          autoComplete="name"
          value={values.name}
          onChange={(v) => set("name", v)}
          error={errors.name}
          inputRef={(el) => {
            refs.current.name = el;
          }}
        />
        <BoxField
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          value={values.email}
          onChange={(v) => set("email", v)}
          error={errors.email}
          inputRef={(el) => {
            refs.current.email = el;
          }}
        />
        <PasswordField
          autoComplete="new-password"
          value={values.password}
          onChange={(v) => set("password", v)}
          error={errors.password}
          description="At least 8 characters."
          inputRef={(el) => {
            refs.current.password = el;
          }}
        />
      </div>
      <Button type="submit" variant="primary" size="lg" fullWidth isPending={pending}>
        {pending ? (
          <>
            <Spinner size="sm" color="current" />
            Signing up…
          </>
        ) : (
          "Sign up"
        )}
      </Button>
    </form>
  );
}
