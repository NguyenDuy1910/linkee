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

const SANS = "ui-sans-serif, system-ui, sans-serif";
const SERIF = "ui-serif, Georgia, serif";
const MONO = "ui-monospace, Menlo, monospace";
const HAND = '"Segoe Script", cursive';
const font = <Id extends string>(id: Id, label: string, fallback: string, scale = 1) => ({ id, label, stack: `var(--font-page-${id}), ${fallback}`, scale });

/**
 * Creator page fonts (Design → Font), Google Fonts self-hosted by lib/page-fonts.ts (`--font-page-<id>`).
 * The picker shows the first FONTS_SHOWN, then "More fonts". `scale` evens out optical size.
 */
export const FONTS = [
  font("inter", "Inter", SANS),
  font("dm-sans", "DM Sans", SANS),
  font("plus-jakarta-sans", "Plus Jakarta Sans", SANS),
  font("fraunces", "Fraunces", SERIF),
  font("playfair-display", "Playfair Display", SERIF),
  font("space-grotesk", "Space Grotesk", SANS),
  font("syne", "Syne", SANS),
  font("caveat", "Caveat", HAND, 1.3),
  font("manrope", "Manrope", SANS),
  font("be-vietnam-pro", "Be Vietnam Pro", SANS),
  font("montserrat", "Montserrat", SANS, 0.96),
  font("work-sans", "Work Sans", SANS),
  font("bricolage-grotesque", "Bricolage Grotesque", SANS),
  font("nunito", "Nunito", SANS),
  font("dm-serif-display", "DM Serif Display", SERIF, 1.05),
  font("lora", "Lora", SERIF),
  font("instrument-serif", "Instrument Serif", SERIF, 1.12),
  font("cormorant-garamond", "Cormorant Garamond", SERIF, 1.15),
  font("archivo-black", "Archivo Black", SANS, 0.94),
  font("unbounded", "Unbounded", SANS, 0.88),
  font("space-mono", "Space Mono", MONO, 0.92),
  font("jetbrains-mono", "JetBrains Mono", MONO, 0.92),
  font("dancing-script", "Dancing Script", HAND, 1.15),
  font("pacifico", "Pacifico", HAND, 0.96),
] as const;
export type ThemeFont = (typeof FONTS)[number]["id"];
/** Fonts the picker shows before "More fonts". */
export const FONTS_SHOWN = 8;

