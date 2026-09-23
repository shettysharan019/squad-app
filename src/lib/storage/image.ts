/**
 * Uploads are re-encoded to WebP on the phone (`src/lib/client/compress.ts`), which also
 * strips EXIF — including GPS. The server still trusts nothing: it reads the magic bytes and
 * rejects anything that is not a JPEG, PNG or WebP, whatever the request claims.
 */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024; // under Vercel's 4.5 MB request body limit

export function sniffImageType(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}
