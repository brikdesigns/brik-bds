import { Fragment } from 'react';
import { parseHeadingAccent } from '../astro/heading-accent';

/**
 * Renders a section heading's text with `*word*` accents as `<em>`. Emits no
 * wrapper — a block places it inside its own `<h1>`/`<h2>`. Text nodes only, so a
 * CMS heading cannot become markup; a heading with no marker renders as the plain
 * string. React twin of `../astro/_HeadingAccent.astro`.
 */
export function HeadingAccent({ text }: { text: string }) {
  return (
    <>
      {parseHeadingAccent(text).map((segment, i) =>
        segment.accent ? <em key={i}>{segment.text}</em> : <Fragment key={i}>{segment.text}</Fragment>,
      )}
    </>
  );
}
