// Builds the project's logo and every icon file from the Giga Site sprite, with
// its crane up.
//
//   npm run build:icons
//
// Writes into public/:
//   favicon.svg            browser tabs (modern browsers)
//   favicon.ico            browser tabs (older browsers): 16, 32 and 48 px
//   apple-touch-icon.png   iPhone and iPad home screen, 180 px
//   icon-192.png           Android home screen
//   icon-512.png           Android splash screen and install dialogs
//   icon-maskable-512.png  Android adaptive icons, with room for the mask to crop
//
// The PNGs are rasterised with rsvg-convert (macOS: `brew install librsvg`).

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sprite } from '../src/map/sprites.js';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const SIZE = 512;
const GRASS = '#B0D29B';

// In the game the stylesheet moves the trucks and works the crane. An icon has no
// stylesheet, so each moving part is set down part of the way through its move.
const part = (value, share) => (parseFloat(value) * share).toFixed(1);
function still(markup) {
  let trucks = 0;
  return markup
    // The trucks, some way along their roads.
    .replace(/<g class="dc-truck" style="--dx:([-\d.]+)px;--dy:([-\d.]+)px[^"]*">/g,
      (_, dx, dy) => { const along = trucks++ % 2 ? 0.62 : 0.3; return `<g transform="translate(${part(dx, along)} ${part(dy, along)})">`; })
    // The crane: its trolley halfway out, the cable part paid out and the crate on its way down.
    .replace(/<g class="dc-trolley" style="--dx:([-\d.]+)px;--dy:([-\d.]+)px">/, (_, dx, dy) => `<g transform="translate(${part(dx, 0.5)} ${part(dy, 0.5)})">`)
    .replace(/(<rect class="dc-cable"[^>]*height=")([\d.]+)"/, (_, before, height) => `${before}${part(height, 0.6)}"`)
    .replace(/<g class="dc-load" style="--drop:([-\d.]+)px">/, (_, drop) => `<g transform="translate(0 ${part(drop, 0.47)})">`)
    // The other animation classes mean nothing here; drop them.
    .replace(/ (class|style)="[^"]*"/g, '');
}

// The crane stands taller than the buildings, which are all the sprite's own
// size allows for, so the artwork is set a little low to keep its top in frame.
const HEADROOM = 0.05;      // as a share of the icon's height

// The sprite on a square of grass.
//   fill     share of the square's width the sprite takes
//   corner   corner radius as a share of the width; 0 for platforms that round the icon themselves
function icon({ fill, corner }) {
  const art = sprite('giga');
  const inner = still(art.markup.replace(/^<svg[^>]*>|<\/svg>$/g, ''));
  const scale = (SIZE * fill) / art.w;
  const x = (SIZE - art.w * scale) / 2;
  const y = (SIZE - art.h * scale) / 2 + SIZE * HEADROOM * fill;
  const r = SIZE * corner;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}">`
    + `<rect width="${SIZE}" height="${SIZE}" rx="${r}" fill="${GRASS}"/>`
    + `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale.toFixed(4)}) translate(${-art.minX} ${-art.minY})">${inner}</g>`
    + '</svg>';
}

const png = (svg, size) => execFileSync('rsvg-convert', ['-w', String(size), '-h', String(size)], { input: svg, maxBuffer: 16 * 1024 * 1024 });

// An .ico file is a small directory followed by ordinary PNGs.
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.data)]);
}

const rounded = icon({ fill: 0.86, corner: 0.22 });
const square = icon({ fill: 0.82, corner: 0 });
const maskable = icon({ fill: 0.62, corner: 0 });     // the mask may crop the outer 10% on every side

const files = {
  'favicon.svg': rounded,
  'favicon.ico': ico([16, 32, 48].map((size) => ({ size, data: png(rounded, size) }))),
  'apple-touch-icon.png': png(square, 180),
  'icon-192.png': png(rounded, 192),
  'icon-512.png': png(rounded, 512),
  'icon-maskable-512.png': png(maskable, 512),
};
for (const [name, data] of Object.entries(files)) {
  writeFileSync(PUBLIC + name, data);
  console.log(`public/${name}`);
}
