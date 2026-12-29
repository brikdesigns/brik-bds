---
name: Fumadocs content standard (BDS docs-site)
description: Canonical rules for authoring MDX in docs-site/content/docs. Frontmatter shape, IA decision tree, Title Case nav labels, page budget, writing rules, anti-patterns.
type: reference
rag-name: fumadocs-writing-standard
scope: brik-bds
applies-to: "**/docs-site/content/docs/**/*.mdx"
retrieved-via: brik-rag query "fumadocs writing standard"
last-verified: 2026-12-29
---

# Fumadocs content standard

Rules for `brik-bds/docs-site/content/docs/**/*.mdx`. Source of truth lives in this file (git-tracked); agents retrieve via `brik-rag query "fumadocs writing standard"`.

## Frontmatter — only two fields

```yaml
---
title: <Concept>
description: <One sentence. Action-oriented. Tells the reader what they leave with.>
---
```

Do not add `tags`, `keywords`, `author`, `date`, `category`, `sidebar_position`, or other fields. Fumadocs uses `meta.json` for nav ordering — not frontmatter. Adding bespoke fields creates parallel taxonomies that diverge.

`description` is required; it surfaces in nav previews and search. Treat it as the elevator pitch.

## IA decision tree — page / section / callout / cross-link

Ask in this order; first YES wins:

| Question | YES → |
|---|---|
| Is this its own discoverable concept someone would search for? | New `*.mdx` page |
| Is this a facet of an existing page that deserves a heading? | New `##` section in that page |
| Is this a 1-3 sentence warning, caveat, or "did you know"? | `<Callout type="info\|warn\|error">` |
| Does this fact already live on another page? | Cross-link with `[label](/docs/path)` — do not duplicate |

If you add a new top-level dir under `content/docs/`, update `meta.json`. Do not rely on alphabetical fallback.

### Cross-cutting page families — name the canonical home

