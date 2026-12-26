// finish.mjs — clean-up step for a Recraft vector scene (brik-bds#1203 flow).
//
// Recraft draws the scene; this snaps its colours to a BDS service ramp, clips
// the running-bond brick motif into the largest blob path, and centres the art
// on a 16:9 hero canvas. A person then reviews the result in Figma.
//
// Reuses SERVICE_PALETTES (palettes.mjs) and runningBond (props.mjs), the same
// motif compose.mjs:placeBlob draws.
//
// Usage:
//   node engine/finish.mjs <recraft.svg> <marketing|back-office> > examples/<name>.svg

import { readFileSync } from 'node:fs';
import { SERVICE_PALETTES } from './palettes.mjs';
import { runningBond } from './props.mjs';

const CANVAS = { w: 1600, h: 900 };
// A colour within this RGB distance of a ramp stop snaps to it. Skin, hair and
// warm accents sit further away and are kept, as in the compose engine.
const SNAP_DISTANCE = 40;

const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function ramp(pal) {
  const hexes = new Set(
    [pal.garmentLight, pal.garmentMid, pal.garmentDark, pal.garmentAccent, pal.sceneryMid,
      pal.sceneryLight, pal.sceneryLightest, pal.backdrop, pal.canvas, pal.ink].map((h) => h.toLowerCase()),
  );
  return [...hexes].map((h) => ({ hex: h, rgb: hexToRgb(h) }));
}

function snapFills(svg, stops) {
  return svg.replace(/fill="rgb\((\d+),(\d+),(\d+)\)"/g, (m, r, g, b) => {
    const c = [+r, +g, +b];
    let best = null;
    for (const s of stops) {
      const d = dist(c, s.rgb);
      if (!best || d < best.d) best = { d, hex: s.hex };
    }
    return best.d <= SNAP_DISTANCE ? `fill="${best.hex}"` : m;
  });
}

// Recraft draws the blob first, right after the full-canvas background rect.
// (Largest-by-bounding-box is wrong: a device screen can out-measure the blob.)
function findBlob(paths) {
  return paths[1] || null;
}

export function finish(svg, serviceLine) {
  const pal = SERVICE_PALETTES[serviceLine];
  if (!pal) throw new Error(`Unknown service line "${serviceLine}". Known: ${Object.keys(SERVICE_PALETTES).join(', ')}`);

  const snapped = snapFills(svg, ramp(pal));
  const metadata = (snapped.match(/<metadata>[\s\S]*?<\/metadata>/) || [''])[0];
  const body = snapped.slice(snapped.indexOf('>', snapped.indexOf('<svg')) + 1, snapped.lastIndexOf('</svg>')).replace(metadata, '');

  const paths = [...body.matchAll(/<path\b[^>]*\sd="([^"]+)"[^>]*\/>/g)].map((m) => ({ tag: m[0], d: m[1] }));
  const blob = findBlob(paths);
  if (!blob) throw new Error('No blob path found');

  const id = 'blobclip';
  const lines = runningBond({ w: 2048, h: 2048, brickW: 190, brickH: 76, gap: 10 }, pal.sceneryMid, 'stroke');
  const motif =
    `<clipPath id="${id}"><path d="${blob.d}"/></clipPath>` +
    `<g clip-path="url(#${id})" opacity="0.16">${lines}</g>`;
  const withMotif = body.replace(blob.tag, blob.tag + motif);

  const size = CANVAS.h;
  const x = (CANVAS.w - size) / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:c2pa="http://c2pa.org/manifest" width="${CANVAS.w}" height="${CANVAS.h}" viewBox="0 0 ${CANVAS.w} ${CANVAS.h}">` +
    metadata +
    `<rect width="${CANVAS.w}" height="${CANVAS.h}" fill="${pal.canvas}"/>` +
    `<svg x="${x}" y="0" width="${size}" height="${size}" viewBox="0 0 2048 2048" preserveAspectRatio="none">${withMotif}</svg>` +
    `</svg>\n`
  );
}

if (process.argv[1] && process.argv[1].endsWith('finish.mjs')) {
  const [, , file, line] = process.argv;
  if (!file || !line) {
    console.error('Usage: node engine/finish.mjs <recraft.svg> <marketing|back-office>');
    process.exit(2);
  }
  process.stdout.write(finish(readFileSync(file, 'utf8'), line));
}