/** Corners (theme.buttonShape), in display order. */
export const BUTTON_SHAPES = [
  { id: "square", label: "Square", radius: "0px" },
  { id: "slight", label: "Slight", radius: "6px" },
  { id: "rounded", label: "Rounded", radius: "14px" },
  { id: "curved", label: "Curved", radius: "22px" },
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

/** Where the profile photo goes: a round photo over the name, or a full-width photo behind the top of the page. */
export type AvatarLayout = "classic" | "cover";

export interface Template {
  id: string;
  label: string;
  /** CSS background (solid color or gradient). */
  background: string;
  /** A sample photo behind the page (`/templates/<file>`), drawn like a Background › Image upload. */
  image?: string;
  /** Representative solid color of the background (contrast, chrome tint); with `image`, the photo's dominant color. */
  baseColor: string;
  text: string;
  muted: string;
  /** Solid button color. */
  accent: string;
  /** Text color on the solid button. */
  accentText: string;
  /** Button edge, while the template's own colors are in use (default: the button color). */
  btnBorder?: string;
  font: ThemeFont;
  shape: ButtonShape;
  fill: ButtonFill;
  /** Default "classic". */
  layout?: AvatarLayout;
}

const TEMPLATE_BASE = [
  { id: "cover", label: "Cover", background: "#1c1917", baseColor: "#1c1917", text: "#fafaf9", muted: "#d6d3d1", accent: "#ffffff", accentText: "#1c1917", font: "fraunces", shape: "rounded", fill: "solid", layout: "cover" },
  { id: "portrait", label: "Portrait", background: "#f4efe8", baseColor: "#f4efe8", text: "#231e1a", muted: "#5d544c", accent: "#231e1a", accentText: "#f4efe8", font: "instrument-serif", shape: "pill", fill: "solid", layout: "cover" },
  { id: "photo", label: "Photo", background: "#bfb0a9", image: "/templates/photo.jpg", baseColor: "#bfb0a9", text: "#ffffff", muted: "#ffffff", accent: "#ffffff", accentText: "#1c1917", font: "manrope", shape: "pill", fill: "soft" },
  { id: "alpine", label: "Alpine", background: "#6e6e83", image: "/templates/alpine.jpg", baseColor: "#6e6e83", text: "#ffffff", muted: "#ffffff", accent: "#ffffff", accentText: "#1c1917", font: "be-vietnam-pro", shape: "pill", fill: "solid" },
  { id: "night", label: "Night", background: "#3c4868", image: "/templates/night.jpg", baseColor: "#3c4868", text: "#ffffff", muted: "#ffffff", accent: "#ffffff", accentText: "#1c1917", font: "montserrat", shape: "pill", fill: "outline" },
  { id: "dusk", label: "Dusk", background: "linear-gradient(180deg, #4a4068 0%, #1f2a44 100%)", baseColor: "#3a3758", text: "#f3f0fa", muted: "#cdc7de", accent: "#f3f0fa", accentText: "#2a2440", btnBorder: "rgba(243, 240, 250, 0.45)", font: "plus-jakarta-sans", shape: "pill", fill: "outline" },
  { id: "lime", label: "Lime", background: "#0d0d0d", baseColor: "#0d0d0d", text: "#f5f5f5", muted: "#b5b5b5", accent: "#d4f871", accentText: "#0d0d0d", font: "unbounded", shape: "slight", fill: "solid" },
  { id: "grove", label: "Grove", background: "#635b3e", image: "/templates/grove.jpg", baseColor: "#635b3e", text: "#ffffff", muted: "#ffffff", accent: "#ffffff", accentText: "#1c1917", font: "lora", shape: "rounded", fill: "soft" },
  { id: "minimal", label: "Minimal", background: "#ffffff", baseColor: "#ffffff", text: "#18181b", muted: "#52525b", accent: "#18181b", accentText: "#ffffff", font: "inter", shape: "rounded", fill: "solid" },
  { id: "paper", label: "Paper", background: "#faf8f4", baseColor: "#faf8f4", text: "#1a1a1a", muted: "#5c5750", accent: "#1a1a1a", accentText: "#faf8f4", font: "dm-serif-display", shape: "square", fill: "outline" },
  { id: "noir", label: "Noir", background: "#141414", baseColor: "#141414", text: "#f5f5f4", muted: "#a8a29e", accent: "#f5f5f4", accentText: "#141414", btnBorder: "rgba(245, 245, 244, 0.4)", font: "manrope", shape: "pill", fill: "outline" },
  { id: "linen", label: "Linen", background: "#f3eee6", baseColor: "#f3eee6", text: "#2e2721", muted: "#6b5f53", accent: "#4a3b2f", accentText: "#f8f4ee", font: "instrument-serif", shape: "pill", fill: "solid" },
  { id: "mint", label: "Mint", background: "#e3f4ec", baseColor: "#e3f4ec", text: "#12352a", muted: "#3f5f53", accent: "#1f5a47", accentText: "#ffffff", font: "plus-jakarta-sans", shape: "pill", fill: "solid" },
  { id: "sage", label: "Sage", background: "#56614a", baseColor: "#56614a", text: "#f6f4ec", muted: "#e4e7da", accent: "#ffffff", accentText: "#3c4433", font: "dm-sans", shape: "pill", fill: "soft" },
  { id: "blush", label: "Blush", background: "#f5e1df", baseColor: "#f5e1df", text: "#3d2328", muted: "#6c4a4f", accent: "#9a5560", accentText: "#ffffff", font: "playfair-display", shape: "pill", fill: "solid" },
  { id: "peach", label: "Peach", background: "linear-gradient(170deg, #ffdcc6 0%, #f8b4a8 100%)", baseColor: "#fbc8b7", text: "#3a1d17", muted: "#5e3830", accent: "#ffffff", accentText: "#3a1d17", font: "dm-sans", shape: "curved", fill: "solid" },
  { id: "lemon", label: "Lemon", background: "#fbf1c7", baseColor: "#fbf1c7", text: "#1f1a0a", muted: "#5a4f2c", accent: "#1f1a0a", accentText: "#fbf1c7", font: "space-grotesk", shape: "slight", fill: "solid" },
  { id: "cobalt", label: "Cobalt", background: "#1e3a8a", baseColor: "#1e3a8a", text: "#ffffff", muted: "#c9d3f5", accent: "#ffffff", accentText: "#1e3a8a", font: "space-grotesk", shape: "rounded", fill: "solid" },
  { id: "clay", label: "Clay", background: "#8f4a30", baseColor: "#8f4a30", text: "#fff8f1", muted: "#f6e4d8", accent: "#f6ebdd", accentText: "#5a2c1a", font: "syne", shape: "rounded", fill: "solid" },
  { id: "mocha", label: "Mocha", background: "#2b211c", baseColor: "#2b211c", text: "#f4ebe1", muted: "#cdbfb1", accent: "#f4ebe1", accentText: "#2b211c", font: "fraunces", shape: "curved", fill: "soft" },
] as const satisfies readonly Template[];

export type TemplateId = (typeof TEMPLATE_BASE)[number]["id"];

/** Templates (Design → Template): each a complete look with its own background, font, corners and button style. */
export const THEMES: readonly (Template & { id: TemplateId })[] = TEMPLATE_BASE;
/** Templates the picker shows before "More templates": the first 6 (Cover … Dusk). */
export const THEMES_SHOWN = 6;
const TEMPLATE_IDS = TEMPLATE_BASE.map((t) => t.id) as [TemplateId, ...TemplateId[]];

/** Design → Background › Solid: rows of 8 — light and pastel, deep and dark, then (after "More colors") bright, neutral and earth. */
export const BACKGROUND_SOLIDS = [
  "#ffffff", "#f6f3ee", "#fdf0e6", "#fbe6e4", "#f2e9f6", "#e6edf8", "#e4f1ea", "#fbf3d6",
  "#1c1c1e", "#2c2e33", "#1f2a44", "#22392f", "#3d2b4a", "#5a2a2d", "#4a3428", "#123c40",
  "#ff8a6b", "#ffb547", "#f5e663", "#7ed6a5", "#5cc8ff", "#8c9bff", "#c49bff", "#ff9cbc",
  "#e8e3db", "#d9cfc1", "#c9b79f", "#b7a48f", "#a9b49c", "#8f9c8a", "#c4876a", "#8b6e5a",
] as const;
/** Solid swatches shown before "More colors". */
export const SOLIDS_SHOWN = 16;
/** Design → Background › Gradient: rows of 8, each soft, bright and dark pairs. */
export const BACKGROUND_GRADIENTS = [
  "linear-gradient(160deg, #f7e1d3 0%, #e9b7c0 100%)",
  "linear-gradient(180deg, #efecf7 0%, #d9d2ec 100%)",
  "linear-gradient(160deg, #e3edf5 0%, #bccfe3 100%)",
  "linear-gradient(160deg, #e8eddf 0%, #bfcdb0 100%)",
  "linear-gradient(160deg, #ffd6a5 0%, #ff9fb5 100%)",
  "linear-gradient(160deg, #a8c8fd 0%, #c8ecfb 100%)",
  "linear-gradient(180deg, #2b3047 0%, #171a26 100%)",
  "linear-gradient(160deg, #3b3734 0%, #1b1918 100%)",
  "linear-gradient(160deg, #f6ead6 0%, #e6c29e 100%)",
  "linear-gradient(160deg, #f3dfe6 0%, #c9d0ea 100%)",
  "linear-gradient(160deg, #dcfc8a 0%, #9fe8aa 100%)",
  "linear-gradient(160deg, #fbc8ec 0%, #aec6f0 100%)",
  "linear-gradient(160deg, #fde3a0 0%, #d6fbff 100%)",
  "linear-gradient(180deg, #0f2027 0%, #2c5364 100%)",
  "linear-gradient(160deg, #42275a 0%, #734b6d 100%)",
  "linear-gradient(180deg, #232526 0%, #414345 100%)",
] as const;
/** Gradient swatches shown before "More gradients". */
export const GRADIENTS_SHOWN = 8;

const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #1f2937")
  .transform((v) => v.toLowerCase());

/**
 * Background › Image: an upload (`/media/<key>`) and its dominant color, sampled in the browser at
 * upload, so resolving a theme never has to look at the photo (base color, contrast, browser tint).
 */
export const backgroundImageSchema = z.object({
  image: z.string().max(URL_MAX).refine((v) => isUploadedImageUrl(v), "Use an uploaded image"),
  color: hexColor,
});
export type BackgroundImage = z.output<typeof backgroundImageSchema>;

export const themeSchema = z.object({
  preset: z.enum(TEMPLATE_IDS).default("minimal"),
  font: z.enum(FONTS.map((f) => f.id) as [ThemeFont, ...ThemeFont[]]).default("inter"),
  buttonShape: z.enum(BUTTON_SHAPES.map((s) => s.id) as [ButtonShape, ...ButtonShape[]]).default("rounded"),
  buttonFill: z.enum(BUTTON_FILLS.map((f) => f.id) as [ButtonFill, ...ButtonFill[]]).default("solid"),
  /** Custom background: a hex color, one of BACKGROUND_GRADIENTS or an uploaded image (replaces the template's background). */
  background: z.union([hexColor, z.enum(BACKGROUND_GRADIENTS), backgroundImageSchema]).optional(),
  text: hexColor.optional(),
  /** Button style › Color. */
  accent: hexColor.optional(),
});

export type Theme = z.output<typeof themeSchema>;

/** Which Background tab a custom background belongs to (none = the template's own). */
export function backgroundKind(background: Theme["background"]): "solid" | "gradient" | "image" | null {
  if (!background) return null;
  if (typeof background === "object") return "image";
  return background.startsWith("linear-gradient") ? "gradient" : "solid";
}

/** Unknown or removed template ids fall back to Minimal. */
const FALLBACK_TEMPLATE = THEMES.find((t) => t.id === "minimal")!;

export function getTemplate(id: string): Template {
  return THEMES.find((t) => t.id === id) ?? FALLBACK_TEMPLATE;
}

/** A template's complete look, as stored in page.theme (picking a template also sets its font, corners and button style). */
export function lookTheme(id: string): Theme {
  const t = THEMES.find((x) => x.id === id) ?? FALLBACK_TEMPLATE;
  return { preset: t.id, font: t.font, buttonShape: t.shape, buttonFill: t.fill };
}

/** Whether the theme is exactly its template's own look (no font, corners, button, color or background changes). */
export function isTemplateLook(theme: Theme): boolean {
  const t = lookTheme(theme.preset);
  return theme.font === t.font && theme.buttonShape === t.buttonShape && theme.buttonFill === t.buttonFill && theme.background === undefined && theme.text === undefined && theme.accent === undefined;
}

export const DEFAULT_THEME: Theme = lookTheme("minimal");
/** A new page starts on the first template. */
export const NEW_PAGE_THEME: Theme = lookTheme(THEMES[0].id);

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

/** Near-black or white, whichever reads better on `background`; pure black when neither reaches 4.5:1. */
export function readableTextOn(background: string): string {
  const dark = contrastRatio(background, "#18181b");
  const light = contrastRatio(background, "#ffffff");
  if (Math.max(dark, light) >= 4.5) return dark >= light ? "#18181b" : "#ffffff";
  return contrastRatio(background, "#000000") >= light ? "#000000" : "#ffffff";
}

/** `hex` with `k` (0–1) of black laid over it. */
function darken(hex: string, k: number): string {
  const rgb = hexToRgb(hex) ?? [0, 0, 0];
  return `#${rgb.map((c) => Math.round(c * (1 - k)).toString(16).padStart(2, "0")).join("")}`;
}

/** The dark veil over a photo background: 35%, deeper only for a photo so light that white text would fall under 4.5:1. */
export function photoShade(color: string): number {
  for (let pct = 35; pct < 100; pct += 5) if (contrastRatio("#ffffff", darken(color, pct / 100)) >= 4.5) return pct / 100;
  return 1;
}

export interface ResolvedTheme {
  /** CSS background (the template's, a photo under its veil, or the custom background). */
  background: string;
  baseColor: string;
  text: string;
  muted: string;
  /** The button color (Button style › Color, or the template's). */
  accent: string;
  radius: string;
  fontFamily: string;
  fontScale: number;
  isDark: boolean;
  layout: AvatarLayout;
  button: { background: string; color: string; border: string };
}

/** Merges template + overrides into concrete CSS values, keeping text readable. */
export function resolveTheme(theme: Theme): ResolvedTheme {
  const p = getTemplate(theme.preset);
  const custom = theme.background;
  const photo = custom ? (typeof custom === "object" ? custom : null) : p.image ? { image: p.image, color: p.baseColor } : null;
  let background: string;
  let baseColor: string;
  if (photo) {
    // The photo covers the page under a dark veil; the veiled dominant color is the base.
    const k = photoShade(photo.color);
    baseColor = darken(photo.color, k);
    const veil = `rgba(0, 0, 0, ${k})`;
    background = `linear-gradient(${veil}, ${veil}), url("${photo.image}") center / cover no-repeat, ${baseColor}`;
  } else if (typeof custom === "string") {
    // A gradient background reads its first stop as the base color.
    baseColor = /#[0-9a-f]{6}/i.exec(custom)?.[0] ?? p.baseColor;
    background = custom;
  } else {
    baseColor = p.baseColor;
    background = p.background;
  }
  let text = theme.text ?? p.text;
  if (!theme.text && custom) text = readableTextOn(baseColor);
  const muted = theme.text || text !== p.text ? `color-mix(in srgb, ${text} 72%, ${baseColor})` : p.muted;
  const accent = theme.accent ?? (text !== p.text ? text : p.accent);
  const accentText = theme.accent || accent !== p.accent ? readableTextOn(accent) : p.accentText;
  const radius = BUTTON_SHAPES.find((s) => s.id === theme.buttonShape)?.radius ?? "14px";
  // While the template's own colors are in use, its button edge applies too.
  const edge = accent === p.accent && p.btnBorder ? p.btnBorder : accent;
  const button =
    theme.buttonFill === "outline"
      ? { background: "transparent", color: text, border: edge }
      : theme.buttonFill === "soft"
        ? { background: `color-mix(in srgb, ${accent} 14%, transparent)`, color: text, border: "transparent" }
        : { background: accent, color: accentText, border: edge };
  const font = FONTS.find((f) => f.id === theme.font) ?? FONTS[0];
  return { background, baseColor, text, muted, accent, radius, fontFamily: font.stack, fontScale: font.scale, isDark: luminance(baseColor) < 0.35, layout: p.layout ?? "classic", button };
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
/** An upload of ours: `/media/<key>`. */
export function isUploadedImageUrl(value: string): boolean {
  return MEDIA_IMAGE_URL.test(value) && !value.includes("..");
}
/** A stored image: an upload (`/media/<key>`) or an https image. */
export function isStoredImageUrl(value: string): boolean {
  return isUploadedImageUrl(value) || /^https:\/\/\S+$/i.test(value);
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

export const MAX_SERVICES = 20;
export const SERVICE_TITLE_MAX = 60;
export const SERVICE_PRICE_MAX = 20;
export const SERVICE_DESCRIPTION_MAX = 160;

export const serviceSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().max(SERVICE_TITLE_MAX, `Keep service titles under ${SERVICE_TITLE_MAX} characters`),
  price: z.string().max(SERVICE_PRICE_MAX, `Keep prices under ${SERVICE_PRICE_MAX} characters`),
  description: z.string().max(SERVICE_DESCRIPTION_MAX, `Keep descriptions under ${SERVICE_DESCRIPTION_MAX} characters`),
  /** "" = no "Book" button */
  url: z.string().max(URL_MAX).refine((v) => v === "" || isSafeLinkUrl(v), "Enter a valid web address"),
  imageUrl: z.string().max(URL_MAX).refine(isStoredImageUrl, "Use an uploaded image").nullable(),
  visible: z.boolean(),
});
export const servicesSchema = z.array(serviceSchema).max(MAX_SERVICES, `You've reached ${MAX_SERVICES} services`);

/** The services visitors see: shown on page and titled. */
export function shownServices<T extends { title: string; visible: boolean }>(services: readonly T[]): T[] {
  return services.filter((s) => s.visible && s.title.trim());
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
