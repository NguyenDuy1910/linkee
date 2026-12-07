import type { CSSProperties, ReactNode } from "react";
import { Copy, EyeSlash } from "@gravity-ui/icons";
import { ShareNodes } from "@/components/icons/share-nodes";
import { SocialIcon } from "@/components/bio/social-icon";
import { BioTabs, OfferCode } from "@/components/bio/bio-tabs";
import { formatOfferDay, getTemplate, initials, isOfferExpired, shownHighlights, shownOffers, socialPlatformLabel, themeVars, type SocialLink, type Theme } from "@/lib/bio";
import { pageFontsClass } from "@/lib/page-fonts";
import type { PageContent, PageHighlight, PageLink, PageOffer } from "@/lib/data/types";

/**
 * The creator page renderer (server-safe, no hooks), shared by the public page and every preview.
 * Top to bottom: Linkee mark (public) · Share · photo · name · highlights · bio · Links | Offers switch
 * (only when an offer is shown) · links or offers · social icons · "Get yours like <name>".
 * mode: "public" (the live page and My Page's Preview; the switch is a client component) · "preview" (inside a PageCard) ·
 * "thumb" (template thumbnail: static markup, no links or headings, safe inside a radio option).
 * My Page's editable canvas builds on the exported pieces so every mode wraps text identically.
 */
export type BioMode = "public" | "preview" | "thumb" | "edit";

export function BioShell({
  theme,
  mode,
  share,
  mark,
  backdrop,
  children,
}: {
  theme: Theme;
  mode: BioMode;
  share?: ReactNode;
  /** Top-left Linkee mark (public page only). */
  mark?: ReactNode;
  /** The profile photo, drawn blurred behind the top of the page so it doesn't start empty (Cover: the photo itself is the top). */
  backdrop?: string | null;
  children: ReactNode;
}) {
  // Cover layout: the BioFace photo becomes the full-width top (styles/bio.css), so no blurred backdrop.
  const cover = Boolean(backdrop) && getTemplate(theme.preset).layout === "cover";
  const cls = `${mode === "public" ? "lk-bio--page" : `lk-bio--phone${mode === "edit" ? " lk-bio--edit" : mode === "thumb" ? " lk-bio--thumb" : ""}`}${cover ? " lk-bio--cover" : ""}`;
  return (
    <div className={`lk-bio ${pageFontsClass} ${cls}`} style={themeVars(theme) as CSSProperties}>
      {backdrop && !cover && mode !== "thumb" ? (
        <div className="lk-bio__backdrop" aria-hidden style={{ "--bio-photo": `url(${JSON.stringify(backdrop)})` } as CSSProperties} />
      ) : null}
      <div className="lk-bio__inner">
        {mark ?? null}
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
    // eslint-disable-next-line @next/next/no-img-element -- uploads and external photos
    <span className="lk-bio__avatar">{avatarUrl ? <img src={avatarUrl} alt="" /> : initials(name)}</span>
  );
}

/** Up to 3 creator-typed highlights: big value, small label. */
export function BioHighlights({ highlights }: { highlights: PageHighlight[] }) {
  const shown = shownHighlights(highlights);
  if (!shown.length) return null;
  return (
    <ul className="lk-bio__stats" aria-label="Highlights">
      {shown.map((h, i) => (
        <li key={i} className="lk-bio__stat">
          <span className="lk-bio__stat-value">{h.value}</span>
          <span className="lk-bio__stat-label">{h.label}</span>
        </li>
      ))}
    </ul>
  );
}

/** Social icons as filled circles (theme text colour, base colour glyph). */
export function BioSocials({ socials, linked, newTab = false }: { socials: SocialLink[]; linked: boolean; newTab?: boolean }) {
  const shown = socials.filter((s) => s.url.trim());
  if (!shown.length) return null;
  return (
    <div className="lk-bio__socials">
      {shown.map((s) =>
        linked ? (
          <a key={s.platform} className="lk-bio__social" href={s.url} target={newTab ? "_blank" : undefined} aria-label={socialPlatformLabel(s.platform)} rel="noopener me">
            <SocialIcon platform={s.platform} className="lk-icon" />
          </a>
        ) : (
          <span key={s.platform} className="lk-bio__social">
            <SocialIcon platform={s.platform} className="lk-icon" />
          </span>
        ),
      )}
    </div>
  );
}

/**
 * One offer: image left, title, description, "Ends Dec 31", code chip, "Get offer". `live` (public
 * page) makes the code copyable and "Get offer" a link to `href` (in a new tab with `newTab`); otherwise
 * everything is drawn but inert (previews and the editor).
 */
