import type { CSSProperties, ReactNode } from "react";
import { EyeSlash } from "@gravity-ui/icons";
import { ShareNodes } from "@/components/icons/share-nodes";
import { SocialIcon } from "@/components/bio/social-icon";
import { initials, socialPlatformLabel, themeVars, type Theme } from "@/lib/bio";
import type { PageContent, PageLink } from "@/lib/data/types";

/**
 * The creator page renderer (server-safe, no hooks), shared by the public page and every preview.
 * mode: "public" (the live page) · "preview" (inside a PageCard) · "thumb" (template thumbnail: static
 * markup, no links or headings, safe inside a radio option). My Page's editable canvas builds on the
 * exported pieces (BioShell, BioFace, BioBadge) so every mode wraps text identically.
 */
export type BioMode = "public" | "preview" | "thumb" | "edit";

export function BioShell({
  theme,
  mode,
  share,
  backdrop,
  children,
}: {
  theme: Theme;
  mode: BioMode;
  share?: ReactNode;
  /** The profile photo, drawn blurred behind the top of the page so it doesn't start empty. */
  backdrop?: string | null;
  children: ReactNode;
}) {
  const cls = mode === "public" ? "lk-bio--page" : `lk-bio--phone${mode === "edit" ? " lk-bio--edit" : mode === "thumb" ? " lk-bio--thumb" : ""}`;
  return (
    <div className={`lk-bio ${cls}`} style={themeVars(theme) as CSSProperties}>
      {backdrop && mode !== "thumb" ? (
        <div className="lk-bio__backdrop" aria-hidden style={{ "--bio-photo": `url(${JSON.stringify(backdrop)})` } as CSSProperties} />
      ) : null}
      <div className="lk-bio__inner">
        {/* In the editor a drawn Share icon would look tappable and do nothing; Copy sits above the card. */}
        {mode === "edit"
          ? null
          : (share ?? (
              <span className="lk-bio__share" aria-hidden>
                <ShareNodes className="lk-icon" />
              </span>
            ))}
        {children}
      </div>
    </div>
  );
}

export function BioFace({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- data: URLs
    <span className="lk-bio__avatar">{avatarUrl ? <img src={avatarUrl} alt="" /> : initials(name)}</span>
  );
}

/** The footer doubles as the invitation: "Get yours like <name>". */
export function BioBadge({ name, href }: { name: string; href?: string }) {
  const inner = (
    <>
      <span className="lk-bio__badge-mark">L</span>
      <span>
        Get yours like <b>{name}</b>
      </span>
    </>
  );
  return (
    <div className="lk-bio__foot">
      {href ? (
        <a className="lk-bio__badge" href={href}>
          {inner}
        </a>
      ) : (
        <span className="lk-bio__badge">{inner}</span>
      )}
    </div>
  );
}

export function HiddenMark() {
  return (
    <span className="lk-bio__hidden">
      <EyeSlash className="lk-icon" />
      <span>Hidden</span>
    </span>
  );
}

export function BioPage({
  page,
  mode,
  shareUrl,
  share,
  badgeHref = "/",
  linkHref = (l) => `/go/${l.id}`,
}: {
  page: PageContent;
  mode: Exclude<BioMode, "edit">;
  /** Public mode: the address the Share button shares (exposed as data-bio-share for a client handler). */
  shareUrl?: string;
  /** Replaces the drawn Share button (e.g. a client component on the public page). */
  share?: ReactNode;
  badgeHref?: string;
  linkHref?: (link: PageLink) => string;
}) {
  const thumb = mode === "thumb";
  const name = page.displayName.trim() || "Your name";
  const links = page.links.filter((l) => l.visible && l.title.trim()).slice(0, thumb ? 4 : undefined);
  const socials = page.socials.filter((s) => s.url.trim());
  const shareEl =
    share ??
    (mode === "public" ? (
      <button type="button" className="lk-bio__share" data-bio-share={shareUrl ?? ""} aria-label="Share this page">
        <ShareNodes className="lk-icon" />
      </button>
    ) : undefined);

  return (
    <BioShell theme={page.theme} mode={mode} share={shareEl} backdrop={page.avatarUrl}>
      <BioFace name={name} avatarUrl={page.avatarUrl} />
      {thumb ? (
        <>
          <div className="lk-bio__name">{name}</div>
          {page.bio.trim() ? <div className="lk-bio__text">{page.bio}</div> : null}
        </>
      ) : (
        <>
          <h1 className="lk-bio__name">{name}</h1>
          {page.bio.trim() ? <p className="lk-bio__text">{page.bio}</p> : null}
        </>
      )}
      {links.length ? (
        thumb ? (
          <div className="lk-bio__links">
            {links.map((l) => (
              <span key={l.id} className="lk-bio__link">
                {l.title}
              </span>
            ))}
          </div>
        ) : (
          <nav className="lk-bio__links" aria-label="Links">
            {links.map((l) => (
              <a key={l.id} className="lk-bio__link" href={mode === "public" ? linkHref(l) : undefined} rel="noopener">
                {l.title}
              </a>
            ))}
          </nav>
        )
      ) : mode === "preview" ? (
        <div className="lk-bio__empty">Your links will appear here</div>
      ) : null}
      {socials.length ? (
        <div className="lk-bio__socials">
          {socials.map((s) =>
            mode === "public" ? (
              <a key={s.platform} className="lk-bio__social" href={s.url} aria-label={socialPlatformLabel(s.platform)} rel="noopener me">
                <SocialIcon platform={s.platform} className="lk-icon" />
              </a>
            ) : (
              <span key={s.platform} className="lk-bio__social">
                <SocialIcon platform={s.platform} className="lk-icon" />
              </span>
            ),
          )}
        </div>
      ) : null}
      <BioBadge name={name} href={mode === "public" ? badgeHref : undefined} />
    </BioShell>
  );
}
