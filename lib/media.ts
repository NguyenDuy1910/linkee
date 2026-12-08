import "server-only";
import { randomBytes } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { pipeline } from "node:stream/promises";
import sharp from "sharp";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { Prisma, type MediaAsset, type Plan } from "@/lib/generated/prisma/client";
import type { MediaItem } from "@/lib/data/types";
import { deleteObject, putObjectFromFile } from "@/lib/storage";

/**
 * Uploaded media lives in S3-compatible object storage (lib/storage.ts) with metadata in
 * Postgres. Files are publicly reachable by unguessable key at /media/<key> because Meta
 * fetches publishing media from a public HTTPS URL. An upload is checked and processed in a
 * temporary file first, so only finished files ever reach the bucket.
 */

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const VIDEO_TYPES = ["video/mp4", "video/quicktime"] as const;
/** Instagram rejects images over 8 MB. */
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_IMAGE_EDGE = 2160;
const STORAGE_QUOTA: Record<Plan, number> = { FREE: 50 * 1024 * 1024, PRO: 2 * 1024 * 1024 * 1024 };

export const STORAGE_KEY_PATTERN = /^[a-f0-9]{2}\/[a-f0-9]{32}\.(jpg|mp4|mov)$/;

export class MediaError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

/** Absolute public URL (what Meta downloads). */
export function publicMediaUrl(storageKey: string): string {
  return `${env().APP_URL}/media/${storageKey}`;
}

/** Domain shape the UI uses. Videos have no stored dimensions (0 = unknown). */
export function toMediaItem(asset: MediaAsset): MediaItem {
  return {
    id: asset.id,
    kind: asset.kind,
    url: `/media/${asset.storageKey}`,
    name: asset.originalName ?? "",
    width: asset.width ?? 0,
    height: asset.height ?? 0,
    sizeBytes: asset.sizeBytes,
  };
}

/**
 * Streams the request body to a temporary file with a hard byte cap (no full buffering),
 * validates the real file signature, normalizes images to EXIF-stripped JPEG (Instagram only
 * accepts JPEG), stores the result in object storage and records a MediaAsset.
 */
