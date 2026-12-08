import { describe, expect, it } from "vitest";
import { MAX_SERVICES, SERVICE_DESCRIPTION_MAX, SERVICE_PRICE_MAX, SERVICE_TITLE_MAX, servicesSchema, shownServices } from "@/lib/bio";
import type { PageService } from "@/lib/data/types";

const service = (patch: Partial<PageService> = {}): PageService => ({
  id: "s1",
  title: "1:1 coaching",
  price: "$80",
  description: "",
  url: "",
  imageUrl: null,
  visible: true,
  ...patch,
});

describe("services a visitor sees (and whether the Services tab shows)", () => {
  it("drops hidden and untitled services, keeping order", () => {
    const list = [service({ id: "a" }), service({ id: "b", visible: false }), service({ id: "c", title: "  " }), service({ id: "d", title: "Shoot" })];
    expect(shownServices(list).map((s) => s.id)).toEqual(["a", "d"]);
  });

  it("leaves nothing (so no tab) when every service is hidden or untitled", () => {
    expect(shownServices([service({ visible: false }), service({ id: "b", title: "" })])).toEqual([]);
  });
});

describe("service limits", () => {
  it("limits services to 20 and each field to its length", () => {
    expect(servicesSchema.safeParse(Array.from({ length: MAX_SERVICES }, (_, i) => service({ id: `s${i}` }))).success).toBe(true);
    expect(servicesSchema.safeParse(Array.from({ length: MAX_SERVICES + 1 }, (_, i) => service({ id: `s${i}` }))).success).toBe(false);
    expect(servicesSchema.safeParse([service({ title: "x".repeat(SERVICE_TITLE_MAX) })]).success).toBe(true);
    expect(servicesSchema.safeParse([service({ title: "x".repeat(SERVICE_TITLE_MAX + 1) })]).success).toBe(false);
    expect(servicesSchema.safeParse([service({ price: "x".repeat(SERVICE_PRICE_MAX + 1) })]).success).toBe(false);
    expect(servicesSchema.safeParse([service({ description: "x".repeat(SERVICE_DESCRIPTION_MAX + 1) })]).success).toBe(false);
  });

  it("only takes safe links and uploaded/https images; free-text prices", () => {
    expect(servicesSchema.safeParse([service({ url: "https://cal.com/maya", imageUrl: "/media/abc/img.jpg", price: "From $120" })]).success).toBe(true);
    expect(servicesSchema.safeParse([service({ url: "javascript:alert(1)" })]).success).toBe(false);
    expect(servicesSchema.safeParse([service({ imageUrl: "http://example.com/a.jpg" })]).success).toBe(false);
  });

  it("reads drafts saved before services existed as no services", () => {
    expect(servicesSchema.default([]).parse(undefined)).toEqual([]);
  });
});
