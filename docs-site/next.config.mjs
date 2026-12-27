import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@brikdesigns/bds'],
  async rewrites() {
    return [
      // Per-page Markdown for agents (#2616). `/docs/foundation/color.md`
      // serves the same page as Markdown instead of the rendered SPA. The
      // `content.md` segment is what the route handler slices off to recover
      // the page slug.
      //
      // Redirects win over this rewrite — measured on Next 16.3.4, and true
      // even when it is declared in `beforeFiles`. That is why every renamed
      // page below needs an explicit `.md` twin: `path-to-regexp` does not stop
      // at the dot, so the `/docs/primitives/:slug*` wildcard swallows
      // `/docs/primitives/shadow.md` and 308s it to a URL with no page behind it.
      {
        source: '/docs/:slug*.md',
        destination: '/llms.mdx/docs/:slug*/content.md',
      },
    ];
  },
  async redirects() {
    return [
      // Theming pages grouped into Client Themes, Archetypes and Blueprints
      // sections. Every rule has its `.md` twin (#2616).
      {
        source: '/docs/theming/theme-mode-resolution',
        destination: '/docs/theming/client-themes/theme-mode-resolution',
        permanent: true,
      },
      {
        source: '/docs/theming/theme-mode-resolution.md',
        destination: '/docs/theming/client-themes/theme-mode-resolution.md',
        permanent: true,
      },
      {
        source: '/docs/theming/theme-overrides',
        destination: '/docs/theming/client-themes/theme-overrides',
        permanent: true,
      },
      {
        source: '/docs/theming/theme-overrides.md',
        destination: '/docs/theming/client-themes/theme-overrides.md',
        permanent: true,
      },
      {
        source: '/docs/theming/scope-binding',
        destination: '/docs/theming/client-themes/scope-binding',
        permanent: true,
      },
      {
        source: '/docs/theming/scope-binding.md',
        destination: '/docs/theming/client-themes/scope-binding.md',
        permanent: true,
      },
      {
        source: '/docs/theming/test-brand-kits',
        destination: '/docs/theming/client-themes/test-brand-kits',
        permanent: true,
      },
      {
        source: '/docs/theming/test-brand-kits.md',
        destination: '/docs/theming/client-themes/test-brand-kits.md',
        permanent: true,
      },
      {
        source: '/docs/theming/layout-archetypes',
        destination: '/docs/theming/archetypes',
        permanent: true,
      },
      {
        source: '/docs/theming/layout-archetypes.md',
        destination: '/docs/theming/archetypes.md',
        permanent: true,
      },
      {
        source: '/docs/theming/navigation-archetypes',
        destination: '/docs/theming/archetypes/navigation',
        permanent: true,
      },
      {
        source: '/docs/theming/navigation-archetypes.md',
        destination: '/docs/theming/archetypes/navigation.md',
        permanent: true,
      },
      {
        source: '/docs/theming/footer-archetypes',
        destination: '/docs/theming/archetypes/footer',
        permanent: true,
      },
      {
        source: '/docs/theming/footer-archetypes.md',
        destination: '/docs/theming/archetypes/footer.md',
        permanent: true,
      },
      {
        source: '/docs/theming/blueprint-implementation',
        destination: '/docs/theming/blueprints/implementation',
        permanent: true,
      },
      {
        source: '/docs/theming/blueprint-implementation.md',
        destination: '/docs/theming/blueprints/implementation.md',
        permanent: true,
      },
      // The naming-conventions page moved to Build Standards (#2208). Keep the
      // old URL alive so external links (CLAUDE.md, bookmarks) don't 404.
      // MUST stay before the /docs/primitives/:slug* rule below — Next uses
      // first-match, and the wildcard would otherwise send it to a dead
      // /docs/foundation/naming-conventions.
      // Every RENAME here needs a `.md` twin declared beside it (#2616).
      // Redirects are matched before the Markdown rewrite, and the wildcard at
      // the bottom matches a `.md` suffix, so without the twins these old URLs
      // 308 the Markdown surface to destinations that have no page. The
      // wildcard itself needs no twin — it is a 1:1 passthrough, so
      // path-to-regexp carries the `.md` through to a real page.
      // The docs IA moved the Web Elements and React Reference pages into their
      // pillars (brik-bds#1070). Blueprints is back under Theming (it left for
      // Web Elements in #2818, which no longer exists); the three Web Elements
      // stubs and both index pages were deleted and land on the nearest live page.
      // Every rule has its `.md` twin (#2616).
      {
        source: '/docs/web-elements/blueprints',
        destination: '/docs/theming/blueprints',
        permanent: true,
      },
      {
        source: '/docs/web-elements/blueprints.md',
        destination: '/docs/theming/blueprints.md',
        permanent: true,
      },
      {
        source: '/docs/web-elements/sections',
        destination: '/docs/theming/blueprints',
        permanent: true,
      },
      {
        source: '/docs/web-elements/sections.md',
        destination: '/docs/theming/blueprints.md',
        permanent: true,
      },
      {
        source: '/docs/web-elements/components',
        destination: '/docs/components',
        permanent: true,
      },
      {
        source: '/docs/web-elements/components.md',
        destination: '/docs/components.md',
        permanent: true,
      },
      {
        source: '/docs/web-elements/emails',
        destination: '/docs/theming',
        permanent: true,
      },
      {
        source: '/docs/web-elements/emails.md',
        destination: '/docs/theming.md',
        permanent: true,
      },
      {
        source: '/docs/web-elements',
        destination: '/docs/theming/blueprints',
        permanent: true,
      },
      {
        source: '/docs/web-elements.md',
        destination: '/docs/theming/blueprints.md',
        permanent: true,
      },
      {
        source: '/docs/react-reference/hooks',
        destination: '/docs/components/hooks',
        permanent: true,
      },
      {
        source: '/docs/react-reference/hooks.md',
        destination: '/docs/components/hooks.md',
        permanent: true,
      },
      {
        source: '/docs/react-reference/patterns',
        destination: '/docs/patterns/recipes',
        permanent: true,
      },
      {
        source: '/docs/react-reference/patterns.md',
        destination: '/docs/patterns/recipes.md',
        permanent: true,
      },
      {
        source: '/docs/react-reference/utilities',
        destination: '/docs/build-standards/utilities',
        permanent: true,
      },
      {
        source: '/docs/react-reference/utilities.md',
        destination: '/docs/build-standards/utilities.md',
        permanent: true,
      },
      {
        source: '/docs/react-reference',
        destination: '/docs/components',
        permanent: true,
      },
      {
        source: '/docs/react-reference.md',
        destination: '/docs/components.md',
        permanent: true,
      },
      {
        source: '/docs/primitives/naming-conventions',
        destination: '/docs/build-standards',
        permanent: true,
      },
      {
        source: '/docs/primitives/naming-conventions.md',
        destination: '/docs/build-standards.md',
        permanent: true,
      },
      // The Shadow page was renamed to Elevation to match the Figma collection
      // name. MUST stay before the /docs/primitives/:slug* wildcard so the old
      // primitives URL lands on the live page in one hop, not a dead
      // /docs/foundation/shadow.
      {
        source: '/docs/primitives/shadow',
        destination: '/docs/foundation/elevation',
        permanent: true,
      },
      {
        source: '/docs/primitives/shadow.md',
        destination: '/docs/foundation/elevation.md',
        permanent: true,
      },
      {
        source: '/docs/foundation/shadow',
        destination: '/docs/foundation/elevation',
        permanent: true,
      },
      {
        source: '/docs/foundation/shadow.md',
        destination: '/docs/foundation/elevation.md',
        permanent: true,
      },
      // The Foundation section moved from /docs/primitives to /docs/foundation
      // (#2209) — the route named one Tier of the four the section documents.
      // Keep old URLs alive (CLAUDE.md, consumer docs, bookmarks).
      {
        source: '/docs/primitives',
        destination: '/docs/foundation',
        permanent: true,
      },
      {
        source: '/docs/primitives.md',
        destination: '/docs/foundation.md',
        permanent: true,
      },
      // BackgroundPattern was renamed Texture (brik-bds#3080).
      {
        source: '/docs/components/background-pattern',
        destination: '/docs/components/texture',
        permanent: true,
      },
      {
        source: '/docs/components/background-pattern.md',
        destination: '/docs/components/texture.md',
        permanent: true,
      },
      {
        source: '/docs/primitives/:slug*',
        destination: '/docs/foundation/:slug*',
        permanent: true,
      },
    ];
  },
};

export default withMDX(nextConfig);
