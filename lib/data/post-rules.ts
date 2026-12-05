/**
 * New post checks, shared by the New post screen (live) and lib/data/posts.ts (authoritative).
 * Pure: wraps lib/publishing-rules.ts for the domain shapes in lib/data/types.ts.
 */
import { CAPTION_LIMITS, PROVIDER_LABELS, validateForProvider, type ComposerMedia } from "@/lib/publishing-rules";
import type { Connection, MediaItem, Provider } from "@/lib/data/types";

export interface PostCheck {
  net: Provider | null;
  level: "error" | "warning" | "pending";
  text: string;
}

/** Uploaded photos are re-encoded as JPEG in the browser; videos keep their container. */
export function toComposerMedia(m: Pick<MediaItem, "kind" | "width" | "height" | "sizeBytes">): ComposerMedia {
  return { kind: m.kind, width: m.width || null, height: m.height || null, sizeBytes: m.sizeBytes, mimeType: m.kind === "IMAGE" ? "image/jpeg" : "video/mp4" };
}

export function selectedConnections(connections: Connection[], destinations: string[]): Connection[] {
  return connections.filter((c) => c.status === "CONNECTED" && destinations.includes(c.id));
}

/** Every problem with the post as it stands. `ok` = it can be published. */
export function checkPost(
  connections: Connection[],
  draft: { destinations: string[]; caption: string; media: Pick<MediaItem, "kind" | "width" | "height" | "sizeBytes">[] },
): { selected: Connection[]; checks: PostCheck[]; ok: boolean } {
  const selected = selectedConnections(connections, draft.destinations);
  const checks: PostCheck[] = [];
  if (!selected.length) checks.push({ net: null, level: "error", text: "Select at least one destination." });
  const media = draft.media.map(toComposerMedia);
  for (const net of ["INSTAGRAM", "FACEBOOK"] as const) {
    if (!selected.some((c) => c.provider === net)) continue;
    const { errors, warnings } = validateForProvider(net, { caption: draft.caption, media });
    errors.forEach((text) => checks.push({ net, level: "error", text }));
    warnings.forEach((text) => checks.push({ net, level: "warning", text }));
  }
  return { selected, checks, ok: selected.length > 0 && !checks.some((c) => c.level === "error") };
}

/** "Publish to 2 places" · "Publish to Instagram" · "Publish" */
export function publishLabel(selected: Pick<Connection, "provider">[]): string {
  if (selected.length > 1) return `Publish to ${selected.length} places`;
  if (selected.length === 1) return `Publish to ${PROVIDER_LABELS[selected[0].provider]}`;
  return "Publish";
}

/** The caption counter follows the strictest selected network. */
export function captionLimit(selected: Pick<Connection, "provider">[]): number {
  return selected.some((c) => c.provider === "INSTAGRAM") ? CAPTION_LIMITS.INSTAGRAM : CAPTION_LIMITS.FACEBOOK;
}
