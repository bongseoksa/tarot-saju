// Builds the card and mascot images the web app ships.
// Source: full-size design PNGs in docs/design/stitch/cards (848x1264) and docs/design/stitch/mascot.
// Output: one WebP per card in apps/web/src/assets/cards, sized for the largest
// on-screen slot (~120 CSS px wide) at 3x DPR.
// Usage: node scripts/build-card-images.mjs
import { readdir, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_DIR = path.join(root, "docs/design/stitch/cards");
const OUT_DIR = path.join(root, "apps/web/src/assets/cards");
const WIDTH = 360;
const QUALITY = 82;

const files = (await readdir(SRC_DIR)).filter((f) => /^card_(\d{2}|back)\.png$/.test(f)).sort();
await mkdir(OUT_DIR, { recursive: true });

let before = 0;
let after = 0;
for (const file of files) {
  const src = path.join(SRC_DIR, file);
  const out = path.join(OUT_DIR, file.replace(/\.png$/, ".webp"));
  await sharp(src).resize({ width: WIDTH }).webp({ quality: QUALITY, effort: 6 }).toFile(out);
  const [a, b] = [(await stat(src)).size, (await stat(out)).size];
  before += a;
  after += b;
  console.log(`${file}: ${a} -> ${b} bytes`);
}
console.log(`${files.length} files: ${before} -> ${after} bytes`);

// Mascots: shown up to 160 CSS px wide (3x DPR).
for (const name of ["mascot-idle", "mascot-wait"]) {
  const out = path.join(root, "apps/web/src/assets/mascot", `${name}.webp`);
  await sharp(path.join(root, "docs/design/stitch/mascot", `${name}.png`))
    .resize({ width: 480, withoutEnlargement: true })
    .webp({ quality: QUALITY, effort: 6 })
    .toFile(out);
  console.log(`${name}.webp: ${(await stat(out)).size} bytes`);
}