export async function saveUpload(opts: {
  userId: string;
  plan: Plan;
  contentType: string;
  body: ReadableStream<Uint8Array>;
  originalName?: string;
}): Promise<MediaAsset> {
  const type = opts.contentType.split(";")[0].trim().toLowerCase();
  const isImage = (IMAGE_TYPES as readonly string[]).includes(type);
  const isVideo = (VIDEO_TYPES as readonly string[]).includes(type);
  if (!isImage && !isVideo) {
    throw new MediaError("Unsupported file type. Use JPEG, PNG, WebP, MP4 or MOV.", 415);
  }
  const maxBytes = isImage ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;

  const used = await db.mediaAsset.aggregate({ where: { userId: opts.userId }, _sum: { sizeBytes: true } });
  if ((used._sum.sizeBytes ?? 0) >= STORAGE_QUOTA[opts.plan]) {
    throw new MediaError("Storage limit reached. Delete unused drafts or upgrade your plan.", 413);
  }

  const id = randomBytes(16).toString("hex");
  const ext = isImage ? "jpg" : type === "video/quicktime" ? "mov" : "mp4";
  const storageKey = `${id.slice(0, 2)}/${id}.${ext}`;
  const workDir = await mkdtemp(path.join(tmpdir(), "linkee-upload-"));
  const tmpPath = path.join(workDir, "upload");
  let finalPath = path.join(workDir, `final.${ext}`);
  const mimeType = isImage ? "image/jpeg" : type;

  let received = 0;
  let head = Buffer.alloc(0);
  const limiter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      received += chunk.length;
      if (received > maxBytes) {
        cb(new MediaError(`File is too large. Maximum is ${Math.round(maxBytes / 1024 / 1024)} MB.`, 413));
        return;
      }
      if (head.length < 16) head = Buffer.concat([head, chunk]).subarray(0, 16);
      cb(null, chunk);
    },
  });

  try {
    await pipeline(Readable.fromWeb(opts.body as NodeReadableStream), limiter, createWriteStream(tmpPath));
    if (received === 0) throw new MediaError("The file is empty.");
    if (!matchesSignature(type, head)) throw new MediaError("File content does not match its type.", 415);

    let width: number | null = null;
    let height: number | null = null;
    let sizeBytes = received;
    if (isImage) {
      const out = await sharp(tmpPath, { limitInputPixels: 50_000_000 })
        .rotate()
        .resize({ width: MAX_IMAGE_EDGE, height: MAX_IMAGE_EDGE, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: 88, mozjpeg: true })
        .toFile(finalPath);
      width = out.width;
      height = out.height;
      sizeBytes = out.size;
      if (sizeBytes > MAX_IMAGE_BYTES) throw new MediaError("Image is too large after processing. Try a smaller image.", 413);
    } else {
      finalPath = tmpPath;
    }

    await putObjectFromFile(storageKey, finalPath, { contentType: mimeType, size: sizeBytes });
    try {
      return await db.mediaAsset.create({
        data: {
          userId: opts.userId,
          kind: isImage ? "IMAGE" : "VIDEO",
          mimeType,
          sizeBytes,
          width,
          height,
          storageKey,
          originalName: opts.originalName?.slice(0, 200),
        },
      });
    } catch (err) {
      // No row points at the object, so the media cleanup would never find it.
      await deleteObject(storageKey).catch(() => {});
      throw err;
    }
  } catch (err) {
    if (err instanceof MediaError) throw err;
    if (err instanceof Error && /unsupported image format|Input file/i.test(err.message)) {
      throw new MediaError("This image could not be read. Try a different file.", 415);
    }
    throw err;
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

function matchesSignature(type: string, head: Buffer): boolean {
  switch (type) {
    case "image/jpeg":
      return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    case "image/png":
      return head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case "image/webp":
      return head.subarray(0, 4).toString("latin1") === "RIFF" && head.subarray(8, 12).toString("latin1") === "WEBP";
    case "video/mp4":
    case "video/quicktime":
      return head.subarray(4, 8).toString("latin1") === "ftyp" || head.subarray(4, 8).toString("latin1") === "moov";
    default:
      return false;
  }
}

/** Deletes the row, then the file. Caller must have verified ownership. */
export async function deleteMediaAsset(asset: Pick<MediaAsset, "id" | "storageKey">): Promise<void> {
  await db.mediaAsset.delete({ where: { id: asset.id } });
  await deleteObject(asset.storageKey);
}

/**
 * Job handler: removes uploads older than 24 hours that nothing references — not a post
 * (PostMedia), not a live bio avatar (BioPage.avatarMediaId), not a live offer or service image
 * (BioOffer/BioService.imageMediaId / imageUrl), not a background image of a live page or a draft
 * (BioPage.theme.background.image / draft.theme.background.image), and not the avatar or an offer/service
 * image of an unpublished My Page draft (BioPage.draft.avatarUrl / draft.offers[].imageUrl / draft.services[].imageUrl = "/media/<key>").
 */
export async function handleMediaCleanup(): Promise<void> {
  const orphans = await db.mediaAsset.findMany({
    where: {
      createdAt: { lt: new Date(Date.now() - 86_400_000) },
      postMedia: { none: {} },
      bioAvatars: { none: {} },
      bioOffers: { none: {} },
      bioServices: { none: {} },
    },
    select: { id: true, storageKey: true },
    take: 500,
  });
  if (!orphans.length) return;

  const keep = new Set<string>();
  const keepUrl = (url: unknown) => {
    if (typeof url === "string" && url.startsWith("/media/")) keep.add(url.slice("/media/".length));
  };
  const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  const keepBackground = (theme: unknown) => {
    if (isObject(theme) && isObject(theme.background)) keepUrl(theme.background.image);
  };
  const [drafts, liveOffers, liveServices, liveBackgrounds] = await Promise.all([
    db.bioPage.findMany({ where: { draft: { not: Prisma.DbNull } }, select: { draft: true } }),
    // Live offer images whose media id couldn't be linked still point at the upload by URL.
    db.bioOffer.findMany({ where: { imageUrl: { startsWith: "/media/" } }, select: { imageUrl: true } }),
    db.bioService.findMany({ where: { imageUrl: { startsWith: "/media/" } }, select: { imageUrl: true } }),
    db.bioPage.findMany({ where: { theme: { path: ["background", "image"], string_starts_with: "/media/" } }, select: { theme: true } }),
  ]);
  for (const { draft } of drafts) {
    if (!isObject(draft)) continue;
    keepUrl(draft.avatarUrl);
    keepBackground(draft.theme);
    const offers = draft.offers;
    if (Array.isArray(offers)) for (const o of offers) if (isObject(o)) keepUrl(o.imageUrl);
    const services = draft.services;
    if (Array.isArray(services)) for (const s of services) if (isObject(s)) keepUrl(s.imageUrl);
  }
  for (const o of liveOffers) keepUrl(o.imageUrl);
  for (const s of liveServices) keepUrl(s.imageUrl);
  for (const { theme } of liveBackgrounds) keepBackground(theme);

  let removed = 0;
  for (const asset of orphans) {
    if (keep.has(asset.storageKey)) continue;
    await deleteMediaAsset(asset);
    removed++;
  }
  if (removed) console.info(`[media] removed ${removed} orphaned uploads`);
}
