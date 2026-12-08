import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BACKGROUND_GRADIENTS,
  BACKGROUND_SOLIDS,
  DEFAULT_THEME,
  FONTS,
  FONTS_SHOWN,
  NEW_PAGE_THEME,
  THEMES,
  THEMES_SHOWN,
  backgroundKind,
  bioPageInputSchema,
  checkLinkUrl,
  contrastRatio,
  displayUrl,
  isSafeLinkUrl,
  isTemplateLook,
  lookTheme,
  normalizeUrl,
  parseStoredSocialLinks,
  parseStoredTheme,
  resolveTheme,
  slugSchema,
  socialLinksSchema,
  suggestSlug,
  themeSchema,
  titleFromUrl,
} from "@/lib/bio";

describe("slugSchema", () => {
  it.each(["abc", "maya.rivers", "a_b-c", "x1y", "a".repeat(30), "123"])("accepts %s", (slug) => {
    expect(slugSchema.safeParse(slug).success).toBe(true);
  });

  it("lowercases and trims", () => {
    expect(slugSchema.parse("  MayaRivers ")).toBe("mayarivers");
  });

  it.each([
    ["ab", "too short"],
    ["a".repeat(31), "too long"],
    [".abc", "leading dot"],
    ["abc-", "trailing dash"],
    ["_abc", "leading underscore"],
    ["ab c", "space"],
    ["héllo", "non-ascii"],
    ["a/b/c", "slash"],
    ["dashboard", "reserved"],
    ["API", "reserved (case-insensitive)"],
    ["robots.txt", "reserved file"],
    ["favicon.ico", "reserved file"],
    ["_next", "reserved"],
  ])("rejects %s (%s)", (slug) => {
    expect(slugSchema.safeParse(slug).success).toBe(false);
  });

  it("reports a reserved-name message", () => {
    const result = slugSchema.safeParse("login");
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("That username is reserved");
  });

  it("does not treat prototype keys as reserved", () => {
    expect(slugSchema.safeParse("constructor").success).toBe(true);
  });
});

describe("suggestSlug", () => {
  it("derives a slug from an email local-part", () => {
    expect(suggestSlug("Maya.Rivers+ig")).toBe("maya.rivers");
    expect(suggestSlug("__jo--")).toBe("");
    expect(suggestSlug("go")).toBe("");
    expect(suggestSlug("support")).toBe("");
  });
});

