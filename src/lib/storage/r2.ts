import {
  CopyObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { requireEnv } from "@/lib/env";

/**
 * Cloudflare R2 through its S3 API. The bucket is private: nothing in it has a public URL.
 * Photos reach a browser only through `/api/photos/<id>`, which checks squad membership and
 * then redirects to a signed URL that lasts minutes.
 */
let client: S3Client | null = null;

function s3(): S3Client {
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${requireEnv("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: requireEnv("R2_ACCESS_KEY_ID"),
      secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY"),
    },
  });
  return client;
}

const bucket = () => requireEnv("R2_BUCKET_NAME");

export async function putObject(key: string, body: Uint8Array, contentType: string): Promise<void> {
  await s3().send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "private, max-age=31536000, immutable",
    }),
  );
}

export async function copyObject(fromKey: string, toKey: string): Promise<void> {
  await s3().send(
    new CopyObjectCommand({ Bucket: bucket(), CopySource: `${bucket()}/${fromKey}`, Key: toKey }),
  );
}

export async function deleteKeys(keys: string[]): Promise<void> {
  for (let i = 0; i < keys.length; i += 1000) {
    const batch = keys.slice(i, i + 1000);
    if (batch.length === 0) continue;
    await s3().send(
      new DeleteObjectsCommand({
        Bucket: bucket(),
        Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
      }),
    );
  }
}

export async function deletePrefix(prefix: string): Promise<void> {
  if (!prefix.startsWith("squads/") || !prefix.endsWith("/")) {
    throw new Error(`Refusing to delete unscoped prefix "${prefix}"`);
  }
  let token: string | undefined;
  do {
    const page = await s3().send(
      new ListObjectsV2Command({ Bucket: bucket(), Prefix: prefix, ContinuationToken: token }),
    );
    await deleteKeys((page.Contents ?? []).flatMap((o) => (o.Key ? [o.Key] : [])));
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
}

const SIGNING_BUCKET_MS = 5 * 60 * 1000;
const SIGNED_URL_TTL_SECONDS = 10 * 60;
/** How long `/api/photos/<id>` may cache its redirect: always less than the URL has left. */
export const PHOTO_REDIRECT_MAX_AGE = 4 * 60;

/**
 * A short-lived link to one object. The signature is floored to 5 minutes, so the same photo
 * gets a byte-identical URL for that long and the phone can reuse the image it already has;
 * the URL expires 10 minutes after that floor, so a copied link dies within 10 minutes.
 *
 * The response carries `Cache-Control: private, max-age=300` (overriding the year stored on
 * the object), because R2's copy of a photo sits in the phone's cache under R2's origin,
 * where signing out's `Clear-Site-Data` can't reach it. Keeping it briefly keeps that short.
 */
export async function signedGetUrl(key: string, now = Date.now()): Promise<string> {
  const signingDate = new Date(Math.floor(now / SIGNING_BUCKET_MS) * SIGNING_BUCKET_MS);
  return getSignedUrl(
    s3(),
    new GetObjectCommand({ Bucket: bucket(), Key: key, ResponseContentDisposition: "inline", ResponseCacheControl: "private, max-age=300" }),
    { expiresIn: SIGNED_URL_TTL_SECONDS, signingDate },
  );
}
