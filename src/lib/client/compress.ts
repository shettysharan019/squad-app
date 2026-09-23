import imageCompression from "browser-image-compression";

/**
 * Shrinks a camera photo before upload: longest side 1600px, about 1 MB, JPEG.
 *
 * Re-drawing through a canvas drops EXIF, so GPS coordinates baked in by the camera never
 * reach the squad. JPEG rather than WebP because older iOS Safari silently falls back to PNG
 * when asked for WebP, and a PNG body photo can blow past the 4 MB upload limit.
 */
export async function compressPhoto(file: File): Promise<File> {
  const out = await imageCompression(file, {
    maxSizeMB: 1,
    maxWidthOrHeight: 1600,
    fileType: "image/jpeg",
    initialQuality: 0.85,
    useWebWorker: true,
  });
  return new File([out], "photo.jpg", { type: "image/jpeg" });
}

/** A profile picture: longest side 512px, well under the 300 KB the server accepts. */
export async function compressAvatar(file: File): Promise<File> {
  const out = await imageCompression(file, {
    maxSizeMB: 0.15,
    maxWidthOrHeight: 512,
    fileType: "image/jpeg",
    initialQuality: 0.85,
    useWebWorker: true,
  });
  return new File([out], "avatar.jpg", { type: "image/jpeg" });
}