describe("normalizeUrl", () => {
  it.each([
    ["example.com", "https://example.com/"],
    ["  example.com/shop?x=1  ", "https://example.com/shop?x=1"],
    ["http://example.com", "http://example.com/"],
    ["HTTPS://Example.com/Path", "https://example.com/Path"],
    ["//cdn.example.com/a", "https://cdn.example.com/a"],
    ["example.com:8080/x", "https://example.com:8080/x"],
    ["mailto:hello@example.com", "mailto:hello@example.com"],
    ["MAILTO:hello@example.com?subject=Hi", "mailto:hello@example.com?subject=Hi"],
    ["tel:+1 (555) 010-9999".replace(/ /g, ""), "tel:+15550109999"],
  ])("normalizes %s", (input, expected) => {
    expect(normalizeUrl(input)).toBe(expected);
  });

  it.each([
    "",
    "   ",
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "java\tscript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox",
    "file:///etc/passwd",
    "ftp://example.com",
    "hello",
    "mailto:not-an-email",
    "tel:abc",
    "https://",
    "example .com",
    `https://example.com/${"a".repeat(2100)}`,
  ])("rejects %j", (input) => {
    expect(normalizeUrl(input)).toBeNull();
  });

  it("only produces safe link URLs", () => {
    for (const input of ["example.com", "mailto:a@b.co", "tel:5551234"]) {
      expect(isSafeLinkUrl(normalizeUrl(input) ?? "")).toBe(true);
    }
    expect(isSafeLinkUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("social links", () => {
  it("normalizes urls and emails", () => {
    expect(
      socialLinksSchema.parse([
        { platform: "instagram", url: "instagram.com/maya" },
        { platform: "email", url: "maya@example.com" },
      ]),
    ).toEqual([
      { platform: "instagram", url: "https://instagram.com/maya" },
      { platform: "email", url: "mailto:maya@example.com" },
    ]);
  });

  it("rejects duplicates, unknown platforms, unsafe urls and too many icons", () => {
    expect(socialLinksSchema.safeParse([{ platform: "x", url: "x.com/a" }, { platform: "x", url: "x.com/b" }]).success).toBe(false);
    expect(socialLinksSchema.safeParse([{ platform: "myspace", url: "myspace.com" }]).success).toBe(false);
    expect(socialLinksSchema.safeParse([{ platform: "website", url: "javascript:alert(1)" }]).success).toBe(false);
    const many = Array.from({ length: 13 }, () => ({ platform: "website", url: "example.com" }));
    expect(socialLinksSchema.safeParse(many).success).toBe(false);
  });

  it("drops invalid stored entries", () => {
    expect(parseStoredSocialLinks([{ platform: "github", url: "https://github.com/a" }, { platform: "x", url: "javascript:1" }, 5])).toEqual([
      { platform: "github", url: "https://github.com/a" },
    ]);
    expect(parseStoredSocialLinks(null)).toEqual([]);
  });
});

describe("themes", () => {
  it("fills defaults", () => {
    expect(themeSchema.parse({})).toEqual(DEFAULT_THEME);
    expect(parseStoredTheme(null)).toEqual(DEFAULT_THEME);
    expect(parseStoredTheme({ preset: "nope" })).toEqual(DEFAULT_THEME);
    expect(parseStoredTheme({ preset: "noir", font: "space-mono" })).toEqual({ ...DEFAULT_THEME, preset: "noir", font: "space-mono" });
    // The illustrated templates are gone (the modern_templates migration moved stored pages off them).
    expect(parseStoredTheme({ preset: "midnight" })).toEqual(DEFAULT_THEME);
    // The 6 kinds are gone (the page_fonts migration moved stored pages off them).
    expect(parseStoredTheme({ font: "mono" })).toEqual(DEFAULT_THEME);
  });

  it("validates and lowercases hex overrides", () => {
    expect(themeSchema.parse({ accent: "#FF00AA" }).accent).toBe("#ff00aa");
    expect(themeSchema.safeParse({ background: "red" }).success).toBe(false);
    expect(themeSchema.safeParse({ background: "#fff" }).success).toBe(false);
  });

  it("resolves templates to concrete CSS", () => {
    const resolved = resolveTheme({ ...DEFAULT_THEME, preset: "dusk", buttonShape: "pill", font: "fraunces" });
    expect(resolved.background).toContain("linear-gradient");
    expect(resolved.isDark).toBe(true);
    expect(resolved.radius).toBe("9999px");
    expect(resolved.fontFamily).toContain("--font-page-fraunces");
    expect(resolved.layout).toBe("classic");
    expect(resolveTheme(lookTheme("cover")).layout).toBe("cover");
  });

  it("Photo shows its sample photo until a Background image replaces it", () => {
    const sample = resolveTheme(lookTheme("photo"));
    expect(sample.background).toContain('url("/templates/photo.jpg")');
    const image = "/media/ab/0123456789abcdef0123456789abcdef.jpg";
    const own = resolveTheme({ ...lookTheme("photo"), background: { image, color: "#203040" } });
    expect(own.background).toContain(image);
    expect(own.background).not.toContain("/templates/");
  });

  it("a custom background replaces the template's", () => {
    const resolved = resolveTheme({ ...lookTheme("linen"), background: "#18181b" });
    expect(resolved.background).toBe("#18181b");
    expect(themeSchema.safeParse({ background: BACKGROUND_GRADIENTS[7] }).success).toBe(true);
    expect(themeSchema.safeParse({ background: "linear-gradient(160deg, #434343 0%, #000000 100%)" }).success).toBe(false);
    expect(themeSchema.safeParse({ background: "url(javascript:x)" }).success).toBe(false);
  });

  it("picking a template brings its font, corners and button style", () => {
    expect(lookTheme("cobalt")).toEqual({ preset: "cobalt", font: "space-grotesk", buttonShape: "rounded", buttonFill: "solid" });
    expect(lookTheme("nope").preset).toBe("minimal");
    expect(resolveTheme(lookTheme("noir")).button.border).toBe("rgba(245, 245, 244, 0.4)");
  });

  it("applies button fills", () => {
    const outline = resolveTheme({ ...DEFAULT_THEME, buttonFill: "outline" });
    expect(outline.button.background).toBe("transparent");
    const soft = resolveTheme({ ...DEFAULT_THEME, buttonFill: "soft" });
    expect(soft.button.background).toContain("color-mix");
  });

  it("keeps text readable on custom colors", () => {
    const dark = resolveTheme({ ...DEFAULT_THEME, background: "#101010" });
    expect(contrastRatio(dark.text, "#101010")).toBeGreaterThanOrEqual(4.5);
    const accent = resolveTheme({ ...DEFAULT_THEME, accent: "#ffe066" });
    expect(contrastRatio(accent.button.color, "#ffe066")).toBeGreaterThanOrEqual(4.5);
  });

  it("button Color: readable label on any color, edge and soft fill follow it", () => {
    const colors = ["#111111", "#ffffff", "#777777", "#808080", "#767676", "#ff0000", "#00ff00", "#0000ff", "#e07a5f", "#5b45c9", "#ffe066", "#3b2f24"];
    for (const accent of colors) {
      for (const base of [DEFAULT_THEME, { ...DEFAULT_THEME, background: "#1c1c1e" as const }]) {
        const solid = resolveTheme({ ...base, accent });
        expect(solid.accent, accent).toBe(accent);
        expect(solid.button.background, accent).toBe(accent);
        expect(contrastRatio(solid.button.color, accent), accent).toBeGreaterThanOrEqual(4.5);
        expect(resolveTheme({ ...base, accent, buttonFill: "outline" }).button.border, accent).toBe(accent);
        expect(resolveTheme({ ...base, accent, buttonFill: "soft" }).button.background, accent).toContain(accent);
      }
    }
    // Picking a template brings its own button color back.
    expect(lookTheme("minimal").accent).toBeUndefined();
  });

  it("every solid and gradient swatch keeps the page text readable", () => {
    expect(BACKGROUND_SOLIDS).toHaveLength(32);
    expect(new Set(BACKGROUND_SOLIDS).size).toBe(32);
    expect(new Set(BACKGROUND_GRADIENTS).size).toBe(16);
    for (const background of [...BACKGROUND_SOLIDS, ...BACKGROUND_GRADIENTS]) {
      const t = resolveTheme({ ...DEFAULT_THEME, background });
      for (const stop of background.match(/#[0-9a-f]{6}/gi) ?? []) expect(contrastRatio(t.text, stop), background).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("an image background: uploads only, cover under a dark veil, light readable text", () => {
    const image = "/media/ab/0123456789abcdef0123456789abcdef.jpg";
    expect(themeSchema.parse({ background: { image, color: "#AABBCC" } }).background).toEqual({ image, color: "#aabbcc" });
    expect(themeSchema.safeParse({ background: { image: "https://example.com/a.jpg", color: "#aabbcc" } }).success).toBe(false);
    expect(themeSchema.safeParse({ background: { image: "/media/../x.jpg", color: "#aabbcc" } }).success).toBe(false);
    expect(themeSchema.safeParse({ background: { image } }).success).toBe(false);
    expect(backgroundKind({ image, color: "#aabbcc" })).toBe("image");
    expect(backgroundKind(BACKGROUND_GRADIENTS[0])).toBe("gradient");
    expect(backgroundKind("#ffffff")).toBe("solid");
    expect(backgroundKind(undefined)).toBeNull();

    const dark = resolveTheme({ ...DEFAULT_THEME, background: { image, color: "#203040" } });
    expect(dark.background).toBe(`linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.35)), url("${image}") center / cover no-repeat, ${dark.baseColor}`);
    for (const color of ["#ffffff", "#f3ece1", "#ffe066", "#808080", "#203040", "#000000"]) {
      const t = resolveTheme({ ...DEFAULT_THEME, background: { image, color } });
      expect(t.text, color).toBe("#ffffff");
      expect(t.isDark, color).toBe(true);
      expect(contrastRatio(t.text, t.baseColor), color).toBeGreaterThanOrEqual(4.5);
      // Buttons turn light too, with a readable label; a chosen Color still applies.
      expect(t.button.background, color).toBe("#ffffff");
      expect(contrastRatio(t.button.color, t.button.background), color).toBeGreaterThanOrEqual(4.5);
      const colored = resolveTheme({ ...DEFAULT_THEME, background: { image, color }, accent: "#d63f7a" });
      expect(contrastRatio(colored.button.color, "#d63f7a"), color).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("fonts: one id per Google family, the picker's first 8 as planned", () => {
    const ids = FONTS.map((f) => f.id);
    expect(ids).toHaveLength(24);
    expect(new Set(ids).size).toBe(24);
    expect(ids.slice(0, FONTS_SHOWN)).toEqual(["inter", "dm-sans", "plus-jakarta-sans", "fraunces", "playfair-display", "space-grotesk", "syne", "caveat"]);
    for (const f of FONTS) expect(f.stack).toContain(`var(--font-page-${f.id})`);
    for (const { id, font } of THEMES) expect(ids, id).toContain(font);
  });

  it("every template has readable text and buttons", () => {
    expect(THEMES).toHaveLength(20);
    // The picker shows these first (feedback v3); a new page starts on the first.
    expect(THEMES.slice(0, THEMES_SHOWN).map((t) => t.id)).toEqual(["cover", "portrait", "photo", "alpine", "night", "dusk"]);
    expect(NEW_PAGE_THEME.preset).toBe("cover");
    for (const { id } of THEMES) {
      const t = resolveTheme(lookTheme(id));
      expect(contrastRatio(t.text, t.baseColor), id).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.muted, t.baseColor), id).toBeGreaterThanOrEqual(4.5);
      // Solid buttons: label on the button color; outline and soft buttons: label on the page.
      const under = t.button.background.startsWith("#") ? t.button.background : t.baseColor;
      expect(contrastRatio(t.button.color, under), id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("knows when a page is exactly its template's look (re-picking it then has nothing to reset)", () => {
    expect(isTemplateLook(lookTheme("night"))).toBe(true);
    expect(isTemplateLook({ ...lookTheme("night"), font: "inter" })).toBe(false);
    expect(isTemplateLook({ ...lookTheme("night"), background: "#ffffff" })).toBe(false);
    expect(isTemplateLook({ ...lookTheme("night"), accent: "#d63f7a" })).toBe(false);
  });
});

describe("modern_templates migration", () => {
  const sql = readFileSync(path.resolve(__dirname, "../prisma/migrations/20261207110000_modern_templates/migration.sql"), "utf8");
  const map = Object.fromEntries([...(/INSERT INTO "_template_map"[^;]*;/.exec(sql)?.[0] ?? "").matchAll(/\('([^']+)', '([^']+)'\)/g)].map((m) => [m[1], m[2]]));

  it("moves every old template to a current one", () => {
    expect(map).toEqual({ minimal: "minimal", pop: "minimal", midnight: "noir", sunset: "clay", forest: "sage", lavender: "dusk", sand: "linen", terrazzo: "linen", ocean: "cobalt", bloom: "blush" });
    for (const preset of Object.values(map)) expect(themeSchema.safeParse({ preset }).success, preset).toBe(true);
  });

  it("rewrites only the preset, live and draft", () => {
    expect(sql).toMatch(/SET "theme" = jsonb_set\(p\."theme", '\{preset\}'/);
    expect(sql).toMatch(/SET "draft" = jsonb_set\(p\."draft", '\{theme,preset\}'/);
  });
});

describe("page_fonts migration", () => {
  const sql = readFileSync(path.resolve(__dirname, "../prisma/migrations/20261207100000_page_fonts/migration.sql"), "utf8");
  const pairs = (table: string) => {
    const values = new RegExp(`INSERT INTO "${table}"[^;]*;`).exec(sql)?.[0] ?? "";
    return Object.fromEntries([...values.matchAll(/\('([^']+)', '([^']+)'\)/g)].map((m) => [m[1], m[2]]));
  };

  it("moves every old font kind to its family", () => {
    expect(pairs("_font_map")).toEqual({ sans: "inter", serif: "fraunces", mono: "space-mono", rounded: "nunito", display: "bricolage-grotesque", script: "caveat" });
    for (const font of Object.values(pairs("_font_map"))) expect(themeSchema.safeParse({ font }).success, font).toBe(true);
  });

  it("moves every old gradient to a current one", () => {
    const map = pairs("_gradient_map");
    expect(Object.keys(map)).toEqual([
      "linear-gradient(160deg, #ffb88c 0%, #de6fa1 100%)",
      "linear-gradient(180deg, #f3efff 0%, #e6defc 100%)",
      "linear-gradient(160deg, #a1c4fd 0%, #c2e9fb 100%)",
      "linear-gradient(160deg, #d4fc79 0%, #96e6a1 100%)",
      "linear-gradient(160deg, #f6d365 0%, #fda085 100%)",
      "linear-gradient(160deg, #fbc2eb 0%, #a6c1ee 100%)",
      "linear-gradient(180deg, #0b1020 0%, #151b33 100%)",
      "linear-gradient(160deg, #434343 0%, #000000 100%)",
    ]);
    for (const to of Object.values(map)) expect(BACKGROUND_GRADIENTS).toContain(to);
  });

  it("rewrites live and draft themes", () => {
    expect(sql).toMatch(/SET "theme" = jsonb_set\(p\."theme", '\{font\}'/);
    expect(sql).toMatch(/SET "draft" = jsonb_set\(p\."draft", '\{theme,font\}'/);
    expect(sql).toMatch(/SET "theme" = jsonb_set\(p\."theme", '\{background\}'/);
    expect(sql).toMatch(/SET "draft" = jsonb_set\(p\."draft", '\{theme,background\}'/);
  });
});

describe("link entry", () => {
  it("checks typed URLs with inline errors", () => {
    expect(checkLinkUrl("")).toEqual({ error: "Add a URL" });
    expect(checkLinkUrl("nope")).toEqual({ error: "Enter a full address, like yoursite.com" });
    expect(checkLinkUrl("hello@x")).toEqual({ error: "That email doesn't look right" });
    expect(checkLinkUrl("hello@maya.studio")).toEqual({ url: "mailto:hello@maya.studio" });
    expect(checkLinkUrl("maya.studio/shop")).toEqual({ url: "https://maya.studio/shop" });
  });

  it("titles and displays pasted links", () => {
    expect(titleFromUrl("https://www.youtube.com/watch?v=1")).toBe("YouTube");
    expect(titleFromUrl("https://mayarivers.studio/shop")).toBe("Mayarivers");
    expect(displayUrl("https://maya.studio/")).toBe("maya.studio");
  });
});

const validPage = {
  slug: "maya",
  published: true,
  displayName: "Maya",
  bio: "",
  avatarMediaId: null,
  theme: DEFAULT_THEME,
  socialLinks: [],
  links: [{ title: "Shop", url: "example.com", isActive: true }],
};

describe("bioPageInputSchema", () => {
  it("accepts a valid payload and normalizes link urls", () => {
    const parsed = bioPageInputSchema.parse(validPage);
    expect(parsed.links[0].url).toBe("https://example.com/");
  });

  it("enforces limits", () => {
    const tooLong = (field: string, value: unknown) => bioPageInputSchema.safeParse({ ...validPage, [field]: value }).success;
    expect(tooLong("displayName", "a".repeat(61))).toBe(false);
    expect(tooLong("displayName", "a".repeat(60))).toBe(true);
    expect(tooLong("displayName", "   ")).toBe(false);
    expect(tooLong("bio", "a".repeat(161))).toBe(false);
    expect(tooLong("bio", "a".repeat(160))).toBe(true);
    expect(tooLong("links", Array.from({ length: 51 }, () => validPage.links[0]))).toBe(false);
    expect(tooLong("links", Array.from({ length: 50 }, () => validPage.links[0]))).toBe(true);
    expect(tooLong("links", [{ title: "a".repeat(81), url: "example.com", isActive: true }])).toBe(false);
    expect(tooLong("links", [{ title: "", url: "example.com", isActive: true }])).toBe(false);
    expect(tooLong("links", [{ title: "Bad", url: "javascript:alert(1)", isActive: true }])).toBe(false);
  });

  it("reports link errors by index", () => {
    const result = bioPageInputSchema.safeParse({
      ...validPage,
      links: [validPage.links[0], { title: "Bad", url: "javascript:alert(1)", isActive: true }],
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path.join("."))).toContain("links.1.url");
  });
});
