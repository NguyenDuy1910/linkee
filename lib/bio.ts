import { z } from "zod";

/**
 * Link-in-bio domain rules shared by the client editor and the server
 * (no `server-only`): slugs, URL normalization, themes, and the editor payload.
 */

// ───────────────────────────── Slugs ─────────────────────────────

const RESERVED = [
  "dashboard",
  "login",
  "signup",
  "api",
  "media",
  "go",
  "settings",
  "admin",
  "app",
  "auth",
  "about",
  "pricing",
  "privacy",
  "terms",
  "help",
  "support",
  "blog",
  "static",
  "_next",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
  "linkee",
  "data-deletion",
  "welcome",
  "oauth",
  "join",
] as const;

export const RESERVED_SLUGS: Readonly<Record<string, true>> = Object.fromEntries(RESERVED.map((s) => [s, true]));

export function isReservedSlug(slug: string): boolean {
  return Object.hasOwn(RESERVED_SLUGS, slug);
}

export const SLUG_MIN = 3;
export const SLUG_MAX = 30;
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(SLUG_MIN, `Use at least ${SLUG_MIN} characters`)
  .max(SLUG_MAX, `Use at most ${SLUG_MAX} characters`)
  .regex(SLUG_PATTERN, "Use lowercase letters, numbers, dots, dashes or underscores, starting and ending with a letter or number")
  .refine((slug) => !isReservedSlug(slug), "That username is reserved");

/** Best-effort username suggestion from an email local-part (plus-tags dropped). Empty when nothing usable remains. */
export function suggestSlug(input: string): string {
  const cleaned = input
    .split("+")[0]
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "")
    .slice(0, SLUG_MAX)
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
  return slugSchema.safeParse(cleaned).success ? cleaned : "";
}

// ───────────────────────────── URLs ─────────────────────────────

export const URL_MAX = 2048;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SCHEME_PATTERN = /^([a-z][a-z0-9+.-]*):/i;

/**
 * Normalizes user-entered link targets. Bare domains get `https://`.
 * Only http(s), mailto and tel survive; everything else (javascript:, data:, …) → null.
 */
