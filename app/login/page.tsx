import type { Metadata } from "next";
import NextLink from "next/link";
import { redirect } from "next/navigation";
import { AuthShell, ProviderButtons } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { signInProviders } from "@/lib/data/accounts";
import { getCurrentUser } from "@/lib/data/session";

export const metadata: Metadata = { title: { absolute: "Log in — Linkee" }, alternates: { canonical: "/login" } };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/dashboard/my-page");
  const providers = signInProviders();
  return (
    <AuthShell
      foot={
        <>
          New to Linkee? <NextLink href="/signup">Sign up</NextLink>
        </>
      }
    >
      <div>
        <h1 className="lk-h1">Welcome back</h1>
        <p className="lk-sub">Log in to edit your page and answer comments.</p>
      </div>
      <ProviderButtons intent="login" google={providers.google} instagram={providers.instagram} />
      <LoginForm initialEmail="" />
    </AuthShell>
  );
}