export function OfferCard({ offer, live = false, href, newTab = false, now }: { offer: PageOffer; live?: boolean; href?: string; newTab?: boolean; now?: Date }) {
  const ended = isOfferExpired(offer, now);
  const code = offer.code.trim();
  return (
    <>
      {offer.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- uploads
        <img className="lk-bio__offer-img" src={offer.imageUrl} alt="" />
      ) : null}
      <span className="lk-bio__offer-body">
        <span className="lk-bio__offer-title">{offer.title.trim() || "Untitled offer"}</span>
        {offer.description.trim() ? <span className="lk-bio__offer-desc">{offer.description}</span> : null}
        {offer.expiresAt ? (
          <span className="lk-bio__offer-ends" data-ended={ended ? "true" : undefined}>
            {ended ? "Ended" : "Ends"} {formatOfferDay(offer.expiresAt, now)}
          </span>
        ) : null}
        {code || offer.url ? (
          <span className="lk-bio__offer-actions">
            {code ? (
              live ? (
                <OfferCode code={code} />
              ) : (
                <span className="lk-bio__code">
                  <span className="lk-bio__code-text">{code}</span>
                  <span className="lk-bio__code-state" aria-hidden>
                    <Copy className="lk-icon" />
                  </span>
                </span>
              )
            ) : null}
            {offer.url ? (
              live && href ? (
                <a className="lk-bio__offer-cta" href={href} target={newTab ? "_blank" : undefined} rel="noopener">
                  Get offer
                </a>
              ) : (
                <span className="lk-bio__offer-cta">Get offer</span>
              )
            ) : null}
          </span>
        ) : null}
      </span>
    </>
  );
}

/** The footer doubles as the invitation: "Get yours like <name>". */
export function BioBadge({ name, href, newTab = false }: { name: string; href?: string; newTab?: boolean }) {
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
        <a className="lk-bio__badge" href={href} target={newTab ? "_blank" : undefined}>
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

/** The switch as previews draw it: Links selected, not interactive. */
function StaticSwitch() {
  return (
    <div className="lk-bio__switch" aria-hidden>
      <span className="lk-bio__switch-opt" aria-selected="true">
        Links
      </span>
      <span className="lk-bio__switch-opt">Offers</span>
    </div>
  );
}

export function BioPage({
  page,
  mode,
  shareUrl,
  share,
  badgeHref = "/",
  linkHref = (l) => `/go/${l.id}`,
  offerHref = (o) => `/go/o/${o.id}`,
  newTab = false,
}: {
  page: PageContent;
  mode: Exclude<BioMode, "edit">;
  /** Public mode: the address the Share button shares (exposed as data-bio-share for a client handler). */
  shareUrl?: string;
  /** Replaces the drawn Share button (e.g. a client component on the public page). */
  share?: ReactNode;
  /** Where the badge and the Linkee mark go. */
  badgeHref?: string;
  linkHref?: (link: PageLink) => string;
  offerHref?: (offer: PageOffer) => string;
  /** Every link on the page opens in a new tab (My Page's Preview, which sits over the editor). */
  newTab?: boolean;
}) {
  const thumb = mode === "thumb";
  const live = mode === "public";
  const target = newTab ? "_blank" : undefined;
  const name = page.displayName.trim() || "Your name";
  const links = page.links.filter((l) => l.visible && l.title.trim()).slice(0, thumb ? 4 : undefined);
  const offers = shownOffers(page.offers);
  const shareEl =
    share ??
    (live ? (
      <button type="button" className="lk-bio__share" data-bio-share={shareUrl ?? ""} aria-label="Share this page">
        <ShareNodes className="lk-icon" />
      </button>
    ) : undefined);
  const mark = live ? (
    <a className="lk-bio__mark" href={badgeHref} target={target} aria-label="Linkee">
      L
    </a>
  ) : undefined;

  const linkList = links.length ? (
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
          <a key={l.id} className="lk-bio__link" href={live ? linkHref(l) : undefined} target={target} rel="noopener">
            {l.title}
          </a>
        ))}
      </nav>
    )
  ) : mode === "preview" ? (
    <div className="lk-bio__empty">Your links will appear here</div>
  ) : null;

  const offerList = (
    <ul className="lk-bio__offers" aria-label="Offers">
      {offers.map((o) => (
        <li key={o.id} className="lk-bio__offer">
          <OfferCard offer={o} live={live} href={live && o.url ? offerHref(o) : undefined} newTab={newTab} />
        </li>
      ))}
    </ul>
  );

  return (
    <BioShell theme={page.theme} mode={mode} share={shareEl} mark={mark} backdrop={page.avatarUrl}>
      <BioFace name={name} avatarUrl={page.avatarUrl} />
      {thumb ? <div className="lk-bio__name">{name}</div> : <h1 className="lk-bio__name">{name}</h1>}
      <BioHighlights highlights={page.highlights} />
      {page.bio.trim() ? thumb ? <div className="lk-bio__text">{page.bio}</div> : <p className="lk-bio__text">{page.bio}</p> : null}
      {offers.length ? (
        live ? (
          <BioTabs links={linkList} offers={offerList} defaultTab={links.length ? "links" : "offers"} />
        ) : (
          <>
            <StaticSwitch />
            {linkList}
          </>
        )
      ) : (
        linkList
      )}
      <BioSocials socials={page.socials} linked={live} newTab={newTab} />
      <BioBadge name={name} href={live ? badgeHref : undefined} newTab={newTab} />
    </BioShell>
  );
}
