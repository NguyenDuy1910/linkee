import { describe, expect, it } from "vitest";
import {
  HIGHLIGHT_LABEL_MAX,
  HIGHLIGHT_VALUE_MAX,
  MAX_HIGHLIGHTS,
  MAX_OFFERS,
  OFFER_CODE_MAX,
  OFFER_DESCRIPTION_MAX,
  OFFER_TITLE_MAX,
  formatOfferDay,
  highlightsSchema,
  isCalendarDay,
  isOfferExpired,
  offersSchema,
  shownHighlights,
  shownOffers,
} from "@/lib/bio";
import type { PageOffer } from "@/lib/data/types";

const offer = (patch: Partial<PageOffer> = {}): PageOffer => ({
  id: "o1",
  title: "20% off",
  description: "",
  code: "",
  url: "",
  imageUrl: null,
  expiresAt: null,
  visible: true,
  ...patch,
});

describe("offer end day (UTC)", () => {
  it("shows through the whole end day and hides once it is over", () => {
    const o = offer({ expiresAt: "2026-12-31" });
    expect(isOfferExpired(o, new Date("2026-12-31T00:00:00.000Z"))).toBe(false);
    expect(isOfferExpired(o, new Date("2026-12-31T23:59:59.999Z"))).toBe(false);
    expect(isOfferExpired(o, new Date("2027-01-01T00:00:00.000Z"))).toBe(true);
  });

  it("reads the day in UTC, not the visitor's time zone", () => {
    // 2027-01-01 01:00 in UTC+2 is still Dec 31 23:00 UTC: the offer still shows.
    expect(isOfferExpired(offer({ expiresAt: "2026-12-31" }), new Date("2027-01-01T01:00:00+02:00"))).toBe(false);
    // Dec 31 20:00 in UTC-5 is Jan 1 01:00 UTC: over.
    expect(isOfferExpired(offer({ expiresAt: "2026-12-31" }), new Date("2026-12-31T20:00:00-05:00"))).toBe(true);
  });

  it("never ends without an end day", () => {
    expect(isOfferExpired(offer(), new Date("2099-01-01T00:00:00Z"))).toBe(false);
  });

  it("formats the end day in UTC, with the year only when it isn't this year", () => {
    const now = new Date("2026-06-01T00:00:00Z");
    expect(formatOfferDay("2026-12-31", now)).toBe("Dec 31");
    expect(formatOfferDay("2027-01-05", now)).toBe("Jan 5, 2027");
  });
});

describe("offers a visitor sees (and whether the Links | Offers switch shows)", () => {
  const now = new Date("2026-12-06T12:00:00Z");

  it("drops hidden, untitled and ended offers, keeping order", () => {
    const list = [
      offer({ id: "a" }),
      offer({ id: "hidden", visible: false }),
      offer({ id: "untitled", title: "   " }),
      offer({ id: "ended", expiresAt: "2026-12-05" }),
      offer({ id: "today", expiresAt: "2026-12-06" }),
    ];
    expect(shownOffers(list, now).map((o) => o.id)).toEqual(["a", "today"]);
  });

  it("leaves nothing (so no switch) when every offer is hidden or ended", () => {
    expect(shownOffers([offer({ visible: false }), offer({ id: "b", expiresAt: "2026-01-01" })], now)).toHaveLength(0);
    expect(shownOffers([], now)).toHaveLength(0);
  });
});

describe("content limits", () => {
  it("accepts up to 3 highlights within the length limits", () => {
    const h = { value: "x".repeat(HIGHLIGHT_VALUE_MAX), label: "y".repeat(HIGHLIGHT_LABEL_MAX) };
    expect(highlightsSchema.safeParse(Array(MAX_HIGHLIGHTS).fill(h)).success).toBe(true);
    expect(highlightsSchema.safeParse(Array(MAX_HIGHLIGHTS + 1).fill(h)).success).toBe(false);
    expect(highlightsSchema.safeParse([{ ...h, value: "x".repeat(HIGHLIGHT_VALUE_MAX + 1) }]).success).toBe(false);
    expect(highlightsSchema.safeParse([{ ...h, label: "y".repeat(HIGHLIGHT_LABEL_MAX + 1) }]).success).toBe(false);
  });

  it("shows only highlights with something typed in", () => {
    expect(shownHighlights([{ value: "", label: " " }, { value: "Level 7", label: "Google Reviews" }])).toEqual([{ value: "Level 7", label: "Google Reviews" }]);
  });

  it("limits offers to 20 and each field to its length", () => {
    const full = offer({
      title: "t".repeat(OFFER_TITLE_MAX),
      description: "d".repeat(OFFER_DESCRIPTION_MAX),
      code: "C".repeat(OFFER_CODE_MAX),
      url: "https://example.com/deal",
      imageUrl: "/media/abc123",
      expiresAt: "2026-12-31",
    });
    expect(offersSchema.safeParse([full]).success).toBe(true);
    expect(offersSchema.safeParse(Array.from({ length: MAX_OFFERS }, (_, i) => offer({ id: `o${i}` }))).success).toBe(true);
    expect(offersSchema.safeParse(Array.from({ length: MAX_OFFERS + 1 }, (_, i) => offer({ id: `o${i}` }))).success).toBe(false);
    expect(offersSchema.safeParse([{ ...full, title: "t".repeat(OFFER_TITLE_MAX + 1) }]).success).toBe(false);
    expect(offersSchema.safeParse([{ ...full, description: "d".repeat(OFFER_DESCRIPTION_MAX + 1) }]).success).toBe(false);
    expect(offersSchema.safeParse([{ ...full, code: "C".repeat(OFFER_CODE_MAX + 1) }]).success).toBe(false);
  });

  it("only takes safe links, uploaded/https images and real days", () => {
    expect(offersSchema.safeParse([offer({ url: "javascript:alert(1)" })]).success).toBe(false);
    expect(offersSchema.safeParse([offer({ url: "" })]).success).toBe(true);
    expect(offersSchema.safeParse([offer({ imageUrl: "/media/../secret" })]).success).toBe(false);
    expect(offersSchema.safeParse([offer({ imageUrl: "http://example.com/a.jpg" })]).success).toBe(false);
    expect(offersSchema.safeParse([offer({ expiresAt: "2026-02-30" })]).success).toBe(false);
    expect(isCalendarDay("2028-02-29")).toBe(true);
    expect(isCalendarDay("2026-13-01")).toBe(false);
  });
});
