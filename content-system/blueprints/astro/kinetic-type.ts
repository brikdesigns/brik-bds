/**
 * Kinetic-type runtime — the one module behind `reveal: 'kinetic'`
 * (ADR-039 § B1, #3504). The heading's lines enter one after another.
 *
 * Where a line breaks depends on the rendered layout (font, width), which only
 * the browser knows, so this module measures it. It finds every heading inside an
 * element carrying `bds-block-reveal--kinetic`, wraps each rendered line in a
 * `<span class="bds-block-reveal__line" data-bds-kinetic-line="N">`, and flags the
 * heading `data-bds-kinetic-active` (lines held back) then `data-bds-kinetic-play`
 * once it enters view. `BlockReveal.css` turns that into the entrance via the
 * existing `bds-slide-up` keyframe and `--stagger-*` delays; this module writes no
 * style and owns no duration.
 *
 * One accessible name (ADR-039 § B4): the heading's own text nodes are split in
 * place, never copied or hidden, so its text is the authored text, once, and no
 * `aria-*` is written.
 *
 * Reduced motion: `initKineticType` returns without splitting, so the whole heading
 * stays plain static text. That is also the no-JavaScript state.
 *
 * Self-contained on purpose: no imports, so the shipped file runs in a consumer's
 * Astro build and in the React rail (`BlockReveal`) unchanged.
 */

/** The last `--stagger-*` step; a later line settles at it, as `bds-block-reveal--stagger` does. */
export const KINETIC_MAX_STEP = 6;

export const KINETIC_SELECTOR = '.bds-block-reveal--kinetic';
const HEADINGS = 'h1,h2,h3,h4,h5,h6';
const LINE_CLASS = 'bds-block-reveal__line';

/** Tops closer than this fraction of a line's height are the same line. */
const SAME_LINE = 0.5;

/**
 * Numbers lines from 1 in reading order: each entry is the 1-based stagger step of
 * the matching top, capped at `KINETIC_MAX_STEP`. `lineHeight` sets how close two
 * tops must be to count as one line (default 1, i.e. half a unit apart).
 */
export function lineSteps(tops: number[], lineHeight = 1): number[] {
  const tolerance = lineHeight * SAME_LINE;
  const lines: number[] = [];
  [...tops].sort((a, b) => a - b).forEach((top) => {
    if (lines.length === 0 || top - lines[lines.length - 1] > tolerance) lines.push(top);
  });
  return tops.map((top) => {
    const index = lines.findIndex((line) => Math.abs(top - line) <= tolerance);
    return Math.min(index + 1, KINETIC_MAX_STEP);
  });
}

type Segment = { text: Text; start: number; end: number; top: number; height: number };

/** Every run of one rendered line inside `heading`'s text nodes, whitespace at the edges left out. */
function measure(heading: HTMLElement): Segment[] {
  const doc = heading.ownerDocument;
  const walker = doc.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);

  const segments: Segment[] = [];
  const range = doc.createRange();
  for (const text of texts) {
    let current: Segment | null = null;
    for (let i = 0; i < text.data.length; i += 1) {
      if (/\s/.test(text.data[i])) continue;
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const { top, height } = range.getBoundingClientRect();
      if (current && Math.abs(top - current.top) <= current.height * SAME_LINE) {
        current.end = i + 1;
      } else {
        current = { text, start: i, end: i + 1, top, height };
        segments.push(current);
      }
    }
  }
  return segments;
}

/** Wraps each measured line; returns a function that puts the heading back as authored. */
function split(heading: HTMLElement): () => void {
  const segments = measure(heading);
  if (segments.length === 0) return () => {};
  const steps = lineSteps(
    segments.map((s) => s.top),
    Math.min(...segments.map((s) => s.height)),
  );
  const doc = heading.ownerDocument;
  const range = doc.createRange();
  // Last first: wrapping splits a text node, which would shift the offsets of every later segment in it.
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const { text, start, end } = segments[i];
    const span = doc.createElement('span');
    span.className = LINE_CLASS;
    span.setAttribute('data-bds-kinetic-line', String(steps[i]));
    range.setStart(text, start);
    range.setEnd(text, end);
    range.surroundContents(span);
  }
  heading.setAttribute('data-bds-kinetic-active', '');

  return () => {
    heading.querySelectorAll(`.${LINE_CLASS}`).forEach((span) => span.replaceWith(...span.childNodes));
    heading.normalize();
    heading.removeAttribute('data-bds-kinetic-active');
    heading.removeAttribute('data-bds-kinetic-play');
    heading.removeAttribute('data-bds-kinetic-settled');
  };
}

/**
 * Starts the runtime on every kinetic heading under `root` (or `root` itself when
 * marked). Returns a cleanup that restores each heading exactly as authored. Safe
 * to call more than once: a heading already split is skipped.
 */
export function initKineticType(root: ParentNode = document, win: Window = window): () => void {
  if (win.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const stops: Array<() => void> = [];
  let stopped = false;
  const hosts: HTMLElement[] = [];
  if (typeof HTMLElement !== 'undefined' && root instanceof HTMLElement && root.matches(KINETIC_SELECTOR)) hosts.push(root);
  root.querySelectorAll<HTMLElement>(KINETIC_SELECTOR).forEach((el) => hosts.push(el));

  const start = (heading: HTMLElement) => {
    if (heading.hasAttribute('data-bds-kinetic-active')) return;
    let undo = split(heading);
    let width = heading.clientWidth;
    let frame = 0;

    // A narrower or wider heading breaks lines elsewhere: re-split, without replaying.
    const onResize = () => {
      if (heading.clientWidth === width) return;
      win.cancelAnimationFrame(frame);
      frame = win.requestAnimationFrame(() => {
        width = heading.clientWidth;
        undo();
        undo = split(heading);
        heading.setAttribute('data-bds-kinetic-play', '');
        heading.setAttribute('data-bds-kinetic-settled', '');
      });
    };
    win.addEventListener('resize', onResize);

    const play = () => heading.setAttribute('data-bds-kinetic-play', '');
    let observer: IntersectionObserver | null = null;
    const Observer = (win as Window & typeof globalThis).IntersectionObserver;
    if (typeof Observer === 'function') {
      observer = new Observer((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer?.disconnect();
        play();
      });
      observer.observe(heading);
    } else {
      play();
    }

    stops.push(() => {
      win.removeEventListener('resize', onResize);
      win.cancelAnimationFrame(frame);
      observer?.disconnect();
      undo();
    });
  };

  // Measure once fonts have loaded: a late web font moves every line break.
  const run = () => {
    if (stopped) return;
    hosts.forEach((host) => {
      if (host.matches(HEADINGS)) start(host);
      host.querySelectorAll<HTMLElement>(HEADINGS).forEach(start);
    });
  };
  const fonts = win.document.fonts;
  if (fonts && fonts.ready) void fonts.ready.then(run);
  else run();

  return () => {
    stopped = true;
    stops.splice(0).forEach((stop) => stop());
  };
}
