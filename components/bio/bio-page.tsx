import type { CSSProperties, ReactNode } from "react";
import { Copy, EyeSlash } from "@gravity-ui/icons";
import { ShareNodes } from "@/components/icons/share-nodes";
import { SocialIcon } from "@/components/bio/social-icon";
import { BioTabs, OfferCode, StaticSwitch, type BioTab } from "@/components/bio/bio-tabs";
import { formatOfferDay, getTemplate, initials, isOfferExpired, shownHighlights, shownOffers, shownServices, socialPlatformLabel, themeVars, type SocialLink, type Theme } from "@/lib/bio";
import { pageFontsClass } from "@/lib/page-fonts";
import type { PageContent, PageHighlight, PageLink, PageOffer, PageService } from "@/lib/data/types";

/**
 * The creator page renderer (server-safe, no hooks), shared by the public page and every preview.
 * Top to bottom: Linkee mark (public) · Share · photo · name · highlights · bio · Links | Services | Offers
 * switch (only with two or more non-empty tabs) · links, services or offers · social icons · "Get yours like <name>".
 * mode: "public" (the live page; the switch is a client component) · "preview" (inside a PageCard) ·
 * "thumb" (template thumbnail: static markup, no links or headings, safe inside a radio option).
 * My Page's editable canvas builds on the exported pieces so every mode wraps text identically.
 */
export type BioMode = "public" | "preview" | "thumb" | "edit";

export function BioShell({
  theme,
  mode,
  share,
  mark,
  photo,
  children,
}: {
  theme: Theme;
  mode: BioMode;
  share?: ReactNode;
  /** Top-left Linkee mark (public page only). */
  mark?: ReactNode;
  /** The profile photo: the Cover layout makes it the full-width top of the page (without one, the page stays classic). */
  photo?: string | null;
  children: ReactNode;
}) {
  const cover = Boolean(photo) && getTemplate(theme.preset).layout === "cover";
  const cls = `${mode === "public" ? "lk-bio--page" : `lk-bio--phone${mode === "edit" ? " lk-bio--edit" : mode === "thumb" ? " lk-bio--thumb" : ""}`}${cover ? " lk-bio--cover" : ""}`;
  return (
    <div className={`lk-bio ${pageFontsClass} ${cls}`} style={themeVars(theme) as CSSProperties}>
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

/** Social icons: the bare glyphs in the page's text colour. */
export function BioSocials({ socials, linked }: { socials: SocialLink[]; linked: boolean }) {
  const shown = socials.filter((s) => s.url.trim());
  if (!shown.length) return null;
  return (
    <div className="lk-bio__socials">
      {shown.map((s) =>
        linked ? (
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
  );
}

/**
 * One offer: image left, title, description, "Ends Dec 31", code chip, "Get offer". `live` (public
 * page) makes the code copyable and "Get offer" a link to `href`; otherwise everything is drawn but
 * inert (previews and the editor).
 */
export function OfferCard({ offer, live = false, href, now }: { offer: PageOffer; live?: boolean; href?: string; now?: Date }) {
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
                <a className="lk-bio__offer-cta" href={href} rel="noopener">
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

/**
 * One service: image left, title, price, description, "Book". `href` (public page) makes "Book" a
 * link; otherwise it's drawn but inert (previews and the editor). No URL, no button.
 */
export function ServiceCard({ service, href }: { service: PageService; href?: string }) {
  const price = service.price.trim();
  return (
    <>
      {service.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- uploads
        <img className="lk-bio__offer-img" src={service.imageUrl} alt="" />
      ) : null}
      <span className="lk-bio__offer-body">
        <span className="lk-bio__offer-title">{service.title.trim() || "Untitled service"}</span>
        {price ? <span className="lk-bio__service-price">{price}</span> : null}
        {service.description.trim() ? <span className="lk-bio__offer-desc lk-bio__service-desc">{service.description}</span> : null}
        {service.url ? (
          <span className="lk-bio__offer-actions">
            {href ? (
              <a className="lk-bio__offer-cta" href={href} rel="noopener">
                Book
              </a>
            ) : (
              <span className="lk-bio__offer-cta">Book</span>
            )}
          </span>
        ) : null}
      </span>
    </>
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
  serviceHref = (s) => `/go/s/${s.id}`,
  offerHref = (o) => `/go/o/${o.id}`,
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
  serviceHref?: (service: PageService) => string;
  offerHref?: (offer: PageOffer) => string;
}) {
  const thumb = mode === "thumb";
  const live = mode === "public";
  const name = page.displayName.trim() || "Your name";
  const links = page.links.filter((l) => l.visible && l.title.trim()).slice(0, thumb ? 4 : undefined);
  const services = shownServices(page.services);
  const offers = shownOffers(page.offers);
  const shareEl =
    share ??
    (live ? (
      <button type="button" className="lk-bio__share" data-bio-share={shareUrl ?? ""} aria-label="Share this page">
        <ShareNodes className="lk-icon" />
      </button>
    ) : undefined);
  const mark = live ? (
    <a className="lk-bio__mark" href={badgeHref} aria-label="Linkee">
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
          <a key={l.id} className="lk-bio__link" href={live ? linkHref(l) : undefined} rel="noopener">
            {l.title}
          </a>
        ))}
      </nav>
    )
  ) : mode === "preview" ? (
    <div className="lk-bio__empty">Your links will appear here</div>
  ) : null;

  const serviceList = (
    <ul className="lk-bio__offers" aria-label="Services">
      {services.map((s) => (
        <li key={s.id} className="lk-bio__offer">
          <ServiceCard service={s} href={live && s.url ? serviceHref(s) : undefined} />
        </li>
      ))}
    </ul>
  );

  const offerList = (
    <ul className="lk-bio__offers" aria-label="Offers">
      {offers.map((o) => (
        <li key={o.id} className="lk-bio__offer">
          <OfferCard offer={o} live={live} href={live && o.url ? offerHref(o) : undefined} />
        </li>
      ))}
    </ul>
  );

  // A tab only when it has something to show; a switch only with two or more.
  const panels: { tab: BioTab; content: ReactNode }[] = [
    ...(linkList ? [{ tab: "links" as const, content: linkList }] : []),
    ...(services.length ? [{ tab: "services" as const, content: serviceList }] : []),
    ...(offers.length ? [{ tab: "offers" as const, content: offerList }] : []),
  ];

  return (
    <BioShell theme={page.theme} mode={mode} share={shareEl} mark={mark} photo={page.avatarUrl}>
      <BioFace name={name} avatarUrl={page.avatarUrl} />
      {thumb ? <div className="lk-bio__name">{name}</div> : <h1 className="lk-bio__name">{name}</h1>}
      <BioHighlights highlights={page.highlights} />
      {page.bio.trim() ? thumb ? <div className="lk-bio__text">{page.bio}</div> : <p className="lk-bio__text">{page.bio}</p> : null}
      {panels.length > 1 ? (
        live ? (
          <BioTabs panels={panels} />
        ) : (
          <>
            <StaticSwitch tabs={panels.map((p) => p.tab)} />
            {panels[0].content}
          </>
        )
      ) : (
        panels[0]?.content
      )}
      <BioSocials socials={page.socials} linked={live} />
      <BioBadge name={name} href={live ? badgeHref : undefined} />
    </BioShell>
  );
}
