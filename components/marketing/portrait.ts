const PALETTE = ["#6d5bd0", "#d0644a", "#3a8f6e", "#c08a1e", "#3f7fd0", "#b0507e", "#4b8a9a", "#7c6f5c"];

/** A generated portrait (SVG data URI) whose shirt colour follows `name`: avatars of the landing examples. */
export function portrait(name: string): string {
  const color = PALETTE[[...(name || "x")].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];
  return (
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#e9e2d7"/><circle cx="100" cy="86" r="34" fill="#e2bf9c"/><path d="M64 80c2-26 22-40 40-38s34 14 34 36c-12-10-24-14-38-14s-26 6-36 16z" fill="#3f2f26"/><path d="M38 200c6-44 32-66 62-66s56 22 62 66z" fill="${color}"/></svg>`,
    )
  );
}

/** The landing's main example creator (a marketing illustration, not an account). */
export const AVATAR_MAYA =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#d9c7ae"/><circle cx="100" cy="82" r="38" fill="#7a5b44"/><circle cx="100" cy="88" r="30" fill="#e7c9a9"/><path d="M62 78c4-30 30-44 52-38 22 6 30 26 26 42-10-14-30-20-44-18-14 2-26 8-34 14z" fill="#5a3f2e"/><path d="M40 200c6-46 34-68 60-68s54 22 60 68z" fill="#8a9a7b"/></svg>`,
  );
