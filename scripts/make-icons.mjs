// Makes the site's icons from the Munshi monogram (app/icon.svg), so Google, browsers and phones show the real logo. Run after changing the logo: node scripts/make-icons.mjs
//   app/favicon.ico            16, 32 and 48 px (Google wants a multiple of 48 px)
//   app/icon1.png              192 px, linked with <link rel="icon"> next to app/icon.svg
//   app/apple-icon.png         180 px, full-bleed square (iOS rounds the corners itself)
//   public/icons/icon-192.png, icon-512.png     web manifest icons
//   public/icons/maskable-512.png               web manifest "maskable" icon (logo inside the 80% safe zone)
//   public/brand/logo-512.png                   the Organization logo in the homepage's structured data
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import sharp from "sharp";

const root = resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const logo = await readFile(join(root, "app/icon.svg"), "utf8");
const GROUND = "#12261F";
const INK = "#E9A23B";

// The ring and the M from app/icon.svg on a square ground, scaled about the centre.
const square = (scale) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><rect width="800" height="800" fill="${GROUND}"/>` +
  `<g transform="translate(400 400) scale(${scale}) translate(-400 -400)">` +
  `<circle cx="400" cy="400" r="356" fill="none" stroke="${INK}" stroke-width="24"/>` +
  `<polygon fill="${INK}" points="224,224 304,224 400,380 496,224 576,224 576,560 496,560 496,360 424,480 376,480 304,360 304,560 224,560"/>` +
  `<rect x="224" y="600" width="352" height="28" rx="14" fill="${INK}"/></g></svg>`;

const png = (svg, size) =>
  sharp(Buffer.from(svg), { density: Math.max(72, Math.ceil((72 * size) / 800) * 4) })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer();

// An .ico holding PNG images (supported by every current browser and by Google).
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + 16 * images.length;
  for (const { size, data } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(entry);
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

const out = async (path, data) => {
  await mkdir(dirname(join(root, path)), { recursive: true });
  await writeFile(join(root, path), data);
  console.log(`${path}  ${data.length} bytes`);
};

await out("app/favicon.ico", ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(logo, size) })))));
await out("app/icon1.png", await png(logo, 192));
await out("app/apple-icon.png", await png(square(0.92), 180));
await out("public/icons/icon-192.png", await png(logo, 192));
await out("public/icons/icon-512.png", await png(logo, 512));
await out("public/icons/maskable-512.png", await png(square(0.8), 512));
await out("public/brand/logo-512.png", await png(logo, 512));
