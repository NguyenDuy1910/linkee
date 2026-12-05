import { describe, expect, it } from "vitest";
import { dmWithLink, hasKeyword, normalizeKeyword, pickAutomation, type AutomationScope } from "@/lib/data/automation-rules";

describe("hasKeyword", () => {
  it.each([
    ["price?", "PRICE"],
    ["Price!", "PRICE"],
    ["what's the PRICE", "PRICE"],
    ["how much (price)", "PRICE"],
    ["ｐｒｉｃｅ", "PRICE"],
    ["clase de cerámica: CLASE", "CLASE"],
  ])("matches %s for %s", (text, kw) => expect(hasKeyword(text, kw)).toBe(true));

  it.each([
    ["priceless", "PRICE"],
    ["overprice", "PRICE"],
    ["price_tag", "PRICE"],
    ["classes", "CLASS"],
    ["", "PRICE"],
  ])("does not match %s for %s", (text, kw) => expect(hasKeyword(text, kw)).toBe(false));

  it("treats regex characters in keywords literally", () => expect(hasKeyword("a.b", "A+B")).toBe(false));
});

describe("normalizeKeyword", () => {
  it("upper-cases and drops a leading #", () => expect(normalizeKeyword(" #price ")).toEqual({ keyword: "PRICE" }));
  it("rejects more than one word", () => expect(normalizeKeyword("two words")).toHaveProperty("error"));
  it("ignores empty input", () => expect(normalizeKeyword("  ")).toBeNull());
});

const day = (d: number) => new Date(Date.UTC(2026, 11, d));
const auto = (over: Partial<AutomationScope>): AutomationScope => ({
  id: "a",
  on: true,
  keywords: ["PRICE"],
  anyPost: true,
  postIds: [],
  createdAt: day(1),
  ...over,
});

describe("pickAutomation", () => {
  const comment = { postId: "p1", text: "price please?", at: day(5) };

  it("matches an on automation by whole-word keyword", () => {
    expect(pickAutomation([auto({ id: "a1" })], comment)?.id).toBe("a1");
    expect(pickAutomation([auto({ id: "a1" })], { ...comment, text: "priceless" })).toBeNull();
  });

  it("respects the post scope and the on switch", () => {
    expect(pickAutomation([auto({ anyPost: false, postIds: ["p2"] })], comment)).toBeNull();
    expect(pickAutomation([auto({ anyPost: false, postIds: ["p1"] })], comment)).not.toBeNull();
    expect(pickAutomation([auto({ on: false })], comment)).toBeNull();
  });

  it("never answers comments older than the automation", () => {
    expect(pickAutomation([auto({ createdAt: day(6) })], comment)).toBeNull();
  });

  it("answers with one automation: the oldest match", () => {
    const list = [auto({ id: "new", createdAt: day(3), keywords: ["PLEASE"] }), auto({ id: "old", createdAt: day(2) })];
    expect(pickAutomation(list, comment)?.id).toBe("old");
  });
});

describe("dmWithLink", () => {
  it("puts the link on its own line after the message", () => {
    expect(dmWithLink(" Here you go! ", { title: "Shop", url: "https://linkee.bio/go/a/x" })).toBe("Here you go!\n\nShop: https://linkee.bio/go/a/x");
    expect(dmWithLink("Thanks!", null)).toBe("Thanks!");
  });
});
