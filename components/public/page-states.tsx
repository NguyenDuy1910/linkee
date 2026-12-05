import { EyeSlash, Link as LinkIcon } from "@gravity-ui/icons";
import { buttonVariants } from "@heroui/react";
import NextLink from "next/link";

/** linkee.bio/<username> nobody has yet: invite the visitor to claim it. */
export function UnclaimedPage({ username }: { username: string }) {
  return (
    <div className="lk-notfound">
      <main id="main" className="lk-empty">
        <div className="lk-empty__icon">
          <LinkIcon aria-hidden />
        </div>
        <h1 className="lk-h2">linkee.bio/{username} isn&apos;t taken yet</h1>
        <p>It could be yours. Claim it in a minute — it&apos;s free.</p>
        <NextLink href={`/signup?u=${encodeURIComponent(username)}`} className={buttonVariants({ variant: "primary", className: "lk-notfound__cta" })}>
          Claim linkee.bio/{username}
        </NextLink>
      </main>
    </div>
  );
}

/** Taken, reserved, malformed or hidden: nothing to show. */
export function UnavailablePage({ hidden = false }: { hidden?: boolean }) {
  return (
    <div className="lk-notfound">
      <main id="main" className="lk-empty">
        <div className="lk-empty__icon">{hidden ? <EyeSlash aria-hidden /> : <LinkIcon aria-hidden />}</div>
        <h1 className="lk-h2">This page isn&apos;t available</h1>
        <p>Check the link and try again.</p>
        <NextLink href="/" className={buttonVariants({ variant: "tertiary" })}>
          Go to Linkee
        </NextLink>
      </main>
    </div>
  );
}