export function normalizeUrl(input: string): string | null {
  const value = input.trim();
  if (!value || value.length > URL_MAX || /[\s\u0000-\u001f\u007f]/.test(value)) return null;

  const scheme = SCHEME_PATTERN.exec(value)?.[1]?.toLowerCase();
  if (scheme === "mailto") {
    const address = value.slice("mailto:".length);
    return EMAIL_PATTERN.test(address.split("?")[0]) ? `mailto:${address}` : null;
  }
  if (scheme === "tel") {
    const number = value.slice("tel:".length).replace(/[().-]/g, "");
    return /^\+?[0-9]{3,20}$/.test(number) ? `tel:${number}` : null;
  }

  let candidate = value;
  if (value.startsWith("//")) {
    candidate = `https:${value}`;
  } else if (scheme !== "http" && scheme !== "https") {
    // "example.com:8080/x" looks like a scheme but is a host with a port.
    const hostWithPort = scheme !== undefined && /^[^/]+:\d/.test(value) && scheme.includes(".");
    if (scheme !== undefined && !hostWithPort) return null;
    candidate = `https://${value}`;
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const host = url.hostname;
  if (!host || (!host.includes(".") && host !== "localhost") || host.startsWith(".") || host.endsWith(".")) return null;
  return url.href;
}

/** Accepts `name@example.com` or `mailto:name@example.com`. */
export function normalizeEmailLink(input: string): string | null {
  const value = input.trim().replace(/^mailto:/i, "");
  return EMAIL_PATTERN.test(value) && value.length <= 254 ? `mailto:${value}` : null;
}

/** Whether a stored URL is safe to redirect to / render as href. */
export function isSafeLinkUrl(url: string): boolean {
  return /^(https?:\/\/|mailto:|tel:)/i.test(url);
}

const linkUrlSchema = z
  .string()
  .max(URL_MAX, "That URL is too long")
  .transform((value, ctx) => {
    const url = normalizeUrl(value);
    if (!url) {
      ctx.addIssue({ code: "custom", message: value.trim() ? "Enter a valid web address" : "Add a URL" });
      return z.NEVER;
    }
    return url;
  });

// ───────────────────────────── Social icons ─────────────────────────────

export const SOCIAL_PLATFORMS = [
  { id: "instagram", label: "Instagram", placeholder: "https://instagram.com/yourname" },
  { id: "tiktok", label: "TikTok", placeholder: "https://tiktok.com/@yourname" },
  { id: "youtube", label: "YouTube", placeholder: "https://youtube.com/@yourname" },
  { id: "x", label: "X", placeholder: "https://x.com/yourname" },
  { id: "threads", label: "Threads", placeholder: "https://threads.net/@yourname" },
  { id: "facebook", label: "Facebook", placeholder: "https://facebook.com/yourpage" },
  { id: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/in/yourname" },
  { id: "github", label: "GitHub", placeholder: "https://github.com/yourname" },
  { id: "telegram", label: "Telegram", placeholder: "https://t.me/yourname" },
  { id: "email", label: "Email", placeholder: "you@example.com" },
  { id: "website", label: "Website", placeholder: "https://yourwebsite.com" },
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number]["id"];
const SOCIAL_PLATFORM_IDS = SOCIAL_PLATFORMS.map((p) => p.id) as [SocialPlatform, ...SocialPlatform[]];
export const MAX_SOCIAL_LINKS = 12;

export function socialPlatformLabel(id: SocialPlatform): string {
  return SOCIAL_PLATFORMS.find((p) => p.id === id)?.label ?? id;
}

export const socialLinkSchema = z
  .object({
    platform: z.enum(SOCIAL_PLATFORM_IDS, "Choose a platform"),
    url: z.string().max(URL_MAX, "That URL is too long"),
  })
  .transform((value, ctx) => {
    const url = value.platform === "email" ? normalizeEmailLink(value.url) : normalizeUrl(value.url);
    if (!url) {
      const message = value.platform === "email" ? "Enter a valid email address" : "Enter a valid web address";
      ctx.addIssue({ code: "custom", message: value.url.trim() ? message : "Add a URL", path: ["url"] });
      return z.NEVER;
    }
    return { platform: value.platform, url };
  });

export const socialLinksSchema = z
  .array(socialLinkSchema)
  .max(MAX_SOCIAL_LINKS, `Add up to ${MAX_SOCIAL_LINKS} social icons`)
  .superRefine((links, ctx) => {
    const seen = new Set<string>();
    links.forEach((link, index) => {
      if (seen.has(link.platform)) {
        ctx.addIssue({ code: "custom", message: "This platform is already added", path: [index, "platform"] });
      }
      seen.add(link.platform);
    });
  });

export type SocialLink = z.output<typeof socialLinkSchema>;

/** Stored JSON → valid social links (invalid entries dropped). */
export function parseStoredSocialLinks(value: unknown): SocialLink[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const parsed = socialLinkSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

// ───────────────────────────── Themes ─────────────────────────────

/** Creator page fonts (Design → Font). CSS variables come from next/font in app/layout.tsx; `scale` evens out optical size. */
export const FONTS = [
  { id: "sans", label: "Sans", stack: "var(--font-page-sans), ui-sans-serif, system-ui, sans-serif", scale: 1 },
  { id: "serif", label: "Serif", stack: "var(--font-page-serif), ui-serif, Georgia, serif", scale: 1 },
  { id: "mono", label: "Mono", stack: "var(--font-page-mono), ui-monospace, Menlo, monospace", scale: 0.92 },
  { id: "rounded", label: "Rounded", stack: "var(--font-page-rounded), ui-rounded, system-ui, sans-serif", scale: 1 },
  { id: "display", label: "Display", stack: "var(--font-page-display), system-ui, sans-serif", scale: 1 },
  { id: "script", label: "Script", stack: 'var(--font-page-script), "Segoe Script", cursive', scale: 1.3 },
] as const;
export type ThemeFont = (typeof FONTS)[number]["id"];

/** Corners (theme.buttonShape), in display order. */
export const BUTTON_SHAPES = [
  { id: "square", label: "Square", radius: "4px" },
  { id: "rounded", label: "Rounded", radius: "14px" },
  { id: "pill", label: "Pill", radius: "9999px" },
] as const;
export type ButtonShape = (typeof BUTTON_SHAPES)[number]["id"];

/** Button style (theme.buttonFill). */
export const BUTTON_FILLS = [
  { id: "solid", label: "Solid" },
  { id: "outline", label: "Outline" },
  { id: "soft", label: "Soft" },
] as const;
export type ButtonFill = (typeof BUTTON_FILLS)[number]["id"];

export interface Template {
  id: string;
  label: string;
  /** CSS background (solid color or gradient) under the art. */
  background: string;
  /** Representative solid color of the background (contrast, chrome tint). */
  baseColor: string;
  text: string;
  muted: string;
  /** Solid button color. */
  accent: string;
  /** Text color on the solid button. */
  accentText: string;
  /** Button edge / hard shadow, while the template's own colors are in use. */
  btnBorder?: string;
  btnShadow?: string;
  font: ThemeFont;
  shape: ButtonShape;
  fill: ButtonFill;
  /** Generated background art (SVG data URI). */
  art?: string;
}

// Generated template art (no stock images): 375×812 SVGs, deterministic.
const tplArt = (body: string, defs = "") =>
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 375 812" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>`);
const rand = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const glow = (id: string, cx: number, cy: number, r: number, color: string, o: number) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${o}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
const flower = (x: number, y: number, r: number, c: string) =>
  `${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(x + Math.cos((a * Math.PI) / 180) * r * 0.9).toFixed(1)}" cy="${(y + Math.sin((a * Math.PI) / 180) * r * 0.9).toFixed(1)}" r="${(r * 0.62).toFixed(1)}" fill="${c}"/>`).join("")}<circle cx="${x}" cy="${y}" r="${(r * 0.45).toFixed(1)}" fill="#ffd166"/>`;
const times = (n: number) => Array.from({ length: n }, (_, i) => i);
const ART: Record<string, () => string> = {
  midnight: () => {
    const r = rand(7);
    return tplArt(
      `<rect width="375" height="812" fill="url(#a)"/><rect width="375" height="812" fill="url(#b)"/>${times(46).map(() => `<circle cx="${(r() * 375).toFixed(1)}" cy="${(r() * 812).toFixed(1)}" r="${(0.5 + r() * 1.3).toFixed(2)}" fill="#fff" opacity="${(0.25 + r() * 0.6).toFixed(2)}"/>`).join("")}<circle cx="306" cy="92" r="24" fill="#f4f5fb" opacity=".92"/><circle cx="317" cy="84" r="22" fill="#0d1226"/>`,
      glow("a", 0.85, 0.06, 0.6, "#7c6cff", 0.55) + glow("b", 0.08, 0.95, 0.6, "#22d3ee", 0.28),
    );
  },
  sunset: () =>
    tplArt(
      `<ellipse cx="78" cy="118" rx="72" ry="13" fill="#fff" opacity=".32"/><ellipse cx="300" cy="176" rx="58" ry="10" fill="#fff" opacity=".26"/><circle cx="187" cy="770" r="168" fill="url(#s)" mask="url(#m)" opacity=".92"/><path d="M0 812V704l64-34 58 26 82-66 70 48 101-38v172z" fill="#b84a78" opacity=".5"/>`,
      `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset="1" stop-color="#ff9f6b"/></linearGradient><mask id="m"><rect width="375" height="812" fill="#fff"/>${[[668, 5], [690, 7], [712, 9], [736, 11]].map(([y, h]) => `<rect y="${y}" width="375" height="${h}" fill="#000"/>`).join("")}</mask>`,
    ),
  forest: () => {
    const r = rand(11);
    return tplArt(
      `<g fill="#21463c"><ellipse cx="338" cy="36" rx="78" ry="22" transform="rotate(-32 338 36)"/><ellipse cx="300" cy="-6" rx="60" ry="18" transform="rotate(-12 300 -6)"/><ellipse cx="18" cy="96" rx="62" ry="17" transform="rotate(38 18 96)"/></g><path d="M0 688c90-48 170-30 240 10s110 20 135-8V812H0z" fill="#1f4038"/><path d="M0 742c100-40 200 20 375-12V812H0z" fill="#29513f"/>${times(14).map(() => `<circle cx="${(r() * 375).toFixed(1)}" cy="${(160 + r() * 480).toFixed(1)}" r="${(1 + r() * 1.6).toFixed(2)}" fill="#e8f5c8" opacity="${(0.2 + r() * 0.4).toFixed(2)}"/>`).join("")}`,
    );
  },
  lavender: () =>
    tplArt(
      `<rect width="375" height="812" fill="url(#a)"/><rect width="375" height="812" fill="url(#b)"/><rect width="375" height="812" fill="url(#c)"/>`,
      glow("a", 0.05, 0.12, 0.55, "#ffbfe0", 0.75) + glow("b", 0.95, 0.88, 0.6, "#b4ceff", 0.8) + glow("c", 0.92, 0.08, 0.4, "#c8b4ff", 0.6),
    ),
  sand: () =>
    tplArt(
      `<circle cx="298" cy="118" r="58" fill="#e9c69c" opacity=".55"/><path d="M-24 812V646a112 112 0 0 1 224 0v166z" fill="#e8dbc8"/><path d="M252 812V706a68 68 0 0 1 136 0v106" fill="none" stroke="#d6c2a6" stroke-width="3"/><path d="M0 768q190-62 375 0v44H0z" fill="#e2d1b9"/>`,
    ),
  ocean: () =>
    tplArt(
      `<rect width="375" height="812" fill="url(#a)"/>${times(9).map((i) => `<path d="M-20 ${560 + i * 30}q47-16 94 0t94 0t94 0t94 0t94 0" fill="none" stroke="#fff" stroke-width="2" opacity="${(0.06 + i * 0.02).toFixed(2)}"/>`).join("")}${[[48, 140, 9], [70, 176, 5], [318, 250, 7], [300, 286, 4]].map(([x, y, rr]) => `<circle cx="${x}" cy="${y}" r="${rr}" fill="none" stroke="#fff" stroke-width="1.5" opacity=".3"/>`).join("")}`,
      glow("a", 0.5, 0, 0.7, "#7fdcff", 0.35),
    ),
  pop: () =>
    tplArt(
      `${times(64).map((i) => { const c = i % 8, row = Math.floor(i / 8); const rr = Math.max(0.6, 4.2 - (c + row) * 0.3); return `<circle cx="${375 - 14 - c * 16}" cy="${18 + row * 16}" r="${rr.toFixed(2)}" fill="#111"/>`; }).join("")}<path d="M44 92l9 19 21 3-15 15 4 21-19-10-19 10 4-21-15-15 21-3z" fill="#ff5ca8" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/><path d="M-10 752q25-30 50 0t50 0t50 0t50 0" fill="none" stroke="#ff5ca8" stroke-width="10" stroke-linecap="round"/><circle cx="332" cy="764" r="42" fill="#4d7cff" stroke="#111" stroke-width="3"/>`,
    ),
  bloom: () =>
    tplArt(
      `<g fill="#8cc49a" opacity=".8"><ellipse cx="86" cy="104" rx="20" ry="8" transform="rotate(-30 86 104)"/><ellipse cx="262" cy="760" rx="22" ry="9" transform="rotate(25 262 760)"/><ellipse cx="96" cy="748" rx="18" ry="7" transform="rotate(-40 96 748)"/></g>${flower(42, 70, 26, "#ff9fbe")}${flower(330, 128, 18, "#ffb3c9")}${flower(302, 742, 34, "#ff8fb3")}${flower(58, 776, 20, "#ffc2d4")}${flower(352, 34, 12, "#ff8fb3")}`,
    ),
  terrazzo: () => {
    const r = rand(23);
    const C = ["#e07a5f", "#81b29a", "#f2cc8f", "#3d405b", "#c9ada7"];
    return tplArt(
      times(80)
        .map(() => {
          const x = r() * 375, y = r() * 812, s = 3 + r() * 8;
          const pts = [0, 1, 2, 3].map((k) => { const a = k * 1.57 + r() * 1.2; const d = s * (0.6 + r() * 0.6); return `${(x + Math.cos(a) * d).toFixed(1)},${(y + Math.sin(a) * d).toFixed(1)}`; }).join(" ");
          return `<polygon points="${pts}" fill="${C[Math.floor(r() * C.length)]}" opacity=".75"/>`;
        })
        .join(""),
    );
  },
};

const TEMPLATE_BASE = [
  { id: "minimal", label: "Minimal", background: "#fafafa", baseColor: "#fafafa", text: "#18181b", muted: "#52525b", accent: "#18181b", accentText: "#ffffff", font: "sans", shape: "rounded", fill: "solid" },
  { id: "midnight", label: "Midnight", background: "linear-gradient(180deg, #0b1020 0%, #151b33 100%)", baseColor: "#10152a", text: "#f4f5fb", muted: "#a7adc6", accent: "#f4f5fb", accentText: "#10152a", font: "display", shape: "pill", fill: "outline" },
  { id: "sunset", label: "Sunset", background: "linear-gradient(160deg, #ffb88c 0%, #ff8a7a 45%, #de6fa1 100%)", baseColor: "#ff8a7a", text: "#2a0f1c", muted: "#5b2a3d", accent: "#2a0f1c", accentText: "#fff4ef", font: "display", shape: "pill", fill: "solid" },
  { id: "forest", label: "Forest", background: "#16302b", baseColor: "#16302b", text: "#eef5ef", muted: "#a9c2b4", accent: "#d9ead3", accentText: "#16302b", font: "serif", shape: "rounded", fill: "soft" },
  { id: "lavender", label: "Lavender", background: "linear-gradient(180deg, #f3efff 0%, #e6defc 100%)", baseColor: "#ece6fe", text: "#2b2045", muted: "#5f5480", accent: "#5b45c9", accentText: "#ffffff", font: "rounded", shape: "pill", fill: "solid" },
  { id: "sand", label: "Sand", background: "#f3ece1", baseColor: "#f3ece1", text: "#3b2f24", muted: "#6e5e4e", accent: "#3b2f24", accentText: "#f8f3ea", font: "serif", shape: "pill", fill: "solid" },
  { id: "ocean", label: "Ocean", background: "linear-gradient(180deg, #063a5b 0%, #0a7ea4 100%)", baseColor: "#0b5c80", text: "#f0f9ff", muted: "#b5dcef", accent: "#ffffff", accentText: "#063a5b", font: "sans", shape: "rounded", fill: "solid" },
  { id: "pop", label: "Pop", background: "#ffd84d", baseColor: "#ffd84d", text: "#111111", muted: "#3d3a2a", accent: "#ffffff", accentText: "#111111", btnBorder: "#111111", btnShadow: "4px 4px 0 #111111", font: "display", shape: "square", fill: "solid" },
  { id: "bloom", label: "Bloom", background: "linear-gradient(180deg, #ffeef3 0%, #ffd3df 100%)", baseColor: "#ffe4ec", text: "#4a1530", muted: "#7d4560", accent: "#d63f7a", accentText: "#ffffff", font: "script", shape: "pill", fill: "solid" },
  { id: "terrazzo", label: "Terrazzo", background: "#f6f1ea", baseColor: "#f6f1ea", text: "#2d2a26", muted: "#6b645b", accent: "#2d2a26", accentText: "#f6f1ea", btnShadow: "3px 3px 0 #e07a5f", font: "mono", shape: "square", fill: "outline" },
] as const satisfies readonly Template[];

export type TemplateId = (typeof TEMPLATE_BASE)[number]["id"];

/** Templates (Design → Template): each a complete look with its own art, font, corners and button style. */
export const THEMES: readonly (Template & { id: TemplateId })[] = TEMPLATE_BASE.map((t) => (ART[t.id] ? { ...t, art: ART[t.id]() } : t));
const TEMPLATE_IDS = TEMPLATE_BASE.map((t) => t.id) as [TemplateId, ...TemplateId[]];

/** Design → Background swatches. */
export const BACKGROUND_SOLIDS = ["#ffffff", "#f4f4f5", "#f3ece1", "#fef3c7", "#fde2e4", "#fbcfe8", "#ede9fe", "#dbeafe", "#dcfce7", "#ccfbf1", "#18181b", "#1e293b", "#16302b", "#3b0764", "#7c2d12"] as const;
export const BACKGROUND_GRADIENTS = [
  "linear-gradient(160deg, #ffb88c 0%, #de6fa1 100%)",
  "linear-gradient(180deg, #f3efff 0%, #e6defc 100%)",
  "linear-gradient(160deg, #a1c4fd 0%, #c2e9fb 100%)",
  "linear-gradient(160deg, #d4fc79 0%, #96e6a1 100%)",
  "linear-gradient(160deg, #f6d365 0%, #fda085 100%)",
  "linear-gradient(160deg, #fbc2eb 0%, #a6c1ee 100%)",
  "linear-gradient(180deg, #0b1020 0%, #151b33 100%)",
  "linear-gradient(160deg, #434343 0%, #000000 100%)",
] as const;

const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #1f2937")
  .transform((v) => v.toLowerCase());

export const themeSchema = z.object({
  preset: z.enum(TEMPLATE_IDS).default("minimal"),
  font: z.enum(FONTS.map((f) => f.id) as [ThemeFont, ...ThemeFont[]]).default("sans"),
  buttonShape: z.enum(BUTTON_SHAPES.map((s) => s.id) as [ButtonShape, ...ButtonShape[]]).default("rounded"),
  buttonFill: z.enum(BUTTON_FILLS.map((f) => f.id) as [ButtonFill, ...ButtonFill[]]).default("solid"),
  /** Custom background: a hex color or one of BACKGROUND_GRADIENTS (replaces the template's background and art). */
  background: z.union([hexColor, z.enum(BACKGROUND_GRADIENTS)]).optional(),
  text: hexColor.optional(),
  accent: hexColor.optional(),
});

export type Theme = z.output<typeof themeSchema>;

export function getTemplate(id: string): Template {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

/** A template's complete look, as stored in page.theme (picking a template also sets its font, corners and button style). */
export function lookTheme(id: string): Theme {
  const t = THEMES.find((x) => x.id === id) ?? THEMES[0];
  return { preset: t.id, font: t.font, buttonShape: t.shape, buttonFill: t.fill };
}

export const DEFAULT_THEME: Theme = lookTheme("minimal");

/** Stored JSON → valid theme (falls back to defaults where invalid). */
export function parseStoredTheme(value: unknown): Theme {
  const parsed = themeSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : DEFAULT_THEME;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

/** WCAG relative luminance (0–1) of a #rrggbb color. */
export function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Near-black or white, whichever reads better on `background`. */
export function readableTextOn(background: string): string {
  return contrastRatio(background, "#18181b") >= contrastRatio(background, "#ffffff") ? "#18181b" : "#ffffff";
}

export interface ResolvedTheme {
  /** CSS background (template art over its background, or the custom background). */
  background: string;
  baseColor: string;
  text: string;
  muted: string;
  radius: string;
  fontFamily: string;
  fontScale: number;
  isDark: boolean;
  button: { background: string; color: string; border: string; shadow: string | null };
}

/** Merges template + overrides into concrete CSS values, keeping text readable. */
export function resolveTheme(theme: Theme): ResolvedTheme {
  const p = getTemplate(theme.preset);
  // A gradient background reads its first stop as the base color.
  const baseColor = theme.background ? (/#[0-9a-f]{6}/i.exec(theme.background)?.[0] ?? p.baseColor) : p.baseColor;
  // A template's artwork sits over its own background; a custom background replaces both.
  const background = theme.background ?? (p.art ? `url("${p.art}") center top / cover no-repeat, ${p.background}` : p.background);
  let text = theme.text ?? p.text;
  if (!theme.text && theme.background) text = readableTextOn(baseColor);
  const muted = theme.text || text !== p.text ? `color-mix(in srgb, ${text} 72%, ${baseColor})` : p.muted;
  const accent = theme.accent ?? (text !== p.text ? text : p.accent);
  const accentText = theme.accent || accent !== p.accent ? readableTextOn(accent) : p.accentText;
  const radius = BUTTON_SHAPES.find((s) => s.id === theme.buttonShape)?.radius ?? "14px";
  // While the template's own colors are in use, its button details (edge, hard shadow) apply too.
  const own = accent === p.accent;
  const edge = own && p.btnBorder ? p.btnBorder : accent;
  const shadow = own && p.btnShadow ? p.btnShadow : null;
  const button =
    theme.buttonFill === "outline"
      ? { background: "transparent", color: text, border: edge, shadow }
      : theme.buttonFill === "soft"
        ? { background: `color-mix(in srgb, ${accent} 14%, transparent)`, color: text, border: "transparent", shadow: null }
        : { background: accent, color: accentText, border: edge, shadow };
  const font = FONTS.find((f) => f.id === theme.font) ?? FONTS[0];
  return { background, baseColor, text, muted, radius, fontFamily: font.stack, fontScale: font.scale, isDark: luminance(baseColor) < 0.35, button };
}

/** CSS custom properties the bio page styles read (`--bio-*`). */
export function themeVars(theme: Theme): Record<string, string> {
  const t = resolveTheme(theme);
  return {
    "--bio-bg": t.background,
    "--bio-base": t.baseColor,
    "--bio-text": t.text,
    "--bio-muted": t.muted,
    "--bio-radius": t.radius,
    "--bio-btn-bg": t.button.background,
    "--bio-btn-text": t.button.color,
    "--bio-btn-border": t.button.border,
    "--bio-font": t.fontFamily,
    "--bio-font-scale": String(t.fontScale),
    "--bio-scheme": t.isDark ? "dark" : "light",
    ...(t.button.shadow ? { "--bio-btn-shadow": t.button.shadow } : {}),
  };
}

// ───────────────────────────── Link entry (My Page inline editors) ─────────────────────────────

/** Validates what was typed in a link URL field: the stored URL, or the inline error to show. */
export function checkLinkUrl(input: string): { url: string } | { error: string } {
  const value = input.trim();
  if (!value) return { error: "Add a URL" };
  if (/^mailto:|@/i.test(value) && !value.includes("/")) {
    const url = normalizeEmailLink(value);
    return url ? { url } : { error: "That email doesn't look right" };
  }
  const url = normalizeUrl(value);
  return url ? { url } : { error: "Enter a full address, like yoursite.com" };
}

/** A stored URL as people type it: no scheme, no trailing slash. */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//i, "").replace(/^mailto:/i, "").replace(/\/$/, "");
}

/** A title for a pasted link, from its address ("youtube.com/…" → "YouTube"). */
export function titleFromUrl(url: string): string {
  const host = displayUrl(url).split(/[/?#]/)[0].replace(/^www\./, "");
  const known: Record<string, string> = { "youtube.com": "YouTube", "youtu.be": "YouTube", "instagram.com": "Instagram", "tiktok.com": "TikTok", "substack.com": "Newsletter", "spotify.com": "Spotify", "etsy.com": "Etsy shop", "patreon.com": "Patreon" };
  for (const [k, v] of Object.entries(known)) if (host.endsWith(k)) return v;
  if (host.includes("@")) return "Email";
  const word = host.split(".").slice(-2, -1)[0] || host;
  return word.charAt(0).toUpperCase() + word.slice(1);
}

// ───────────────────────────── Highlights and offers ─────────────────────────────

export const MAX_HIGHLIGHTS = 3;
export const HIGHLIGHT_VALUE_MAX = 12;
export const HIGHLIGHT_LABEL_MAX = 24;
export const MAX_OFFERS = 20;
export const OFFER_TITLE_MAX = 60;
export const OFFER_DESCRIPTION_MAX = 160;
export const OFFER_CODE_MAX = 32;

const MEDIA_IMAGE_URL = /^\/media\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_.-]+)*$/;
/** A stored image: an upload (`/media/<key>`) or an https image. */
export function isStoredImageUrl(value: string): boolean {
  return (MEDIA_IMAGE_URL.test(value) && !value.includes("..")) || /^https:\/\/\S+$/i.test(value);
}

/** A creator-typed number on the page: big value ("90k views"), small label ("in 30 days"). */
export const highlightSchema = z.object({
  value: z.string().max(HIGHLIGHT_VALUE_MAX, `Keep highlights under ${HIGHLIGHT_VALUE_MAX} characters`),
  label: z.string().max(HIGHLIGHT_LABEL_MAX, `Keep highlight labels under ${HIGHLIGHT_LABEL_MAX} characters`),
});
export const highlightsSchema = z.array(highlightSchema).max(MAX_HIGHLIGHTS, `Add up to ${MAX_HIGHLIGHTS} highlights`);

/** Stored JSON → valid highlights (invalid entries dropped). */
export function parseStoredHighlights(value: unknown): z.output<typeof highlightSchema>[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const parsed = highlightSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  }).slice(0, MAX_HIGHLIGHTS);
}

/** The highlights a page shows: the ones with something typed in. */
export function shownHighlights<T extends { value: string; label: string }>(highlights: readonly T[]): T[] {
  return highlights.filter((h) => h.value.trim() || h.label.trim()).slice(0, MAX_HIGHLIGHTS);
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A real calendar day as YYYY-MM-DD. */
export function isCalendarDay(value: string): boolean {
  if (!DAY.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export const offerSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().max(OFFER_TITLE_MAX, `Keep offer titles under ${OFFER_TITLE_MAX} characters`),
  description: z.string().max(OFFER_DESCRIPTION_MAX, `Keep descriptions under ${OFFER_DESCRIPTION_MAX} characters`),
  code: z.string().max(OFFER_CODE_MAX, `Keep codes under ${OFFER_CODE_MAX} characters`),
  /** "" = no "Get offer" button */
  url: z.string().max(URL_MAX).refine((v) => v === "" || isSafeLinkUrl(v), "Enter a valid web address"),
  imageUrl: z.string().max(URL_MAX).refine(isStoredImageUrl, "Use an uploaded image").nullable(),
  /** Last day it shows (UTC), YYYY-MM-DD */
  expiresAt: z.string().refine(isCalendarDay, "Pick a date").nullable(),
  visible: z.boolean(),
});
export const offersSchema = z.array(offerSchema).max(MAX_OFFERS, `You've reached ${MAX_OFFERS} offers`);

/** Today's UTC calendar day, YYYY-MM-DD. */
export const utcDay = (now: Date = new Date()) => now.toISOString().slice(0, 10);

/** Whether an offer's end day is over: it shows through the whole of `expiresAt` (UTC), then hides. */
export function isOfferExpired(offer: { expiresAt: string | null }, now: Date = new Date()): boolean {
  return offer.expiresAt != null && utcDay(now) > offer.expiresAt;
}

/** The offers visitors see: shown on page, titled, not past their end day. */
export function shownOffers<T extends { title: string; visible: boolean; expiresAt: string | null }>(offers: readonly T[], now: Date = new Date()): T[] {
  return offers.filter((o) => o.visible && o.title.trim() && !isOfferExpired(o, now));
}

/** "Dec 31" (the year too when it isn't this year), read in UTC like the end rule. */
export function formatOfferDay(day: string, now: Date = new Date()): string {
  const d = new Date(`${day}T00:00:00Z`);
  const sameYear = d.getUTCFullYear() === now.getUTCFullYear();
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }), timeZone: "UTC" });
}

