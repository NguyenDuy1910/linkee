import { buttonVariants } from "@heroui/react";
import type { ReactNode } from "react";
import { GoogleG } from "@/components/auth/google-g";
import { LogoInstagram } from "@/components/icons/brand-icons";
import { Logo } from "@/components/ui";

/** Sign up and Log in share one layout: Google and Instagram first (one tap each), then email. */
export function AuthShell({ children, foot }: { children: ReactNode; foot: ReactNode }) {
  return (
    <div className="lk-auth">
      <div className="lk-auth__top">
        <Logo href="/" />
      </div>
      <main id="main" className="lk-auth__body">
        <div className="lk-auth__card">{children}</div>
      </main>
      <div className="lk-auth__foot">{foot}</div>
    </div>
  );
}

/**
 * Continue with Google / Instagram → the provider's own screen (route handlers, so plain links).
 * A provider without server credentials is hidden; with neither, only email remains.
 */
export function ProviderButtons({
  intent,
  refName,
  google,
  instagram,
}: {
  intent: "signup" | "login";
  refName?: string | null;
  /** Whether each provider is configured on this server. */
  google: boolean;
  instagram: boolean;
}) {
  if (!google && !instagram) return null;
  const query = new URLSearchParams({ intent, ...(refName ? { ref: refName } : {}) }).toString();
  const cls = buttonVariants({ variant: "outline", size: "lg", fullWidth: true, className: "lk-auth__provider" });
  return (
    <>
      <div className="lk-auth__providers">
        {google ? (
          <a href={`/api/auth/google?${query}`} className={cls} data-provider="google">
            <GoogleG size={18} />
            <span>Continue with Google</span>
          </a>
        ) : null}
        {instagram ? (
          <a href={`/api/social/instagram/connect?${query}`} className={cls} data-provider="instagram">
            <span className="lk-auth__ig lk-net-ig" aria-hidden="true">
              <LogoInstagram />
            </span>
            <span>Continue with Instagram</span>
          </a>
        ) : null}
      </div>
      <div className="lk-auth__or" role="separator">
        <span>or</span>
      </div>
    </>
  );
}
