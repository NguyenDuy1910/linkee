import type { MediaItem, Result } from "@/lib/data/types";

/**
 * Uploads one file to `POST /api/media` (multipart, field `file`). Uses XMLHttpRequest so the
 * caller gets real upload progress (0–100). Resolves to the server's `Result<MediaItem>`; network
 * failures become a user-facing error instead of throwing. `ownerId` (Admin › Users › Edit page):
 * the file belongs to that account.
 */
export function uploadMedia(
  file: File | Blob,
  name: string,
  onProgress?: (pct: number) => void,
  opts?: { ownerId?: string },
): Promise<Result<MediaItem>> {
  const { promise, resolve } = Promise.withResolvers<Result<MediaItem>>();
  const form = new FormData();
  form.append("file", file, name);
  const xhr = new XMLHttpRequest();
  xhr.open("POST", opts?.ownerId ? `/api/media?owner=${encodeURIComponent(opts.ownerId)}` : "/api/media");
  xhr.responseType = "json";
  if (onProgress) {
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
    };
  }
  xhr.onload = () => {
    const body = xhr.response as Result<MediaItem> | null;
    if (body && typeof body === "object" && "ok" in body) {
      if (body.ok) onProgress?.(100);
      resolve(body);
      return;
    }
    resolve({ ok: false, error: xhr.status === 413 ? "File is too large." : "Upload failed. Please try again." });
  };
  xhr.onerror = () => resolve({ ok: false, error: "Upload failed. Check your connection and try again." });
  xhr.onabort = () => resolve({ ok: false, error: "Upload cancelled." });
  xhr.send(form);
  return promise;
}
