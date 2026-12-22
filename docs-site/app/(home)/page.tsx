import Link from 'next/link';
import { Icon } from '@brikdesigns/bds';
import { SPACES, spaceUrl } from '@/lib/spaces';

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center px-6 py-24">
      <h1 className="mb-4 text-center text-4xl font-semibold tracking-tight md:text-5xl">
        Brik Design System
      </h1>
      <p className="mb-8 max-w-2xl text-center text-lg text-fd-muted-foreground">
        Foundations, components, and patterns for building Brik products and
        client sites. Storybook is the playground; this is the guidance layer.
      </p>
      <div className="mb-16 flex gap-3">
        <Link
          href="/docs"
          className="rounded-md bg-fd-primary px-5 py-2.5 font-medium text-fd-primary-foreground transition hover:opacity-90"
        >
          Read the docs
        </Link>
        <a
          href="https://storybook.brikdesigns.com"
          className="rounded-md border border-fd-border px-5 py-2.5 font-medium transition hover:bg-fd-muted"
        >
          Open Storybook
        </a>
      </div>
      <ul className="grid w-full max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SPACES.map((space) => (
          <li key={space.title}>
            <Link
              href={spaceUrl(space)}
              className="flex h-full flex-col gap-2 rounded-lg border border-fd-border bg-fd-card p-5 transition hover:bg-fd-accent"
            >
              <span className="flex items-center gap-2 font-medium">
                <Icon icon={space.icon} aria-hidden />
                {space.title}
              </span>
              <span className="text-sm text-fd-muted-foreground">{space.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