Some sections carry two page families that index the same material on different axes (Motion's `tiers/` × `effects/`; a future Components `by-platform` × `by-category`). Both families legitimately want the same class table, so "do not duplicate" is not self-executing — you have to say which one owns it.

Write the ownership split into the section's `index.mdx`, then hold it:

- One family owns **decisions** — when to reach for this, what to load, how to escalate.
- The other owns **implementation** — class tables, code samples, live demos.
- The non-owner cross-links. A pointer table (`| Effect | Classes | Reference |`) beats a prose list because it stays scannable as the family grows.

The failure mode is additive: an author lands a class table on the page they happened to be editing, the other page already had it, and neither is now authoritative. brik-bds#1361 found six such pairs across four motion pages. When you add reference material to a section with two page families, check the sibling family first.

## Section placement — where the page lives

IA placement is a first-class decision, not an afterthought. The wrong section hides a page from the readers who would search for it.

Before creating a new MDX page:

1. **Audit every top-level section.** Read `content/docs/meta.json`, then read each section's `index.mdx`. You need to know what each section already covers before you can decide where your page belongs.
2. **Ask the reader's question, not the author's.** "Where would someone with this question look?" beats "Which section name is closest to my topic?" — the same topic can sound right under multiple section names, but readers usually have one mental model.
3. **Refuse to perpetuate stub sections.** If the candidate section's `index.mdx` says "hasn't migrated yet" or only links to one other page, the section is a smell. Propose moving the existing page elsewhere and deleting the section in the same PR. Empty-ish sections accumulate orphans.
4. **Don't invent a new top-level section.** Adding to `content/docs/meta.json` should be rare and discussed first. The default is to fit into an existing section, even if the page feels like a new tenet.

When moving or deleting a section in the same PR:

- Run `grep -rn "/docs/<old-section>" docs-site/` — every match must be updated to the new path or removed.
- Update the top-level `content/docs/meta.json` to remove the section.
- Update any section-`index.mdx` page that enumerates the old section in its overview bullets.
- Update `brik-bds/CLAUDE.md` "Where deeper context lives" rows whose URLs change.
- The new section's `index.mdx` and `meta.json` need to know about the moved pages.

A common failure mode is moving the file but leaving cross-page references broken — the build does not always catch this for absolute `/docs/...` links. Grep is the only safe sweep.

## Heading depth — `##` and `###` only

`#` is reserved for the page title (rendered from frontmatter `title`). Use `##` for sections, `###` for subsections. Do not use `####` or deeper — Fumadocs nav UI does not surface them and readers lose orientation.

If you need a fourth level, split into a new page.

## Heading and title copy — scannable labels

Headings (`##`/`###`) and page titles are scannable labels, not sentences. The **hard rule** (enforced by `scripts/lint-mdx-headings.mjs`, CI: MDX Heading Check): no **em dashes, backticks, parentheticals, slashes, or arrows** in a heading — the qualifier that used to trail an em dash moves to the section's first sentence. As **guidance**, aim for **≤35 characters** and a label rather than a full sentence.

- **Nav labels are Title Case** (hard rule, same lint). A nav label is anything the sidebar shows: a frontmatter `title`, a `meta.json` `title`, and a `---Group---` separator in a `meta.json` `pages` list. The grammar is [Headings → Casing](/docs/build-standards/headings#casing): capitalize every word except articles, coordinating conjunctions and prepositions of three letters or fewer, which stay lowercase unless first or last (`Dates and Times`, `Set Up`, `Multi-Select`). Acronyms and identifiers keep their own casing (`GSAP`, `useTheme`). The deliberate exception is `lint-mdx-headings-ignore` on the `title:` line.
- **`##` and `###` headings are sentence case.** They are page copy, not navigation: capitalize the first word and proper nouns only.
- **Page titles** never restate the parent section — `Commercial Brokerage`, not `Real Estate — Commercial Brokerage`.
- **API-reference headings** may use the bare identifier as the label — `## useTheme`, `## bds-find` — with the one-line summary in the first sentence below.
- **Component-variant headings** drop the parenthetical too — `### Horizontal` with "Horizontal is the default." as the first line, not `### Horizontal (default)`.
- **One trailing inline badge component is allowed** — a status/tier tag such as `## Parallax <TierBadge tier="gsap" />` is functional metadata, not clutter. Prose-as-JSX and code in the heading text are not.

Navigation follows Brik's surface rule ([Headings → Casing by surface](/docs/build-standards/headings#casing-by-surface): navigation on Brik's own surfaces is Title Case). In-page headings keep sentence case: that rule's Headings column governs rendered UI heading copy (`Section` / `__title` strings), enforced in consumer repos, not docs prose.

Renaming a page title does not change its URL (the URL comes from the file name). Renaming a heading changes its anchor slug. Before renaming, grep for inbound `#fragment` links (`grep -rn "#<old-slug>" docs-site/`) and update them in the same PR — `lint-doc-links` fails on a broken anchor.

## Page budget — one topic, 1,000 words

A page answers one question a reader would search for. Length is the first sign it answers more than one.

| Measure | Aim | Split when |
|---|---|---|
| Page words, counting prose, table cells and code | ≤ 1,000 | over 1,500 |
| Section words (`##` to the next `##`), prose only | ≤ 400 | over 800 |
| `##` sections on a page | ≤ 8 | more than 10 |

Count everything the reader scrolls past. A 100-row table or a 90-line code sample is as long to read as the prose around it. The earlier prose-only count let pages with large tables pass while ranking in the corpus's top 5% by length (#3714). The median page is about 570 words.

Measure a page from `docs-site/content/docs/`:

```bash
python3 -c "import re,sys;t=re.sub(r'^---.*?---','',open(sys.argv[1]).read(),flags=re.S);t=re.sub(r'^\s*(import|export) .*$','',t,flags=re.M);print(len(re.findall(r'[A-Za-z]{2,}',t)))" foundation/color.mdx
```

**How to split.** Find the second question the page answers and give it its own page:

1. The original URL keeps the page's main topic, so existing links still work.
2. Leave the cut heading in place with a one-line pointer to the new page, so old `#anchor` links still land on a heading.
3. List the new page in its section's `meta.json`, beside the page it came from.
4. Repoint every in-repo link to a moved anchor (`grep -rn "<page>#" docs-site/ scripts/ .github/`). `lint-doc-links` fails a broken one.
5. Check for a gate or script that reads the page by path (`grep -rn "<page>.mdx" scripts/ .github/ tokens/`) and repoint it.

**Template pages** (component pages, industry packs) follow a fixed shape, so an over-budget template page cuts repeated prose rather than splitting.

## Writing — short, current, said once

These docs are read by people and retrieved by brik-rag in section-sized chunks. Every rule below serves both: a reader scanning, and an agent that sees one section with no page around it.

- **Lead with the rule.** A section's first sentence says what to do or what the thing is. Reasons and history follow, or go elsewhere.
- **One idea per paragraph, three sentences at most.** Past three sentences, use a list. Past three parallel items with the same attributes, use a table.
- **Name the subject in each section's first sentence.** Write "The focus ring uses…", not "It uses…". A retrieved chunk has no previous section to resolve "it" or "this".
- **Say it once.** A fact lives on one page. Other pages link to it with a one-line summary; they do not restate its table. Before adding a table, search for it: `grep -rn "<distinctive cell>" docs-site/content/docs/`.
- **Write the current rule, not its history.** "Historically…", "formerly…", and "was retired in #N" belong in the ADR or a drift-pattern table. The body states what is true now. A retired name appears only where a reader might still meet it.
- **Counts must match what they count.** "Seven concepts" sits above a seven-row table. If the number can drift, drop it: "these concepts".
- **One-sentence description, 25 words or fewer.** It shows in nav previews and search results. It says what the reader leaves with, not every topic on the page.
- **Plain words.** Define a term on first use or link to the [Glossary](/docs/getting-started/glossary). Prefer a short common word to a precise rare one.
- **A system-logic section is a table or at most three sentences.** It explains how an established system works (the model, the terms, the lifecycle); detail lives in the file the section cites — the grammar JSON, the ADR, the lint script — never restated on the page. To change a rule, edit its row or sentence in place; a new sentence appended to an old paragraph is how contradictions start (#3431).
- **A procedure is numbered steps.** A runbook or SOP section stays inside the page budget; the three-sentence limit does not apply to it.

### Worked example — a system-logic section

`token-anatomy.mdx` § About Tier 4, extended by four PRs in six weeks (#2687, #3028, #3084, #3086):

Before (148 words, one paragraph):

```text
The Component tier is **`--bds-{component}[-{part}]-{property}`** — a component- or blueprint-scoped custom property, where `{component}` is the full kebab-case component/blueprint name (`background-pattern`, `sub-navigation`), the optional `{part}` names a sub-element, and `{property}` is the styled aspect (`--bds-toast-shadow`, `--bds-slider-thumb-shadow`, `--bds-hero-media-background`). The property names *what* is styled, never a role: `--bds-social-icon-platform-color`, not `--bds-social-icon-brand`. Every segment is a full word: abbreviations such as `bg`, `pad` and `nav` and run-on stems such as `subnav` are banned, a `{part}` is never a prop, position or state word (`sticky`, `end`, `hover`), and a T-shirt step (`sm`, `md`, `lg`) belongs in a step slot, never as a `{part}` or `{property}`. The only short forms allowed are the acronyms `cta`, `ghl` and `dns` and the axis letters `x` and `y`; the banned and allowed lists live in [`tokens/naming-grammar.json`](https://github.com/brikdesigns/brik-bds/blob/main/tokens/naming-grammar.json) § `segments` and `scripts/lint-tokens.js` (`tier4-shape`) enforces them. Its ID is always `bds`. This is the only sanctioned Component-tier namespace ([ADR-014](https://github.com/brikdesigns/brik-bds/blob/main/docs/adrs/ADR-014-component-token-hook-namespace.md)).
```

After (one sentence, one link, one table):

```mdx
The Component tier is `--bds-{component}[-{part}]-{property}`, the only sanctioned Component namespace ([ADR-014](…)). The word lists live in the grammar file § `segments`; `scripts/lint-tokens.js` (`tier4-shape`) enforces them.

| Segment | Rule | ✅ | ❌ |
|---|---|---|---|
| `{component}` | The full kebab-case component or blueprint name | `--bds-sub-navigation-*` | `--bds-subnav-*` |
| `{part}` (optional) | A sub-element; never a prop, position or state word | `--bds-slider-thumb-shadow` | `-sticky-`, `-end-`, `-hover-` |
| `{property}` | The styled aspect, never a role | `--bds-social-icon-platform-color` | `--bds-social-icon-brand` |
| Every segment | Full words; short forms only `cta`, `ghl`, `dns`, `x`, `y`; a T-shirt step sits in a step slot | `-background` | `-bg`, `-pad`, `-nav` |
```

## Voice — point, don't redefine

The canonical Brik voice corpus is `brik-bds/source=brand-voice`. Retrieve via `brik-rag query "brik brand voice" --workflow-type fumadocs-standard`. Do not re-articulate voice rules inside this file or in MDX pages.

Concrete shorthand: terse, opinionated, knowledge-dense. "Patterns are recipes, not new components." Match the existing `react-reference/patterns.mdx` register.

## Code blocks — always language-tagged

````markdown
```tsx
<Component prop="value" />
```
````

Never bare triple-backticks. Tags in use: `tsx`, `ts`, `js`, `bash`, `css`, `json`, `yaml`, `mdx`, `tree` (for ascii dir layouts).

When a code block must itself show a fenced block (a snippet of MDX with a nested ` ``` `), wrap the outer fence in **four** backticks — otherwise the inner three-backtick fence closes the outer one early and the rest of the page renders as broken markdown.

## MDX authoring gotchas

MDX is not plain markdown — two constructs crash the prerender build rather than degrading gracefully.

**Curly braces in prose.** MDX evaluates `{anything}` as a JSX expression, even inside a plain sentence. Writing `{n}-of-something` makes MDX read a variable `n` and fail the build with `ReferenceError: n is not defined`. Escape it — wrap in backticks (`` `{n}` ``) or use the HTML entity (`&#123;n&#125;`). This bites hardest in prop-shape descriptions and template-literal-style copy; when in doubt, backticks.

**Tables over runtime data.** Use a markdown table for static reference data. Use an HTML `<table>` only when you need JSX `.map()` over runtime data (e.g. a vocabulary list built from pack data) — JSX expressions inside markdown table pipes are not re-parsed at runtime, so `{x.map(() => '| col |').join('\n')}` renders as literal text, not a table.

## Data components — code-owned data reaches the twin

A page shows code-owned data in one of the three ways [ADR-052 § 2](../../docs/adrs/ADR-052-one-owner-per-documented-fact.md#2-a-docs-page-shows-code-owned-data-in-one-of-three-ways) names: render it, keep a checked copy, or link to the owner. Pick by that section's table.

A **data component** is a pure server function that turns imported code data into a plain HTML `<table>` or `<ul>`/`<ol>`. It takes no state and no browser API. A callout, a card, a preview or a live demo is not one.

- `docs-site/lib/data-components.ts` marks every block the registry exposes as data or not-data. Registering a new block without marking it fails `docs-site/lib/data-components.test.ts`.
- The Markdown twin (`/docs/<page>.md`, `/llms-full.txt`) replaces each data tag with the table or list it renders, so an agent reads the values, not `<SpacingScale scale={spaceScale} />`. A prop may name data the page imports; the renderer reads its value from the compiled page.
- A data tag whose props the renderer cannot resolve fails the docs build, naming the page and the tag. Write data tags as top-level blocks, never inline inside a sentence.
- Keep the markup semantic, since the twin is built from it: rows as `<tr>` or `<li>`, a visual bar as an inline `<span>`. A `<div>` row comes out as run-together paragraphs. Use `not-prose` on a list to keep prose styling off it.

## Token names in code blocks and tables

Every Semantic-tier token name (`--text-*`, `--surface-*`, `--background-*`, `--border-*`, `--padding-*`, `--gap-*`, `--size-*`, typography families) written in a fenced code block or a markdown table must resolve to a real token in the Figma-generated files (`tokens/figma-tokens*.css`, `modes-*.css`, `layout-fluid.css`) (or a component-scoped CSS-Override-API knob). A documented-but-nonexistent name is the #512 / #553 phantom-token failure — it silently misleads every consumer who copies it. Enforced by `scripts/lint-mdx-tokens.mjs` (CI: MDX Token Check). Grep those files for the correct name rather than guessing.

Naming-pattern placeholders (`--surface-{role}`, `--text-*`, `--size-0…2200`) are not flagged. For a deliberate counter-example — a retired or invented name shown to teach what's wrong — wrap it in `{/* lint-mdx-tokens-ignore-start */}` … `{/* lint-mdx-tokens-ignore-end */}`, or add `lint-mdx-tokens-ignore` on the line.

## Component prop tables

The docs-site prop tables are curated summaries — the full auto-extracted reference lives in Storybook. A curated table can opt into source verification: put `{/* props-check: <PropsType> @ <path/to/Component.tsx> */}` on the line directly above the `| Prop | Type | Default |` header. `scripts/lint-component-props.mjs` (CI: Component Props Check) then verifies every documented prop against the TypeScript source — the prop exists, its type matches (alias or expanded literal union both accepted), and its literal default matches. A page with several tables (Button / LinkButton / IconButton) carries one marker per table, each naming its own props type. Unmarked tables are not checked, so annotate a table when you want its accuracy gated.

## Cross-link pattern

Internal links use absolute docs paths: `[Foundation](/docs/foundation)`. Never `./` or `../`. Storybook lives at `https://storybook.brikdesigns.com` — link out explicitly when referencing visual playground.

When referencing a token, component, or atmosphere, link to the canon page (`/docs/foundation/color`, `/docs/components/button`, `/docs/theming/atmospheres`) rather than restating it inline.

## Allowed Fumadocs components

Use only those already in active use across docs-site.

**Fumadocs primitives**, imported per page:

- `<Callout type="info|warn|error">` from `fumadocs-ui/components/callout`
- `<Cards>` / `<Card title href description>` from `fumadocs-ui/components/card`
- `<Tabs items={[...]}>` / `<Tab>` from `fumadocs-ui/components/tabs`: parallel install or framework variants only
- Standard markdown tables for comparisons

**BDS docs blocks**, registered in `docs-site/lib/mdx-components.tsx` and callable without an import. That registry is the allowlist: a name not in it is not allowed. Prop shapes live in [Page templates → Building blocks](../../docs-site/content/docs/getting-started/page-templates.mdx#building-blocks).

- `<ComponentPreview code>`: live render plus Code tab, for state and style families
- `<EmphasisLadder>`: ordered variant ladder, strongest first
- `<ComparisonGrid>`: "X vs Y vs Z" decision grid for sibling components
- `<ComponentAnatomy>`: live preview beside numbered parts
- `<MetadataStrip>`: page-header label/value strip (industry packs, voice patterns)
- `<ColorGrid>` / `<PaletteGrid>`: color swatches on Primitives pages
- `<SpacingScale>` / `<SemanticSpacing>`: spacing scales on Primitives pages
- `<TypographyScale>` / `<FontFamilyShowcase>` / `<SemanticTypographyTable>` / `<FontWeightShowcase>`: type scales on Primitives pages
- `<BorderRadiusPreview>` / `<BorderWidthPreview>` / `<ShadowScale>`: radius, border, and shadow scales on Primitives pages
- `<TierBadge tier>`: motion tier tag, the one inline badge a heading may carry
- `<EffectGrid>` / `<AnimationDemo>` / `<ClipRevealDemo>` / `<GrainDemo>` / `<GlassDemo>` / `<TextEffectDemo>` / `<HoverDemo>` / `<VideoDemo>` / `<SectionThemeDemo>`: live motion-effect demos on Motion pages
- `<AtmospherePreview>`: sandboxed iframe preview of an atmosphere
- `<NavigationIASpec>`: an industry pack's navigation IA rendered as a spec
- `<BlueprintLibrary>`: the blueprint library catalog

**Live BDS components** as `<BDS.Name>` (the whole `@brikdesigns/bds` namespace), usually inside `<ComponentPreview>`. Always namespaced, never imported bare, so they can't collide with `<Card>` or `<Tabs>`.

Adding a new Fumadocs UI component (tabs, accordions, custom MDX components) is a docs-site infrastructure change — open an issue first. Do not introduce ad-hoc components in a content PR.

## Anti-patterns — do not ship

- New frontmatter fields beyond `title` + `description`
- A page over 1,500 words, counting tables and code — split it (see "Page budget")
- A nav label that is not Title Case
- A table or rule restated from another page instead of linked
- History ("historically", "formerly") in body prose instead of the ADR
- `####`+ heading depth
- Inline restatement of brand voice rules (point to corpus instead)
- Inline restatement of token names / component props (link to canon page)
- Phantom token names in code blocks / tables — every Semantic-tier token name must resolve in the Figma-generated files; mark deliberate counter-examples with `lint-mdx-tokens-ignore` (see "Token names in code blocks and tables")
- "TODO", "WIP", or "Coming soon" callouts as page-body content — use `<Callout type="warn">Status: roadmap.</Callout>` at the top of the page, then write content as if it exists
- Bare triple-backtick code blocks
- Mixing tenets on one page (Foundation / Theming / Motion / Content stay separate per the `index.mdx` four-tenets split)
- Marketing copy ("powerful", "delightful", "seamless"). Match the docs-site register: state what the thing is, what it does, when to reach for it.

## When this standard updates

1. Edit this file (the source of truth)
2. Bump `last-verified` in frontmatter
3. Stage + commit — the pre-commit hook auto-ingests changed standards into brik-rag and updates `scripts/.standards-hashes` (brik-bds#744). CI verifies the hash matches on every PR.
4. Note the change in the PR description

The skill auto-retrieves on `.mdx` edits — no other propagation needed.
