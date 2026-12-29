---
name: Storybook MDX recipe (BDS)
description: Canonical recipe for components/ui/<Component>/<Component>.mdx pages, plus the writing and formatting rules and the guidance-page template for every Storybook docs surface. Six-section shape, banned sections, callouts, code-block language tags, history placement, ADR-006/007 same-words-different-layers reconciliation.
type: reference
scope: brik-bds
applies-to: "**/components/ui/**/*.mdx, **/stories/**/*.mdx, **/content-system/**/*.mdx"
retrieved-via: brik-rag query "storybook mdx recipe standard"
last-verified: 2026-12-29
---

# Storybook MDX recipe (BDS)

Rules for `components/ui/**/*.mdx` and other Storybook documentation MDX in this repo. Source of truth lives in this file; agents retrieve via `brik-rag query "storybook mdx recipe standard"`.

**Out of scope:** story file shape (see [storybook-story-shape](./storybook-story-shape.md)); component build rules (see [component-build](./component-build.md)).

**Authoritative ADR:** [ADR-007](../../docs/adrs/ADR-007-storybook-page-recipe.md) is the governing decision; the recipe + acceptance criteria below are the operational expression. The lint script `scripts/lint-storybook-recipe.js` enforces conformance on pre-commit + CI.

## The recipe — required structure for every `components/ui/{Component}/{Component}.mdx`

```mdx
import { Meta, Canvas, ArgTypes } from '@storybook/addon-docs/blocks';
import { ComponentLinks } from '../../../.storybook/blocks/ComponentLinks';
import * as Stories from './{Component}.stories';

<Meta of={Stories} />

# {Component name}

<ComponentLinks slug="{component-slug}" />

One- or two-sentence description. What it does, not when to use it.

## Default

<Canvas of={Stories.Default} />

{/* `## Variants` — conditionally required, see below */}

{/* `## Patterns` — conditionally required, see below */}

## Props

<ArgTypes of={Stories} />
```

That's the **canonical shape**: Title → Links → Description → Default → (Variants) → (Patterns) → Props. Only `## Default` and `## Props` are unconditional; `## Variants` and `## Patterns` are each conditional on the component shipping the matching story class. Three optional sections can sit between Props and end-of-file, each fixed in position when present:

> **Legacy `## Playground` accepted.** Files migrated before the 2026-05-18 amendment ship `## Playground` + `export const Playground` instead of `## Default` + `export const Default`. The lint accepts either as the first required section. New components MUST use `## Default`. See [ADR-010 §3 amendment](../../docs/adrs/ADR-010-storybook-axes-of-information.md).

