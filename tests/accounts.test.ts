import { describe, expect, it } from "vitest";
import { shortName, usernameCandidates, usernameShapeError } from "@/lib/data/account-rules";

describe("usernameShapeError", () => {
  it("explains shape problems in the order they can be fixed", () => {
    expect(usernameShapeError("")).toBe("Choose a username");
    expect(usernameShapeError("ab")).toBe("Use at least 3 characters");
    expect(usernameShapeError("a".repeat(31))).toBe("Use at most 30 characters");
    expect(usernameShapeError("my page")).toBe("Use letters, numbers, dots, dashes or underscores");
    expect(usernameShapeError(".maya")).toBe("Use letters, numbers, dots, dashes or underscores");
    expect(usernameShapeError("maya.makes")).toBeNull();
  });
});

describe("usernameCandidates", () => {
  it("builds candidates from a handle, email name or name", () => {
    expect(usernameCandidates("Alex.Cooks")[0]).toBe("alex.cooks");
    expect(usernameCandidates("jordan").slice(0, 3)).toEqual(["jordan", "jordan.studio", "jordan.bio"]);
    expect(usernameCandidates("Zoë")[0]).toBe("zoe");
    expect(usernameCandidates("a")[0]).toBe("apage");
    expect(usernameCandidates("")[0]).toBe("mypage");
  });

  it("only produces well-formed usernames", () => {
    for (const c of usernameCandidates("__Some Very Long Display Name With Spaces__")) expect(usernameShapeError(c)).toBeNull();
  });
});

describe("shortName", () => {
  it("keeps only the first two letters", () => {
    expect(shortName(" Jordan Park")).toBe("Jo");
  });
});
