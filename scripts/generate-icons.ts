/**
 * Renders the app icons from the three-figure mark on the onboarding screen.
 * Run with `npm run icons` after changing the art; the PNGs are committed.
 *
 * Raw hex is allowed here and only here: this is the artwork itself, and the values mirror
 * the `sage`, `sage-soft`, `charcoal` and `canvas` tokens in `src/app/globals.css`.
 */
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const SAGE = "#6f8f7a";
const SAGE_SOFT = "#a9bcaa";
const CHARCOAL = "#2b302d";
const LIGHT = "#e6e8e3";
const CANVAS = "#f6f6f3";

/** The mark in a 100×100 box. `inset` shrinks it toward the centre (maskable safe zone). */
function figures(inset: number, mono = false): string {
  const s = 1 - inset * 2;
  const t = inset * 100;
  const c = (fill: string) => (mono ? "#ffffff" : fill);
  return `<g transform="translate(${t} ${t}) scale(${s})">
    <path d="M10 84 Q8 56 32 52 Q46 50 52 62 L52 84 Z" fill="${c(SAGE)}"/>
    <path d="M90 84 Q92 56 68 52 Q54 50 48 62 L48 84 Z" fill="${c(CHARCOAL)}"/>
    ${mono ? "" : `<path d="M32 84 Q32 60 50 58 Q68 60 68 84 Z" fill="${LIGHT}"/>`}
    <circle cx="30" cy="36" r="12" fill="${c(SAGE)}"/>
    <circle cx="50" cy="31" r="12" fill="${c(SAGE_SOFT)}"/>
    <circle cx="70" cy="36" r="12" fill="${c(CHARCOAL)}"/>
  </g>`;
}

function svg(size: number, body: string, background: string | null, radius = 0): Buffer {
  const bg = background ? `<rect width="100" height="100" rx="${radius}" fill="${background}"/>` : "";
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${bg}${body}</svg>`,
  );
}

async function out(path: string, size: number, body: string, background: string | null, radius = 0) {
  await sharp(svg(size, body, background, radius)).png().toFile(path);
  console.log("wrote", path);
}

async function main() {
  mkdirSync("public/icons", { recursive: true });
  await out("public/icons/icon-192.png", 192, figures(0.1), CANVAS, 22);
  await out("public/icons/icon-512.png", 512, figures(0.1), CANVAS, 22);
  // Maskable: full-bleed background, art inside the 80% safe circle.
  await out("public/icons/maskable-512.png", 512, figures(0.2), CANVAS);
  // Android status-bar badge: white silhouette on transparent.
  await out("public/icons/badge-96.png", 96, figures(0.05, true), null);
  // Next.js file conventions: <link rel="icon"> and <link rel="apple-touch-icon">.
  await out("src/app/icon.png", 64, figures(0.06), CANVAS, 22);
  await out("src/app/apple-icon.png", 180, figures(0.14), CANVAS);
}

main();
