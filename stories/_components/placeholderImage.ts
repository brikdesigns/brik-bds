import type { FrameRatio } from '../../components/ui/Frame';

/**
 * Story-only image placeholder — a deterministic SVG data URI (no network)
 * whose viewBox matches a `FrameRatio` slug, so a placeholder dropped into a
 * `<Frame ratio="…">` / `<Image ratio="…">` is already the right shape and is
 * never cropped by `fit="cover"`. Hex values are image content, not UI chrome.
 *
 * Replaces the per-file hand-built SVGs, which each hard-coded one viewBox
 * (4:3, 16:9 …) regardless of the ratio they were rendered at.
 */
const DIMENSIONS: Record<FrameRatio, [number, number]> = {
  '1-1': [1, 1],
  '3-2': [3, 2],
  '2-3': [2, 3],
  '4-3': [4, 3],
  '3-4': [3, 4],
  '4-5': [4, 5],
  '16-9': [16, 9],
  '9-16': [9, 16],
  '21-9': [21, 9],
  square: [1, 1],
  'photo-landscape': [3, 2],
  'photo-portrait': [2, 3],
  cinema: [16, 9],
  portrait: [3, 4],
  landscape: [4, 3],
  wide: [16, 9],
  ultrawide: [21, 9],
};

/** Long edge of the generated viewBox, in user units. */
const LONG_EDGE = 800;

export function placeholderImage(ratio: FrameRatio = '4-3', label?: string): string {
  const [rw, rh] = DIMENSIONS[ratio];
  const scale = LONG_EDGE / Math.max(rw, rh);
  const w = Math.round(rw * scale);
  const h = Math.round(rh * scale);
  const short = Math.min(w, h);
  const text = label ?? ratio.replace('-', ' : ');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">` +
    `<rect width="${w}" height="${h}" fill="#d8e4d4"/>` +
    `<circle cx="${Math.round(w * 0.8)}" cy="${Math.round(h * 0.22)}" r="${Math.round(short * 0.07)}" fill="#f2e9c9"/>` +
    `<path d="M0 ${h}L${Math.round(w * 0.3)} ${Math.round(h * 0.55)}L${Math.round(w * 0.52)} ${Math.round(h * 0.8)}L${Math.round(w * 0.7)} ${Math.round(h * 0.62)}L${w} ${h}Z" fill="#5f7a56"/>` +
    `<text x="${w / 2}" y="${Math.round(h * 0.5)}" text-anchor="middle" font-family="sans-serif" font-size="${Math.round(short * 0.08)}" fill="#2f3f2b">${text}</text>` +
    `</svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
