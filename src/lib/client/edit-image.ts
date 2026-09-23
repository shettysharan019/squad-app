/**
 * Geometry and rendering for the photo editor (`src/components/ui/image-editor.tsx`).
 *
 * Everything is measured against the crop frame, so an edit means the same thing on screen and
 * in the exported file: `pan` is a fraction of the frame's width and height, a sticker's `x`/`y`
 * are fractions of the frame and its `size` a fraction of the frame's width. The export runs on
 * the phone, so a face covered by an emoji is covered in the pixels — the original never uploads.
 */

export type Turn = 0 | 1 | 2 | 3;
export type Sticker = { id: string; emoji: string; x: number; y: number; size: number };
export type Edit = { turn: Turn; zoom: number; pan: { x: number; y: number }; stickers: Sticker[] };

export const MAX_ZOOM = 5;
export const STICKER_MIN = 0.08;
export const STICKER_MAX = 1;

export const freshEdit = (): Edit => ({ turn: 0, zoom: 1, pan: { x: 0, y: 0 }, stickers: [] });

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Image px → frame px at zoom 1: the smallest scale at which the turned image covers the frame. */
export function coverScale(imgW: number, imgH: number, turn: Turn, frameW: number, frameH: number) {
  const [w, h] = turn % 2 ? [imgH, imgW] : [imgW, imgH];
  return Math.max(frameW / w, frameH / h);
}

/** Keeps the image covering the frame: pan can only go as far as the zoomed image overhangs it. */
export function clampPan(pan: { x: number; y: number }, imgW: number, imgH: number, turn: Turn, zoom: number, aspect: number) {
  const frameH = 1 / aspect; // frame width is 1
  const s = coverScale(imgW, imgH, turn, 1, frameH) * zoom;
  const [w, h] = turn % 2 ? [imgH * s, imgW * s] : [imgW * s, imgH * s];
  const maxX = Math.max(0, (w - 1) / 2);
  const maxY = Math.max(0, (h - frameH) / 2) / frameH;
  return { x: clamp(pan.x, -maxX, maxX), y: clamp(pan.y, -maxY, maxY) };
}

export const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

/**
 * Draws the edit into a JPEG. The output keeps the photo's own resolution inside the frame,
 * capped so the longest side is `maxSide`; the upload compressor shrinks it further.
 */
export async function renderEdit(img: HTMLImageElement, edit: Edit, aspect: number, maxSide: number): Promise<File> {
  const imgW = img.naturalWidth;
  const imgH = img.naturalHeight;
  const s = coverScale(imgW, imgH, edit.turn, 1, 1 / aspect) * edit.zoom; // image px → frame widths
  const capW = aspect >= 1 ? maxSide : maxSide * aspect;
  const outW = Math.max(1, Math.round(Math.min(1 / s, capW)));
  const outH = Math.max(1, Math.round(outW / aspect));

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't edit photos.");
  ctx.imageSmoothingQuality = "high";

  ctx.translate(outW / 2 + edit.pan.x * outW, outH / 2 + edit.pan.y * outH);
  ctx.rotate((edit.turn * Math.PI) / 2);
  const dw = imgW * s * outW;
  const dh = imgH * s * outW;
  ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  for (const st of edit.stickers) {
    ctx.font = `${Math.round(st.size * outW)}px ${EMOJI_FONT}`;
    // Centre the glyph's ink, not its line box, so it lands where it sat on screen.
    const m = ctx.measureText(st.emoji);
    const dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    ctx.fillText(st.emoji, st.x * outW, st.y * outH + dy);
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) throw new Error("Couldn't save that edit. Try again.");
  return new File([blob], "edited.jpg", { type: "image/jpeg" });
}

