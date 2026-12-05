import { SLUG_MAX, SLUG_MIN } from "@/lib/bio";

/** Pure account rules (no database): field checks shared by sign up, onboarding and Settings. */

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/;
export const PASSWORD_MIN = 8;
/** scrypt input cap: longer passwords only cost CPU. */
export const PASSWORD_MAX = 200;

export const normalizeUsername = (raw: string) => raw.trim().toLowerCase();
export const normalizeEmail = (raw: string) => raw.trim().toLowerCase();

/** Shape problems only (no availability), in the order the user can fix them. */
export function usernameShapeError(username: string): string | null {
  if (!username) return "Choose a username";
  if (username.length < SLUG_MIN) return `Use at least ${SLUG_MIN} characters`;
  if (username.length > SLUG_MAX) return `Use at most ${SLUG_MAX} characters`;
  if (!USERNAME_PATTERN.test(username)) return "Use letters, numbers, dots, dashes or underscores";
  return null;
}

/** Usernames to try, in order, built from an @handle, an email name or a name. */
export function usernameCandidates(raw: string): string[] {
  const trimEdges = (s: string) => s.replace(/^[._-]+|[._-]+$/g, "");
  const base = trimEdges(
    raw
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9_.-]/g, ""),
  );
  const stem = base.length >= SLUG_MIN ? base : `${base || "my"}page`;
  // Every candidate fits SLUG_MAX: the stem is shortened to make room for its suffix.
  const withSuffix = (suffix: string) => `${trimEdges(stem.slice(0, SLUG_MAX - suffix.length))}${suffix}`;
  return [withSuffix(""), withSuffix(".studio"), withSuffix(".bio"), ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => withSuffix(String(n)))];
}

/** Referrals only reveal the first two letters of a referred person's name ("Jordan Park" → "Jo"). */
export function shortName(name: string): string {
  return name.trim().slice(0, 2);
}
