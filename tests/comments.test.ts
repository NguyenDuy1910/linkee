import { describe, expect, it } from "vitest";
import { classify, dmRoute } from "@/lib/data/comment-rules";

describe("classify", () => {
  it("puts buying intent first, even when phrased as a question", () => {
    expect(classify("Is the moon jar still available??")).toBe("INTERESTED");
    expect(classify("price please! also do you make these in a bigger size?")).toBe("INTERESTED");
    expect(classify("Need this in my life. How do I order?")).toBe("INTERESTED");
  });

  it("recognises questions by a question mark or a question word", () => {
    expect(classify("What clay body do you use for these? The speckle is gorgeous")).toBe("QUESTIONS");
    expect(classify("when is the next wheel class")).toBe("QUESTIONS");
  });

  it("recognises feedback, then falls back to Other", () => {
    expect(classify("this glaze 😍😍")).toBe("FEEDBACK");
    expect(classify("The crack makes it more beautiful honestly")).toBe("FEEDBACK");
    expect(classify("Get 10K real followers fast 👉 boostgram.io 🚀🚀")).toBe("OTHER");
  });

  it("normalises case and spacing", () => {
    expect(classify("  HOW   MUCH  ")).toBe("INTERESTED");
  });
});

describe("dmRoute", () => {
  const now = new Date("2026-12-05T12:00:00Z");
  const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

  it("sends a Private Reply to the newest comment inside its 7 days", () => {
    const route = dmRoute({ comments: [{ id: "c1", at: ago(50) }, { id: "c2", at: ago(2) }], messages: [] }, now);
    expect(route).toEqual({ kind: "private", commentId: "c2" });
  });

  it("allows one Private Reply per comment, then falls back to older open comments", () => {
    const facts = {
      comments: [{ id: "c1", at: ago(50) }, { id: "c2", at: ago(2) }],
      messages: [{ direction: "OUT" as const, at: ago(1), replyToCommentId: "c2" }],
    };
    expect(dmRoute(facts, now)).toEqual({ kind: "private", commentId: "c1" });
    facts.messages.push({ direction: "OUT", at: ago(1), replyToCommentId: "c1" });
    expect(dmRoute(facts, now)).toBeNull();
  });

  it("refuses comments older than 7 days", () => {
    expect(dmRoute({ comments: [{ id: "c1", at: ago(24 * 7 + 1) }], messages: [] }, now)).toBeNull();
  });

  it("messages directly inside the 24 hours after the person wrote", () => {
    const facts = {
      comments: [{ id: "c1", at: ago(30) }],
      messages: [
        { direction: "OUT" as const, at: ago(29), replyToCommentId: "c1" },
        { direction: "IN" as const, at: ago(3), replyToCommentId: null },
      ],
    };
    expect(dmRoute(facts, now)).toEqual({ kind: "direct" });
    expect(dmRoute(facts, new Date(now.getTime() + 22 * 3_600_000))).toBeNull();
  });

  it("prefers a Private Reply to a comment newer than the person's last DM", () => {
    const facts = {
      comments: [{ id: "c1", at: ago(1) }],
      messages: [{ direction: "IN" as const, at: ago(5), replyToCommentId: null }],
    };
    expect(dmRoute(facts, now)).toEqual({ kind: "private", commentId: "c1" });
  });
});
