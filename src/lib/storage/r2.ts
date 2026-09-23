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
 * then redirects to a short-lived signed URL.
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

const SIGNING_BUCKET_MS = 60 * 60 * 1000;
const SIGNED_URL_TTL_SECONDS = 2 * 60 * 60;

/**
 * The signature is floored to the hour so the same photo gets a byte-identical URL for an
 * hour and the browser can reuse the image it already downloaded. The URL still expires
 * within two hours, so a copied link stops working soon after.
 */
export async function signedGetUrl(key: string, now = Date.now()): Promise<string> {
  const signingDate = new Date(Math.floor(now / SIGNING_BUCKET_MS) * SIGNING_BUCKET_MS);
  return getSignedUrl(
    s3(),
    new GetObjectCommand({ Bucket: bucket(), Key: key, ResponseContentDisposition: "inline" }),
    { expiresIn: SIGNED_URL_TTL_SECONDS, signingDate },
  );
}
