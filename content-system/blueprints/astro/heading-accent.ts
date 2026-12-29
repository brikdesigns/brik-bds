/**
 * Heading-accent parser for blueprint section headings.
 *
 * A heading is untrusted CMS text. `*word*` marks an accented word; this turns
 * the string into typed segments that each rail renders as text nodes (accent
 * segments inside `<em>`) — never an HTML string, never `set:html` — so nothing
 * in a heading can become markup.
 *
 * Convention (the only marker recognised; anything else is literal text):
 *   - `*word*`  — accent. The text between the stars is non-empty, has no `*`
 *                 inside, and starts and ends on a non-space character.
 *   - a lone `*` (e.g. "5* rated") and `**` stay literal.
 */
export type HeadingSegment = { readonly text: string; readonly accent: boolean };

const ACCENT = /(?<!\*)\*([^*\s](?:[^*]*[^*\s])?)\*(?!\*)/g;

export function parseHeadingAccent(heading: string): HeadingSegment[] {
  const segments: HeadingSegment[] = [];
  let last = 0;
  for (const match of heading.matchAll(ACCENT)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ text: heading.slice(last, index), accent: false });
    segments.push({ text: match[1], accent: true });
    last = index + match[0].length;
  }
  if (last < heading.length) segments.push({ text: heading.slice(last), accent: false });
  return segments;
}

/** The heading with accent markers removed — for `aria-label`s and other plain-text uses. */
export function plainText(heading: string): string {
  return parseHeadingAccent(heading)
    .map((s) => s.text)
    .join('');
}

/**
 * Value for the page-level `data-heading-accent` attribute, or `undefined` when
 * nothing should be stamped. The default (`italic`, or unset) stamps nothing, so
 * default output stays byte-identical. The site layout spreads
 * `{ 'data-heading-accent': headingAccentAttribute(theme) }` on a root.
 */
export function headingAccentAttribute(theme: {
  readonly headingAccent?: 'italic' | 'color' | 'both';
}): 'color' | 'both' | undefined {
  return theme.headingAccent === 'color' || theme.headingAccent === 'both'
    ? theme.headingAccent
    : undefined;
}
