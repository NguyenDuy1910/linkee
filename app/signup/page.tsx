import { PersonPlus } from "@gravity-ui/icons";
import type { Metadata } from "next";
import NextLink from "next/link";
import { redirect } from "next/navigation";
import { AuthShell, ProviderButtons } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";
import { DEMOS } from "@/components/marketing/demos";
import { getReferrerName, signInProviders } from "@/lib/data/accounts";
import { getCurrentUser } from "@/lib/data/session";

export const metadata: Metadata = {
  title: { absolute: "Sign up — Linkee" },
  description: "Claim your Linkee username and publish your link-in-bio page in about a minute.",
  alternates: { canonical: "/signup" },
};

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  if (await getCurrentUser()) redirect("/dashboard/my-page");
  const q = await searchParams;
  const ref = typeof q.ref === "string" && q.ref.trim() ? q.ref.trim().toLowerCase() : null;
  const u = typeof q.u === "string" ? q.u.trim().toLowerCase() : "";
  // Landing examples credit their creator too ("Get yours like …").
  const invitedBy = ref ? ((await getReferrerName(ref)) ?? DEMOS.find((d) => d.slug === ref)?.page.displayName ?? null) : null;
  const providers = signInProviders();

  return (
    <AuthShell
      foot={
        <>
          Already have an account? <NextLink href="/login">Log in</NextLink>
        </>
      }
    >
      <div>
        <h1 className="lk-h1">Create your page</h1>
        <p className="lk-sub">Free forever. Takes about a minute.</p>
        {invitedBy ? (
          <p className="lk-auth__invite">
            <PersonPlus aria-hidden />
            <span>
              Invited by <b>{invitedBy}</b>
            </span>
          </p>
        ) : null}
      </div>
      <ProviderButtons intent="signup" refName={ref} google={providers.google} instagram={providers.instagram} />
      <SignupForm initialUsername={u} refName={ref} />
      <p className="lk-xs lk-muted lk-auth__legal">
        By continuing you agree to the <NextLink href="/terms">Terms</NextLink> and <NextLink href="/privacy">Privacy</NextLink>.
      </p>
    </AuthShell>
  );
}
