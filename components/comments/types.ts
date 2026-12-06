import type { Connection, Convo, ConvoEvent, Plan, Post } from "@/lib/data/types";

/**
 * A post as the Comments screen shows it, with labels formatted on the server: `when` ("Today, 8:05 AM")
 * for the posts list, `age` ("2d") for the post header, as Instagram shows it.
 */
export interface PostView extends Post {
  when: string;
  age: string;
}

/** Event with its Instagram-style age ("now", "5m", "3h", "2d", "1w") and exact time (tooltip), formatted on the server. */
export type EventView = ConvoEvent & { age: string; exact: string };

export interface ConvoView extends Omit<Convo, "events"> {
  events: EventView[];
}

export interface CommentsScreenProps {
  plan: Plan;
  userName: string;
  avatarUrl: string | null;
  connections: Connection[];
  autoReplyOn: boolean;
  /** AI drafts left today (Pro). */
  aiLeft: number;
  /** False when AI is unavailable (no key on this server, or paused in Admin): no AI drafts, no New draft button. */
  aiAvailable: boolean;
  posts: PostView[];
  convos: ConvoView[];
  /** Post id → its Instagram permalink ("View on Instagram"). */
  igLinks: Record<string, string>;
  /** `?post=` from the URL */
  initialPostId: string | null;
  /** Arrived from New post without access: open the upgrade dialog once. */
  upgradeFor: string | null;
}
