import "server-only";
import { createReadStream } from "node:fs";
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { env } from "@/lib/env";

/**
 * Uploaded media lives in S3-compatible object storage: RustFS on the homelab
 * (`http://homelab-rustfs:9000`, bucket `linkee`) and a RustFS container in local dev
 * (docker-compose.yml). The bucket stays private; people and Meta get files through the
 * app's `/media/<key>` route, so URLs never expire and need no CORS.
 */

const g = globalThis as unknown as { linkeeS3?: S3Client; linkeeBucketReady?: Promise<void> };

function client(): S3Client {
  if (g.linkeeS3) return g.linkeeS3;
  const e = env();
  g.linkeeS3 = new S3Client({
    endpoint: e.S3_ENDPOINT,
    region: e.S3_REGION,
    // RustFS (like MinIO) serves buckets as paths, not subdomains.
    forcePathStyle: true,
    credentials: { accessKeyId: e.S3_ACCESS_KEY_ID, secretAccessKey: e.S3_SECRET_ACCESS_KEY },
  });
  return g.linkeeS3;
}

const bucket = () => env().S3_BUCKET;

/** Creates the bucket on first use when it doesn't exist yet (local dev; the homelab provisions it). */
function ensureBucket(): Promise<void> {
  g.linkeeBucketReady ??= (async () => {
    try {
      await client().send(new HeadBucketCommand({ Bucket: bucket() }));
    } catch (err) {
      if (!(err instanceof S3ServiceException) || err.$metadata.httpStatusCode !== 404) throw err;
      await client().send(new CreateBucketCommand({ Bucket: bucket() }));
    }
  })().catch((err) => {
    g.linkeeBucketReady = undefined; // try again on the next upload
    throw err;
  });
  return g.linkeeBucketReady;
}

/** Stores a finished file (already validated and processed) under `key`. */
export async function putObjectFromFile(key: string, filePath: string, opts: { contentType: string; size: number }): Promise<void> {
  await ensureBucket();
  await client().send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      Body: createReadStream(filePath),
      ContentLength: opts.size,
      ContentType: opts.contentType,
    }),
  );
}

export interface StoredObject {
  body: ReadableStream;
  /** Bytes in this response (the range when one was asked for). */
  contentLength: number;
  /** "bytes a-b/total" for range responses. */
  contentRange: string | null;
}

/**
 * Reads an object, or one byte range of it (`range` is the client's `Range` header, passed
 * through as-is). Null when the object doesn't exist; "unsatisfiable" for a bad range.
 */
export async function getObject(key: string, range?: string): Promise<StoredObject | null | "unsatisfiable"> {
  try {
    const res = await client().send(new GetObjectCommand({ Bucket: bucket(), Key: key, Range: range }));
    if (!res.Body) return null;
    return {
      body: res.Body.transformToWebStream(),
      contentLength: res.ContentLength ?? 0,
      contentRange: res.ContentRange ?? null,
    };
  } catch (err) {
    if (err instanceof NoSuchKey) return null;
    if (err instanceof S3ServiceException && err.$metadata.httpStatusCode === 404) return null;
    if (err instanceof S3ServiceException && err.$metadata.httpStatusCode === 416) return "unsatisfiable";
    throw err;
  }
}

/** Size of an object, or null when it doesn't exist (HEAD requests). */
export async function headObject(key: string): Promise<{ contentLength: number } | null> {
  try {
    const res = await client().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return { contentLength: res.ContentLength ?? 0 };
  } catch (err) {
    if (err instanceof S3ServiceException && err.$metadata.httpStatusCode === 404) return null;
    throw err;
  }
}

export async function deleteObject(key: string): Promise<void> {
  await client().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}
