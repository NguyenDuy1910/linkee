import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseInstagramMessages, parseInstagramWebhook, verifyMetaSignature } from "@/lib/social/instagram-webhook";

const fixture = (name: string) => readFileSync(path.join(__dirname, "fixtures", name), "utf8");
const sign = (body: string, secret: string) => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

describe("verifyMetaSignature", () => {
  const body = fixture("instagram-webhook-comments.json");
  const secrets = ["fb-test-secret"];

  it("accepts a signature from the Meta app secret", () => {
    expect(verifyMetaSignature(body, sign(body, "fb-test-secret"), secrets)).toBe(true);
  });

  it("accepts a signature from any configured secret", () => {
    expect(verifyMetaSignature(body, sign(body, "fb-test-secret"), ["other-secret", "fb-test-secret"])).toBe(true);
  });

  it("accepts uppercase hex", () => {
    expect(verifyMetaSignature(body, sign(body, "fb-test-secret").toUpperCase().replace("SHA256=", "sha256="), secrets)).toBe(true);
  });

  it("rejects a signature from an unknown secret", () => {
    expect(verifyMetaSignature(body, sign(body, "attacker"), secrets)).toBe(false);
  });

  it("rejects a tampered body", () => {
    expect(verifyMetaSignature(`${body} `, sign(body, "fb-test-secret"), secrets)).toBe(false);
  });

  it("rejects missing or malformed headers", () => {
    expect(verifyMetaSignature(body, null, secrets)).toBe(false);
    expect(verifyMetaSignature(body, "", secrets)).toBe(false);
    expect(verifyMetaSignature(body, "sha1=abc", secrets)).toBe(false);
    expect(verifyMetaSignature(body, "sha256=xyz", secrets)).toBe(false);
  });

  it("rejects everything when no secret is configured", () => {
    expect(verifyMetaSignature(body, sign(body, ""), [undefined, ""])).toBe(false);
  });
});

describe("parseInstagramWebhook", () => {
  it("normalizes standard comment changes, including thread replies", () => {
    const events = parseInstagramWebhook(JSON.parse(fixture("instagram-webhook-comments.json")));
    expect(events).toHaveLength(2);
    expect(events[0]).toEqual({
      igAccountId: "17841405822304914",
      field: "comments",
      commentId: "17865799348089039",
      text: "Love this glaze! Do you ship to Canada? 😍",
      fromId: "232323232",
      fromUsername: "maya.makes",
      mediaId: "18043912345678901",
      mediaProductType: "FEED",
      parentId: null,
      occurredAt: new Date(1762171200 * 1000),
    });
    expect(events[1].parentId).toBe("17865799348089039");
  });

  it("accepts live_comments", () => {
    const [event] = parseInstagramWebhook(JSON.parse(fixture("instagram-webhook-live-comments.json")));
    expect(event.field).toBe("live_comments");
    expect(event.mediaProductType).toBe("LIVE");
    expect(event.commentId).toBe("17999999999999123");
  });

  it("accepts the entry-level field/value shape and the comment_id alias", () => {
    const [event] = parseInstagramWebhook(JSON.parse(fixture("instagram-webhook-entry-level.json")));
    expect(event.commentId).toBe("17865799348089041");
    expect(event.mediaId).toBe("18043912345678902");
    expect(event.mediaProductType).toBeNull();
  });

  it("accepts Unified Login (Facebook Login for Business) objects: comment_id, optional text, ad media", () => {
    const events = parseInstagramWebhook(JSON.parse(fixture("instagram-webhook-facebook-login.json")));
    expect(events.map((e) => [e.field, e.commentId])).toEqual([
      ["comments", "17865799348089060"],
      ["comments", "17865799348089061"],
      ["live_comments", "17865799348089062"],
    ]);
    expect(events[0]).toEqual({
      igAccountId: "17841405822304914",
      field: "comments",
      commentId: "17865799348089060",
      text: "Is the blue one still available?",
      fromId: "232323232",
      fromUsername: "maya.makes",
      mediaId: "18043912345678906",
      mediaProductType: "FEED",
      parentId: null,
      occurredAt: new Date(1762171500 * 1000),
    });
    expect(events[1]).toMatchObject({ text: "", parentId: "17865799348089060", mediaId: "18043912345678907" });
  });

  it("accepts payloads wrapped in an array, as in Meta's samples", () => {
    const payload = JSON.parse(fixture("instagram-webhook-facebook-login.json"));
    expect(parseInstagramWebhook([payload])).toEqual(parseInstagramWebhook(payload));
  });

  it("ignores non-comment fields, incomplete comments and entries without an account id", () => {
    const events = parseInstagramWebhook(JSON.parse(fixture("instagram-webhook-mixed.json")));
    expect(events.map((e) => e.commentId)).toEqual(["17865799348089052"]);
  });

  it("ignores other webhook objects and garbage", () => {
    expect(parseInstagramWebhook({ object: "page", entry: [{ id: "1", changes: [] }] })).toEqual([]);
    expect(parseInstagramWebhook(null)).toEqual([]);
    expect(parseInstagramWebhook("nope")).toEqual([]);
    expect(parseInstagramWebhook({ entry: "x" })).toEqual([]);
  });

  it("falls back to receipt time when entry.time is missing", () => {
    const now = new Date("2026-11-03T10:00:00Z");
    const payload = JSON.parse(fixture("instagram-webhook-entry-level.json"));
    delete payload.entry[0].time;
    expect(parseInstagramWebhook(payload, now)[0].occurredAt).toEqual(now);
  });
});

describe("parseInstagramMessages", () => {
  it("keeps text DMs from people and drops echoes, attachments, deletions and reactions", () => {
    const events = parseInstagramMessages(JSON.parse(fixture("instagram-webhook-messages.json")));
    expect(events).toEqual([
      {
        igAccountId: "17841405822304914",
        senderId: "526700000000001",
        messageId: "aWdfZAG1faXRlbToxOklHTWVzc2FnZAUlEOjE3ODQx",
        text: "Yes please, send me the link!",
        sentAt: new Date(1762171299000),
      },
    ]);
  });

  it("ignores comment payloads, other objects and garbage", () => {
    expect(parseInstagramMessages(JSON.parse(fixture("instagram-webhook-comments.json")))).toEqual([]);
    expect(parseInstagramMessages({ object: "page", entry: [{ id: "1", messaging: [] }] })).toEqual([]);
    expect(parseInstagramMessages(null)).toEqual([]);
  });

  it("ignores messages the account sent to itself", () => {
    const payload = {
      object: "instagram",
      entry: [{ id: "42", time: 1762171300, messaging: [{ sender: { id: "42" }, recipient: { id: "42" }, message: { mid: "m1", text: "test", is_self: true } }] }],
    };
    expect(parseInstagramMessages(payload)).toEqual([]);
  });

  it("leaves message entries out of comment parsing", () => {
    expect(parseInstagramWebhook(JSON.parse(fixture("instagram-webhook-messages.json")))).toEqual([]);
  });
});
