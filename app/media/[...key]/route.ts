import { db } from "@/lib/db";
import { STORAGE_KEY_PATTERN } from "@/lib/media";
import { getObject, headObject } from "@/lib/storage";

/**
 * Public media by unguessable key, streamed from object storage. Meta's servers fetch
 * publishing media from here, so it must be reachable over public HTTPS (APP_URL). Byte
 * ranges (video) are passed through to storage.
 */
export async function GET(request: Request, ctx: RouteContext<"/media/[...key]">) {
  const key = (await ctx.params).key.join("/");
  if (!STORAGE_KEY_PATTERN.test(key)) return new Response("Not found", { status: 404 });

  const asset = await db.mediaAsset.findUnique({ where: { storageKey: key }, select: { mimeType: true } });
  if (!asset) return new Response("Not found", { status: 404 });

  const headers = new Headers({
    "Content-Type": asset.mimeType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  });

  if (request.method === "HEAD") {
    const head = await headObject(key);
    if (!head) return new Response("Not found", { status: 404 });
    headers.set("Content-Length", String(head.contentLength));
    return new Response(null, { status: 200, headers });
  }

  // Only single "bytes=a-b" ranges; anything else gets the whole file.
  const range = /^bytes=\d*-\d*$/.test(request.headers.get("range") ?? "") ? request.headers.get("range")! : undefined;
  const object = await getObject(key, range === "bytes=-" ? undefined : range);
  if (object === null) return new Response("Not found", { status: 404 });
  if (object === "unsatisfiable") {
    const head = await headObject(key);
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${head?.contentLength ?? 0}` } });
  }
  headers.set("Content-Length", String(object.contentLength));
  if (object.contentRange) headers.set("Content-Range", object.contentRange);
  return new Response(object.body, { status: object.contentRange ? 206 : 200, headers });
}

export { GET as HEAD };
