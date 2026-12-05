/**
 * Domain types for the data layer (`lib/data`). The UI only sees these shapes, never Prisma
 * models; `lib/data/*` maps the database (Prisma), Meta and OpenAI onto them.
 *
 * Everything here is plain JSON (ISO date strings, no class instances) so it can cross the
 * server → client boundary as props or server action results.
 */
import type { SocialLink, Theme } from "@/lib/bio";

export type Plan = "FREE" | "PRO";
export type Provider = "INSTAGRAM" | "FACEBOOK";

// ───────────────────────────── Account ─────────────────────────────

export interface User {
  id: string;
  email: string;
  name: string;
  plan: Plan;
  /** How the account was created; the onboarding Profile step uses it for its "Filled in from…" note. */
  signUpMethod: "EMAIL" | "GOOGLE" | "INSTAGRAM";
  /** Username of the creator whose referral link or "Get yours like …" badge brought this user. */
  referredBy: string | null;
  /** False until onboarding is finished or skipped. */
  onboarded: boolean;
  /** True once, right after onboarding: My Page shows "Your page is live…". */
  showWelcome: boolean;
  /** Can open /admin. */
  isAdmin: boolean;
  createdAt: string;
}

// ───────────────────────────── My Page ─────────────────────────────

export interface PageLink {
  id: string;
  title: string;
  url: string;
  /** "Show on page" */
  visible: boolean;
}

/** Everything a visitor sees. My Page edits a draft copy; Publish copies it to `live`. */
export interface PageContent {
  displayName: string;
  bio: string;
  /** `/media/<key>` (an upload) or an https URL; null = initials */
  avatarUrl: string | null;
  theme: Theme;
  socials: SocialLink[];
  links: PageLink[];
}

export interface Page {
  userId: string;
  /** Username: linkee.bio/<username> */
  username: string;
  /** "Public page" switch in Settings › Account */
  isPublic: boolean;
  live: PageContent;
  /** Null when nothing is unpublished. */
  draft: PageContent | null;
  updatedAt: string;
}

// ───────────────────────────── Connections ─────────────────────────────

export interface Connection {
  id: string;
  userId: string;
  provider: Provider;
  /** Instagram: "@handle" without @. Facebook: Page name. */
  name: string;
  /** Instagram handle (no @) or null for Facebook Pages. */
  handle: string | null;
  avatarUrl: string | null;
  status: "CONNECTED" | "NEEDS_RECONNECT";
  connectedAt: string;
}

// ───────────────────────────── Posts (New post + post heads in Comments) ─────────────────────────────

export interface MediaItem {
  id: string;
  kind: "IMAGE" | "VIDEO";
  /** `/media/<key>` for uploads; Instagram's cover image for posts made outside Linkee */
  url: string;
  name: string;
  width: number;
  height: number;
  sizeBytes: number;
}

export type TargetStatus = "PENDING" | "PUBLISHING" | "PUBLISHED" | "FAILED" | "UNCONFIRMED";

export interface PostTarget {
  connectionId: string;
  provider: Provider;
  accountName: string;
  status: TargetStatus;
  error: string | null;
  publishedAt: string | null;
}

export interface Post {
  id: string;
  userId: string;
  caption: string;
  media: MediaItem[];
  targets: PostTarget[];
  createdAt: string;
}

/** New post autosave (one per user). */
export interface PostDraft {
  destinations: string[];
  caption: string;
  media: MediaItem[];
  savedAt: string | null;
}

// ───────────────────────────── Comments ─────────────────────────────

/** Intent labels: tabs and chips use the same words. */
export type Category = "INTERESTED" | "QUESTIONS" | "FEEDBACK" | "OTHER";

/** Attention: Waiting needs the creator; the other three are answered. */
export type ConvoStatus = "WAITING" | "REPLIED" | "SENT_DM" | "SKIPPED";

/** Who wrote a sent reply / DM; shown as a label under it. */
export type SentBy = "YOU" | "AI_DRAFT" | "AUTO_REPLY" | "AUTOMATION";

export type ConvoEvent =
  | { id: string; type: "COMMENT"; text: string; at: string }
  | { id: string; type: "DM_IN"; text: string; at: string }
  | { id: string; type: "REPLY"; text: string; at: string; by: SentBy }
  | { id: string; type: "DM_OUT"; text: string; at: string; by: SentBy; link: { title: string; url: string } | null };

export interface ReplyDraft {
  text: string;
  /** True while the text is an unedited AI draft. */
  fromAi: boolean;
}

/** One person on one post: their comments and DMs, and your replies, nested. */
export interface Convo {
  id: string;
  userId: string;
  postId: string;
  person: string;
  /** False when Instagram doesn't allow a DM to this person: no DM button. */
  dmAllowed: boolean;
  category: Category;
  /** True when the creator corrected the category ("by you"). */
  categoryByYou: boolean;
  status: ConvoStatus;
  unread: boolean;
  events: ConvoEvent[];
  /** The reply box's words, sent with Post or DM. */
  draft: ReplyDraft | null;
}

// ───────────────────────────── Automations ─────────────────────────────

export interface ReplyStyle {
  tone: "FRIENDLY" | "PROFESSIONAL" | "PLAYFUL";
  /** BCP-47 code or "auto" (match the commenter) */
  language: string;
  aboutYou: string;
  wordsToSkip: string[];
}

export interface Automation {
  id: string;
  userId: string;
  name: string;
  /** Upper-case, whole-word, case-insensitive match */
  keywords: string[];
  posts: "ANY" | string[];
  /** Public reply versions (one picked at random); empty = no public reply */
  replies: string[];
  dm: string;
  link: { title: string; url: string } | null;
  on: boolean;
  stats: { triggered: number; dmsSent: number; clicks: number };
  createdAt: string;
}

export interface AiUsageToday {
  aiDrafts: number;
  autoReplies: number;
}

// ───────────────────────────── Analytics ─────────────────────────────

export type AnalyticsRange = 7 | 30 | 90;

export interface DayStat {
  /** YYYY-MM-DD */
  date: string;
  views: number;
  clicks: number;
}

export interface LinkStat {
  linkId: string;
  title: string;
  visible: boolean;
  clicks: number;
}

export interface AnalyticsSummary {
  range: AnalyticsRange;
  days: DayStat[];
  totals: { views: number; clicks: number };
  previous: { views: number; clicks: number };
  topLinks: LinkStat[];
}

// ───────────────────────────── Referrals ─────────────────────────────

export interface ReferredPerson {
  id: string;
  /** Shown shortened ("Jo•••") */
  name: string;
  joinedAt: string;
  plan: Plan;
  /** USD earned from this person so far */
  earned: number;
}
/** What every mutating server action returns. `fieldErrors` keys match form field names. */
export type Result<T = null> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };
