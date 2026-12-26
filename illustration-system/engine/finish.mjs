// finish.mjs — clean-up step for a Recraft vector scene (brik-bds#1203 flow).
//
// Recraft draws the scene; this snaps its colours to a BDS service ramp, adds a
// few sparse brick clusters to the blob, and scales the art onto a 16:9 hero
// canvas. A person then reviews the result in Figma.
//
// The brick motif follows the Brand Kit hero (Figma "❖ Brik Brand Kit", node
// 24857:120): two or three small open-line clusters in open wall space, one
// shade off the blob colour — never a full brick tile.
//
// Usage:
//   node engine/finish.mjs <recraft.svg> <marketing|back-office> [--zoom 1.2] [--bricks x,y[,flip];x,y] > examples/<name>.svg
//   Brick positions are in the Recraft 2048×2048 space (top-left of a cluster).

import { readFileSync } from 'node:fs';
import { SERVICE_PALETTES } from './palettes.mjs';

const CANVAS = { w: 1600, h: 900 };
const SRC = 2048;
// A colour within this RGB distance of a ramp stop snaps to it. Skin, hair and
// warm accents sit further away and are kept, as in the compose engine.
const SNAP_DISTANCE = 40;
// How far the brick lines move from the blob colour toward the canvas colour.
// The Brand Kit hero sits at about 0.12 (#2a5542 lines → #3f6d4a).
const BRICK_TINT = 0.14;

const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbToHex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const parseFill = (tag) => {
  const m = tag.match(/fill="(#[0-9a-f]{6}|rgb\((\d+),(\d+),(\d+)\))"/i);
  if (!m) return null;
  return m[2] ? [+m[2], +m[3], +m[4]] : hexToRgb(m[1]);
};

function ramp(pal) {
  const hexes = new Set(
    [pal.garmentLight, pal.garmentMid, pal.garmentDark, pal.garmentAccent, pal.sceneryMid,
      pal.sceneryLight, pal.sceneryLightest, pal.backdrop, pal.canvas, pal.ink].map((h) => h.toLowerCase()),
  );
  return [...hexes].map((h) => ({ hex: h, rgb: hexToRgb(h) }));
}

// A grey (max − min channel below this) is off-palette in a monochromatic hero:
// Recraft draws desks, chairs and stands in neutral greys. It takes the ramp
// stop nearest in luminance instead, so it keeps its light/dark role.
const NEUTRAL_CHROMA = 40;
const luminance = (c) =>
  c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; })
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);

function snapFills(svg, stops) {
  return svg.replace(/fill="rgb\((\d+),(\d+),(\d+)\)"/g, (m, r, g, b) => {
    const c = [+r, +g, +b];
    let best = null;
    for (const s of stops) {
      const d = dist(c, s.rgb);
      if (!best || d < best.d) best = { d, hex: s.hex };
    }
    if (best.d <= SNAP_DISTANCE) return `fill="${best.hex}"`;
    if (Math.max(...c) - Math.min(...c) >= NEUTRAL_CHROMA) return m;
    const l = luminance(c);
    const byLum = stops.reduce((a, s) => (Math.abs(luminance(s.rgb) - l) < Math.abs(luminance(a.rgb) - l) ? s : a));
    return `fill="${byLum.hex}"`;
  });
}

// One open-line brick cluster, traced from the Brand Kit hero: three mortar
// lines of uneven length with the head joints between them. Units are the
// reference's pixels; k scales them into the 2048 source space.
const CLUSTER = {
  h: [[0, 21, 97], [14, 41, 106], [22, 62, 68]], // [x0, y, x1]
  v: [[55, 0, 21], [35, 21, 41], [76, 21, 41], [55, 41, 62]], // [x, y0, y1]
};
function brickCluster(x, y, color, flip = false, k = 2.2) {
  const W = 106;
  const fx = (v) => (flip ? W - v : v);
  const line = (x1, y1, x2, y2) =>
    `<line x1="${x + fx(x1) * k}" y1="${y + y1 * k}" x2="${x + fx(x2) * k}" y2="${y + y2 * k}"/>`;
  return (
    `<g stroke="${color}" stroke-width="${2.2 * k}" stroke-linecap="square" fill="none">` +
    CLUSTER.h.map(([a, yy, b]) => line(a, yy, b, yy)).join('') +
    CLUSTER.v.map(([xx, a, b]) => line(xx, a, xx, b)).join('') +
    `</g>`
  );
}

function parseBricks(spec) {
  if (!spec) return [];
  return spec.split(';').map((p) => {
    const [x, y, flip] = p.split(',');
    return { x: +x, y: +y, flip: flip === 'flip' };
  });
}

export function finish(svg, serviceLine, { zoom = 1.2, bricks = [] } = {}) {
  const pal = SERVICE_PALETTES[serviceLine];
  if (!pal) throw new Error(`Unknown service line "${serviceLine}". Known: ${Object.keys(SERVICE_PALETTES).join(', ')}`);

  const snapped = snapFills(svg, ramp(pal));
  const metadata = (snapped.match(/<metadata>[\s\S]*?<\/metadata>/) || [''])[0];
  const body = snapped.slice(snapped.indexOf('>', snapped.indexOf('<svg')) + 1, snapped.lastIndexOf('</svg>')).replace(metadata, '');

  // Recraft draws a full-canvas background path first, then the blob.
  // (Largest-by-bounding-box is wrong: a device screen can out-measure the blob.)
  const paths = [...body.matchAll(/<path\b[^>]*\sd="([^"]+)"[^>]*\/>/g)].map((m) => m[0]);
  const [bg, blob] = paths;
  if (!bg || !blob) throw new Error('Expected a background path and a blob path');
  const canvas = parseFill(bg) || hexToRgb(pal.canvas);
  const blobFill = parseFill(blob);
  if (!blobFill) throw new Error('Blob path has no solid fill');

  const brickColor = rgbToHex(blobFill.map((v, i) => v + (canvas[i] - v) * BRICK_TINT));
  const motif = bricks.map((b) => brickCluster(b.x, b.y, brickColor, b.flip)).join('');
  const withMotif = body.replace(blob, blob + motif);

  // Recraft leaves wide empty margins in its square; zoom crops them so the
  // scene fills the hero's height, as the Brand Kit hero does.
  const size = CANVAS.h * zoom;
  const x = (CANVAS.w - size) / 2;
  const y = (CANVAS.h - size) / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:c2pa="http://c2pa.org/manifest" width="${CANVAS.w}" height="${CANVAS.h}" viewBox="0 0 ${CANVAS.w} ${CANVAS.h}">` +
    metadata +
    `<rect width="${CANVAS.w}" height="${CANVAS.h}" fill="${rgbToHex(canvas)}"/>` +
    `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 ${SRC} ${SRC}" preserveAspectRatio="none">${withMotif}</svg>` +
    `</svg>\n`
  );
}

if (process.argv[1] && process.argv[1].endsWith('finish.mjs')) {
  const args = process.argv.slice(2);
  const opt = (name) => {
    const i = args.indexOf(name);
    return i === -1 ? undefined : args.splice(i, 2)[1];
  };
  const zoom = opt('--zoom');
  const bricks = opt('--bricks');
  const [file, line] = args;
  if (!file || !line) {
    console.error('Usage: node engine/finish.mjs <recraft.svg> <marketing|back-office> [--zoom 1.2] [--bricks x,y[,flip];x,y]');
    process.exit(2);
  }
  process.stdout.write(
    finish(readFileSync(file, 'utf8'), line, { zoom: zoom ? +zoom : undefined, bricks: parseBricks(bricks) }),
  );
}
