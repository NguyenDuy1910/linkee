import Link from "next/link";

/** The Linkee mark + wordmark. Server-safe. */
export function Logo({ href, label = "Linkee", ariaLabel }: { href: string; label?: string; ariaLabel?: string }) {
  return (
    <Link className="lk-logo" href={href} aria-label={ariaLabel}>
      <span className="lk-logo__mark" aria-hidden="true">
        L
      </span>
      <span>{label}</span>
    </Link>
  );
}
