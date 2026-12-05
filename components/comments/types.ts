import type { Connection, Convo, ConvoEvent, Plan, Post } from "@/lib/data/types";

/** A post as the Comments screen shows it: `when` is formatted on the server ("Today, 8:05 AM"). */
export interface PostView extends Post {
  when: string;
}

/** Event with its age label ("4m", "2h", "now"), formatted on the server. */
export type EventView = ConvoEvent & { age: string };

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
