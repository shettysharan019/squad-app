/**
 * Renders every raster icon from the one logo source, `public/logo.svg`.
 * Run with `npm run icons` after changing the logo; the PNGs are committed.
 *
 * The browser-tab icon is `src/app/icon.svg`, a copy of the same art — vector, so it needs
 * no rendering. Keep the two files identical.
 */
import sharp, { type Color } from "sharp";
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";

const LOGO = readFileSync("public/logo.svg");
const CANVAS = { r: 246, g: 246, b: 243, alpha: 1 }; // the `canvas` token

/** The logo centred on a square, taking `scale` of its width. */
async function icon(size: number, scale: number, background: Color): Promise<Buffer> {
  const art = await sharp(LOGO, { density: 300 }).resize({ width: Math.round(size * scale) }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: art, gravity: "center" }])
    .png()
    .toBuffer();
}

async function out(path: string, png: Promise<Buffer>) {
  await sharp(await png).toFile(path);
  console.log("wrote", path);
}

/** Android's status-bar badge must be a single-colour silhouette on transparency. */
async function badge(size: number): Promise<Buffer> {
  const alpha = await sharp(await icon(size, 0.9, { r: 0, g: 0, b: 0, alpha: 0 }))
    .extractChannel("alpha")
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 3, background: "#ffffff" } })
    .joinChannel(alpha)
    .png()
    .toBuffer();
}

async function main() {
  mkdirSync("public/icons", { recursive: true });
  await out("public/icons/icon-192.png", icon(192, 0.78, CANVAS));
  await out("public/icons/icon-512.png", icon(512, 0.78, CANVAS));
  // Maskable: full-bleed background, art inside the central 80% safe zone.
  await out("public/icons/maskable-512.png", icon(512, 0.62, CANVAS));
  await out("public/icons/badge-96.png", badge(96));
  await out("src/app/apple-icon.png", icon(180, 0.74, CANVAS));
  copyFileSync("public/logo.svg", "src/app/icon.svg");
  console.log("wrote src/app/icon.svg");
}

main();
