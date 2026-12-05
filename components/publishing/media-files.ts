/**
 * Browser-side checks for New post files before they upload (`./upload.ts`). The server
 * (`POST /api/media`) enforces the same rules and normalizes photos to JPEG.
 */
import { MAX_MEDIA, UPLOAD_RULES } from "@/lib/publishing-rules";

/** Why a file can't be added (sentence tail after the file name), or null. Mirrors UPLOAD_RULES. */
export function uploadError(file: File, countSoFar: number): string | null {
  const image = (UPLOAD_RULES.imageTypes as readonly string[]).includes(file.type);
  const video = (UPLOAD_RULES.videoTypes as readonly string[]).includes(file.type);
  if (!image && !video) return "isn't a supported file. Use JPG, PNG, WEBP, MP4 or MOV.";
  if (image && file.size > UPLOAD_RULES.imageMaxBytes) return "is larger than 8 MB.";
  if (video && file.size > UPLOAD_RULES.videoMaxBytes) return "is larger than 100 MB.";
  if (countSoFar >= MAX_MEDIA) return `wasn't added — a post can have up to ${MAX_MEDIA} items.`;
  return null;
}

export const isVideo = (file: File) => (UPLOAD_RULES.videoTypes as readonly string[]).includes(file.type);