- `## Variants` — **conditionally required**. Include IFF the matching `*.stories.tsx` ships ≥1 Q3 semantic-variant story (one per meaningful visual/behavioral state). A **single-appearance component** — a fixed-glyph or single-visual-state affordance whose only story is the `Default`/`Playground` sandbox (state is Controls-only) — has no Q3 story, so it omits the section entirely. `CloseButton` is the reference omit case (a fixed "X" dismiss glyph; `label` + `disabled` are Controls, not variants). When present, `## Variants` sits between `## Default` and `## Props` and must contain at least one `<Canvas>`. **Never contrive a variant story to fill the section** — see [story-shape standard §Don't contrive Q4 stories to satisfy lint](./storybook-story-shape.md) (the same rule applies to Q3 variants).
- `## Patterns` — **conditionally required**. Include IFF the matching `*.stories.tsx` ships any Q4 (irreducible composition) or Q5 (`play`-only interaction) story per ADR-010. If the component has only Q3 semantic-variant stories, omit the section entirely. When present, it sits between `## Variants` and `## Props` and must contain at least one `<Canvas>`. **Never invent a Q4 story to make this section non-empty** — see [story-shape standard §Don't contrive Q4 stories to satisfy lint](./storybook-story-shape.md).
- `## CSS Override API` — table of component-scoped CSS variables, with one example. Required if the component exposes any.
- `## Notes` — short call-outs (deprecations, browser caveats, peer-component pointers). Three or fewer items per page.

Nothing else. No `## Usage`, no `## When to use`, no `## Tokens`, no `## Source attribution`.

### When `## Patterns` belongs in the file

```mdx
## Variants
### Warning
<Canvas of={Stories.Warning} />

## Patterns
<Canvas of={Stories.OnboardingChecklist} />   {/* Q4 — args can't express */}

## Props
```

### When it doesn't

```mdx
## Variants
### Announcement
<Canvas of={Stories.Announcement} />
### Information
<Canvas of={Stories.Information} />

{/* No ## Patterns — Banner has no Q4/Q5 stories; dismissibility is Q2 via onDismiss Control */}

## Props
```

Banner is the gold-standard reference for the omit case (see [#605](https://github.com/brikdesigns/brik-bds/issues/605)).

## Why this shape — `<ComponentLinks>` as the connector

Storybook owns live demos + the prop API. The docs site at [design.brikdesigns.com](https://design.brikdesigns.com) owns when-to-use, anatomy, design rationale, accessibility narrative. `<ComponentLinks slug="..." />` renders the triple-link header (`Source code | Usage guidelines | Accessibility`) on every page so a reader hitting the Storybook page always knows where the deeper guidance is.

The split:

| Surface | Owns |
|---|---|
| Storybook | Live demos, prop API, copy-pasteable code, accessibility test stories, visual regression |
| docs-site | When-to-use, anatomy, design rationale, comparisons, accessibility narrative, theming guidance |

Carbon does the same split — `react.carbondesignsystem.com` (Storybook) vs `carbondesignsystem.com/components/{name}` (design docs). The triple-link header is the load-bearing connector that keeps both surfaces consistent.

> **Two surfaces, one gate.** A `<ComponentLinks slug="{slug}" />` block **requires** a matching docs-site page at `docs-site/content/docs/components/{slug}.mdx` — its "Usage guidelines" / "Accessibility" links resolve there. [`scripts/lint-doc-links.js`](../../scripts/lint-doc-links.js) hard-fails any Storybook MDX whose `slug` has no docs-site page. **Authoring a component's Storybook MDX therefore always includes authoring (or reusing) its docs-site page** — it's a two-surface deliverable, not one. To point at a page whose filename differs from the component directory, set `slug` to the existing page and use the `name=` prop for the source-code link (e.g. `Icon` → `<ComponentLinks slug="icons" name="Icon" />`, resolving `icons.mdx`). Components with a known-missing docs page live on the acknowledged-debt allowlist in `lint-doc-links.js` (tracked in [#1229](https://github.com/brikdesigns/brik-bds/issues/1229)); that list can only shrink.

## Banned patterns — rejected by lint or PR review

| Pattern | Why banned |
|---|---|
| `---` dividers | H2 spacing already provides section boundaries (`margin-top: 48px` in `storybook-overrides.css`); dividers are chrome the typography contract already handles |
| `## Usage` code-only section | Duplicates what `<Canvas>` shows in source view; the chosen import path drifts (`@brik/bds` vs `@brikdesigns/bds`) |
| `## When to use` / `## When NOT to use` | Belongs on docs-site (`/docs/components/{slug}`), not Storybook |
| `## Source attribution`, deep design narrative | Same — docs-site |
| `## Tokens` listing | Storybook is for demos, not token enumeration. Link to `/docs/foundation/color` if needed |
| Emoji in headings | Already in legacy CONTENT-GUIDE; reaffirmed |
| Skipped heading levels (`# → ###`) | H1 → H2 → H3, never jump. H1 is the page title only; nothing else uses H1 |
| Inline `<table>` HTML | Use markdown tables in MDX; use `docTable/docTh/docTd` helpers from `stories/foundation/_components/docTableStyles.ts` for TSX dashboards |
| Bare triple-backtick code blocks | Tag the language; the tag list is [fumadocs-content § Code blocks](./fumadocs-content.md#code-blocks--always-language-tagged) |

## Writing and formatting — every Storybook page

These rules apply to every Storybook docs surface: component MDX, guidance MDX (below), and the `parameters.docs.description` strings in `*.stories.tsx`. A reader should find the answer on a page in under 30 seconds.

The shared writing rules are single-sourced in [fumadocs-content § Writing](./fumadocs-content.md#writing--short-current-said-once) and bind Storybook too: lead with the rule, one idea per paragraph, name the subject in each section's first sentence, say it once, write the current rule rather than its history, and make counts match what they count. Storybook adds the rules below.

### Structure

| Rule | Do | Don't |
|---|---|---|
| Headings carry structure | `##` for sections, `###` for subsections | A bold line standing in for a heading |
| Short paragraphs | 1–3 sentences | A paragraph mixing two concepts |
| Lists for related points | Bullets for related items, numbers for steps | A comma-chained sentence of five items |
| Tables for comparisons | A table when three or more items share attributes, and for every decision guide | The same comparison written as prose |
| Distinctions stand alone | The key distinction gets its own bullet or table row | A rule buried in a parenthetical or a trailing clause |
| Bold is for one key term | Bold the term the paragraph is about | Bold whole sentences for emphasis |

### Headings

- In-page `##` and `###` headings are sentence case, matching [fumadocs-content § Heading and title copy](./fumadocs-content.md#heading-and-title-copy--scannable-labels). The recipe's fixed H2s (`Default`, `Variants`, `Patterns`, `Props`, `CSS Override API`, `Notes`) keep their spelling.
- A heading is a label, not a sentence. Move any qualifier after an em dash into the section's first sentence.

### History, tickets, and renames

History stays out of the reading flow. ADR numbers, issue numbers, renames, and retired names go in one place at the end of the page:

| Page type | Where history goes |
|---|---|
| Component page | `## Notes`, three items or fewer |
| Guidance page | `## History`, the last section |
| Story description | Nowhere — link the ADR or issue from the MDX instead |

A retired name appears in the body only where a reader might still meet it in code.

### Code

| Code shows | Use |
|---|---|
| A story's own markup | `<Canvas of={Stories.X} />` — its Show code panel already carries the source. Don't repeat it in a fence |
| A story's source without the render | `<Source of={Stories.X} />` |
| Anything not tied to a story (install, imports, CSS) | A fenced block with a language tag |

Keep a fenced block short enough to read without scrolling: one idea per block, split install from usage.

### Story descriptions

`parameters.docs.description.component` and `.story` are one or two sentences saying what the story shows. Long explanation, rationale, and decision guidance go in the MDX page or on docs-site, never in a CSF string.

## H2 section names vs story export names — same words, different layers

This is the highest-friction collision in the system. ADR-006 bans `Variants` / `Tones` / `Patterns` as **story export names**. ADR-007 (this recipe) treats both `## Variants` and `## Patterns` as **conditionally required** MDX H2 sections — present only when the component ships the matching story class.

| Layer | This recipe (`*.mdx`) | [story-shape standard](./storybook-story-shape.md) (`*.stories.tsx`) |
|---|---|---|
| `## Variants` H2 | **Conditional** — include only when ≥1 Q3 variant story exists (omit for single-appearance components) | n/a |
| `## Patterns` H2 | **Conditional** — include only when Q4/Q5 stories exist | n/a |
| `export const Variants` | n/a | **Banned** |
| `export const Tones` | n/a | **Banned** |
| `export const Patterns` | n/a | **Banned** |
| `export const Default` | Referenced via `<Canvas of={Stories.Default} />` | **Required** (`Playground` accepted as legacy on grandfathered files) |
| `export const Warning`, `Error`, etc. | Referenced via `<Canvas of={Stories.Warning} />` under `## Variants` | **Required** (one per meaningful state) |

A new component written under both standards looks like this:

```tsx
// {Component}.stories.tsx
export const Default = ...         // canonical sandbox
export const Warning = ...         // per-state, named after the state
export const Error = ...
export const OnboardingChecklist = ...   // irreducible composition
```

```mdx
{/* {Component}.mdx */}
## Default
<Canvas of={Stories.Default} />

## Variants
### Warning
<Canvas of={Stories.Warning} />
### Error
<Canvas of={Stories.Error} />

## Patterns
<Canvas of={Stories.OnboardingChecklist} />
```

Both standards satisfied. Recipe lint passes. Story-shape rule passes.

## Callouts — minimal vocabulary

Carbon uses italicized `_Note: …_` and nothing else. Brik adopts the same minimal vocabulary plus the structural `blockquote` primitive:

```mdx
> **Note** — One short sentence about a non-obvious behavior.

> **Warning** — One short sentence about a footgun.
```

Both render through the `blockquote` chrome, styled per the visual contract in ADR-007. **No admonition components, no toast components, no tip/info/danger/success matrix.** If you need more, write a docs-site page and link it from the description.

## Visual contract — what the rendering layer guarantees

The recipe is content-shape; the rendering layer is ADR-007's visual contract — what `h1` / `h2` / `pre` / `<Canvas>` / `<ArgTypes>` are *supposed* to look like in light + dark + Client Sim themes. Authors don't need to think about it as long as they stay inside the recipe. If a page looks broken in one theme but not another, that's a contract bug — file it against ADR-007's visual-contract table, not the page itself.

The one rule that affects authoring: **never override visual treatment from inside MDX.** No inline `style=`, no per-page CSS classes that bypass the contract. The contract is the contract.

## Foundation pages — token category template

Token / foundation pages (Color, Typography, Spacing, etc.) follow a tighter shape because they're not component pages:

```mdx
# {Token category name}

What this token category controls and how it fits the system.

## Semantic tokens

{Content — tables, React components, or grids}

### {Subcategory if needed}

{Content}

## Primitives

{Scale tables or visualizations}
```

No `<ComponentLinks>` block (no component to link to). No `## Variants` / `## Patterns` (no stories to demo). The rest of the rules (heading hierarchy, banned patterns, callouts) apply.

## Dashboard pages — interactive dev tools

TSX story pages that render dashboards (`HealthDashboard`, `TokenCoverage`, `ContrastCompliance`, `ThemeSwitcher`):

- Use `docTable` / `docTh` / `docTd` from [`stories/foundation/_components/docTableStyles.ts`](../../stories/foundation/_components/docTableStyles.ts) for all tables
- Section headings rendered as styled `<h2>` elements (not markdown)
- Metric cards use consistent padding / radius tokens
- Tagged `['!manifest']` if they're tools rather than docs

These pages are exempt from the six-section recipe — they're dev tools, not component documentation. The visual contract still applies.

## Guidance pages — non-component MDX

A guidance page explains a concept or helps a reader choose, rather than documenting one component. The current guidance pages are `stories/Welcome.mdx`, `components/ui/Chart/ChartOverview.mdx`, and `components/ui/ReadModePage/ReadModePage.mdx`. The recipe lint does not check them, so the author holds this shape.

```mdx
import { Meta, Canvas } from '@storybook/addon-docs/blocks';

<Meta title="Section/Page name" />

# {Specific title}

One sentence: what this page is about and why it matters.

## {Decision guide}

| I want to… | Use |
|---|---|

## {Concept}

{One concept per heading. Short definition, then a table or bullets.}

<Canvas of={Stories.X} />

## Related

- [Docs-site page](https://design.brikdesigns.com/docs/…) — one-line summary

## History
```

| Section | Required | Notes |
|---|---|---|
| H1 + one-sentence summary | Yes | The summary is one sentence, 25 words or fewer |
| Decision guide | Yes, when the page helps a reader choose | Always a table. Name it for the reader's question (`Find what you need`, `Choose a chart`) |
| Concept sections | Yes | One concept per `##`. A distinction between two easily confused terms gets its own `###` |
| Live examples | When a story exists | `<Canvas>` or `<Source>`. Never invent a story to fill the slot |
| Related | Optional | Links out, each with a one-line summary |
| History | Optional | Always last. ADRs, renames, ticket numbers |

**When to use a component** still lives on docs-site: a guidance page may carry a decision table, but never a `## When to use` section for one component. The `---` divider ban and the callout vocabulary apply here too.

## Stub pattern — content that has moved to docs-site

When narrative content moves to docs-site, leave a one-page MDX with:

```mdx
import { Meta } from '@storybook/addon-docs/blocks';

<Meta title="Content-System/Industries/dental" />

# Dental

This page has moved. Read the canonical version at [design.brikdesigns.com/docs/content-system/industries/dental](https://design.brikdesigns.com/docs/content-system/industries/dental).
```

Why: search engines, agent MCP queries, and old Notion / chat links continue to resolve. The stub is one paragraph and one outbound link — never the original content kept "for archive."

## Acceptance criteria — lint-enforced

A page conforms when:

1. Imports `Meta`, `Canvas`, `ArgTypes` from `@storybook/addon-docs/blocks`, imports `* as Stories`, imports `ComponentLinks`, contains `<Meta of={Stories} />`.
2. The first heading is one `# {Component name}`. Nothing above it except the imports and `<Meta>`.
3. Immediately after H1: `<ComponentLinks slug="..." />` then a 1–2 sentence description paragraph.
4. Unconditional required sections appear in this order, no omissions, no deviations from spelling: `## Default` → `## Props`. The first section may alternatively be `## Playground` on files grandfathered by the [2026-05-18 amendment](../../docs/adrs/ADR-007-storybook-page-recipe.md#amendments) — lint accepts either. `## Variants` is conditional (present iff ≥1 Q3 variant story exists; omitted for single-appearance components) — when present it sits between the first section and `## Props` and must contain a `<Canvas>`. `## Patterns` is conditional — when present it sits between `## Variants` and `## Props` and must contain a `<Canvas>`. `## CSS Override API` and `## Notes` are optional and follow `## Props` in that order.
5. No `---` dividers anywhere in the file.
6. No `## Usage`, `## When to use`, `## When NOT to use`, `## Source attribution`, `## Tokens`, or other narrative-bearing section.
7. Every `<Canvas>` references a story exported from the matching `*.stories.tsx`.
8. The page renders cleanly in **all three Storybook themes** (Brik Brand, Brik Brand Dark, Client Sim Font Audit) with no theme-specific visual breakage.
9. `npm run lint-storybook-recipe` reports zero violations.

[`scripts/lint-storybook-recipe.js --enforce`](../../scripts/lint-storybook-recipe.js) runs as part of `.husky/pre-commit` and `.github/workflows/storybook-recipe-check.yml`. **`storybook-recipe-check` is a required status check on `main`** (promoted in #2142; declared in `.github/required-checks.json` by #2323) — a failing lint blocks the merge, and no merge-wait discipline is needed.

## Migration disposition for non-component MDX

Files outside `components/ui/` that exist as MDX in Storybook are classified by ADR-007 into three buckets:

- **Keep** — `stories/Welcome.mdx` (a docs-site router, now shaped as a guidance page — see "Guidance pages"), dashboard tools (`HealthDashboard`, etc.), interactive playgrounds (`Atmospheres`, `NavigationArchetypes`)
- **Stub** — the `content-system/*` narrative pages (`Overview`, `industries/*`, `voices/Overview`). **Migration complete** — these moved to `docs-site/content/docs/content-system/`; no Storybook MDX remains under `content-system/`.
- **Defer** — `content-system/brand/Brik`, `content-system/compliance/Healthcare-ADA`, `content-system/vocabularies/ImageMood`. **Migration complete** — docs-site equivalents now exist (`content-system/brand/brik.mdx`, `content-system/compliance/healthcare-ada.mdx`, `content-system/vocabularies/image-mood.mdx`).

See [ADR-007 §Narrative MDX migration disposition](../../docs/adrs/ADR-007-storybook-page-recipe.md) for the full per-file table.

## When this standard updates

1. Edit this file (the source of truth)
2. Bump `last-verified` in frontmatter
3. Stage + commit — the pre-commit hook auto-ingests changed standards into brik-rag and updates `scripts/.standards-hashes` (brik-bds#744). CI verifies the hash matches on every PR.
4. **If the change is material** (new required section, change in section order, change to acceptance criteria): also amend [ADR-007](../../docs/adrs/ADR-007-storybook-page-recipe.md) and update `scripts/lint-storybook-recipe.js`
5. **If the change is minor wording**: just this file

The skill auto-retrieves on `*.mdx` edits — no other propagation needed.
