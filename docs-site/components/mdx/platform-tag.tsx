interface PlatformTagProps {
  platform: 'product' | 'web' | 'both';
  /** Short caveat shown after the label, e.g. a behaviour that needs the React component. */
  note?: string;
}

const LABELS = {
  product: 'Product',
  web: 'Web',
  both: 'Product + Web',
} as const;

/**
 * Consumption-platform tag for a component page. Placed once under the page
 * heading: Product (Next.js app), Web (Astro marketing site), or Both.
 * Lives in the page body, not frontmatter — fumadocs-content.md allows only
 * `title` and `description`.
 */
export function PlatformTag({ platform, note }: PlatformTagProps) {
  return (
    <p className="my-4 flex flex-wrap items-baseline gap-x-2 text-sm">
      <span className="text-xs font-medium uppercase tracking-wide text-fd-muted-foreground">
        Platform
      </span>
      <span className="rounded-md border border-fd-border px-2 py-0.5 font-mono text-sm text-fd-foreground">
        {LABELS[platform]}
      </span>
      {note ? <span className="text-fd-muted-foreground">{note}</span> : null}
    </p>
  );
}
