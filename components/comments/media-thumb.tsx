import type { MediaItem } from "@/lib/data/types";

/** A post's first photo or video as a still thumbnail (videos show their first frame). */
export function MediaThumb({ media }: { media: MediaItem }) {
  // Instagram posts made outside Linkee have no cover until Instagram sends it: show the empty frame.
  if (!media.url) return null;
  if (media.kind === "VIDEO") return <video src={media.url} muted playsInline preload="metadata" aria-hidden />;
  // eslint-disable-next-line @next/next/no-img-element -- uploaded media and Instagram covers, any size
  return <img src={media.url} alt="" />;
}