// ───────────────────────────── Editor payload ─────────────────────────────

export const DISPLAY_NAME_MAX = 60;
export const BIO_MAX = 160;
export const LINK_TITLE_MAX = 80;
export const MAX_LINKS = 50;

export const bioLinkInputSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  title: z.string().trim().min(1, "Add a title").max(LINK_TITLE_MAX, `Keep titles under ${LINK_TITLE_MAX} characters`),
  url: linkUrlSchema,
  isActive: z.boolean(),
});

export const bioPageInputSchema = z.object({
  slug: slugSchema,
  published: z.boolean(),
  displayName: z
    .string()
    .trim()
    .min(1, "Add a display name")
    .max(DISPLAY_NAME_MAX, `Keep your name under ${DISPLAY_NAME_MAX} characters`),
  bio: z.string().trim().max(BIO_MAX, `Keep your bio under ${BIO_MAX} characters`),
  avatarMediaId: z.string().min(1).max(64).nullable(),
  theme: themeSchema,
  socialLinks: socialLinksSchema,
  links: z.array(bioLinkInputSchema).max(MAX_LINKS, `Add up to ${MAX_LINKS} links`),
});

export type BioPageInput = z.input<typeof bioPageInputSchema>;
export type BioPageData = z.output<typeof bioPageInputSchema>;

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "").slice(0, 2);
  return letters.toUpperCase() || "?";
}
