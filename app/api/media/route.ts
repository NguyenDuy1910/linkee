import { NextResponse } from "next/server";
import { getCurrentUser, pageOwnerFor } from "@/lib/data/session";
import type { MediaItem, Result } from "@/lib/data/types";
import { MediaError, saveUpload, toMediaItem } from "@/lib/media";

/**
 * Upload one file (New post, My Page photo, onboarding photo).
 *   POST /api/media — multipart/form-data, field `file`
 *   POST /api/media?owner=<userId> — admins only (Admin › Users › Edit page): stored for that account
 *   Images: JPEG/PNG/WebP ≤ 8 MB (normalized to JPEG); videos: MP4/MOV ≤ 100 MB; per-plan quota (the owner's).
 * Responds with `Result<MediaItem>`; `url` is the same-origin path `/media/<key>`.
 */
const json = (body: Result<MediaItem>, status: number) => NextResponse.json(body, { status });

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return json({ ok: false, error: "Sign in to upload files." }, 401);
  const owner = await pageOwnerFor(user, new URL(request.url).searchParams.get("owner"));
  if (!owner) return json({ ok: false, error: "Not found." }, 404);

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return json({ ok: false, error: "No file received." }, 400);
  }
  if (!(file instanceof Blob) || file.size === 0) return json({ ok: false, error: "No file received." }, 400);

  try {
    const asset = await saveUpload({
      userId: owner.id,
      plan: owner.plan,
      contentType: file.type,
      body: file.stream(),
      originalName: file instanceof File ? file.name : undefined,
    });
    return json({ ok: true, data: toMediaItem(asset) }, 201);
  } catch (err) {
    if (err instanceof MediaError) return json({ ok: false, error: err.message }, err.status);
    console.error("[media] upload failed", err);
    return json({ ok: false, error: "Upload failed. Please try again." }, 500);
  }
}
