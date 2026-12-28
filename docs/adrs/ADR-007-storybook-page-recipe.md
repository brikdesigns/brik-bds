# ADR-007 — Storybook component page recipe

**Status:** Accepted (2026-05-04); Amended 2026-05-18 (canonical first section renamed `## Playground` → `## Default`); Amended 2026-07-22 (`## Variants` made conditional for single-appearance components); see Amendments
**Rules in force:** [`storybook-mdx-recipe.md`](../../.claude/standards/storybook-mdx-recipe.md). This ADR records the decision and why; where the two differ, the standard wins and this ADR gets an amendment.
**Date:** 2026-05-04
**Supersedes:** —
**Superseded by:** —
**Owner:** Nick Stanerson
**Related:** [ADR-006](./ADR-006-storybook-taxonomy-and-story-shape.md) (sidebar taxonomy + per-file story shape — the story-shape peer to this page-recipe ADR); [ADR-010](./ADR-010-storybook-axes-of-information.md) (the story-vs-control matrix that complements this MDX recipe); [`.claude/standards/storybook-mdx-recipe.md`](../../.claude/standards/storybook-mdx-recipe.md) (the operational recipe — folds in the deleted-in-reorg `docs/STORYBOOK-WRITING-GUIDE.md` + `.storybook/CONTENT-GUIDE.md`)

## Context

The user reported the Storybook experience is "subpar, broken" — chrome themes don't track the canvas, code blocks look wrong, and pages don't read consistently. Carbon Design System's React Storybook ([react.carbondesignsystem.com](https://react.carbondesignsystem.com)) is the named reference for what "trusted, well-designed" looks like.

Two layers underneath that complaint:

1. **Manager chrome theming.** Addressed structurally by [PR #425](https://github.com/brikdesigns/brik-bds/pull/425); residual visual fragmentation is a separate selector-audit task and is **out of scope for this ADR**.
2. **Page formatting.** No normative recipe for what every component page must contain, in what order, with what visuals. Authors copy from whichever component they last saw. Result: `Button.mdx` has eight H2 sections and three `---` dividers; `Tooltip.mdx` has four H2s and two dividers; `CONTENT-GUIDE.md` says "No dividers" but every component MDX uses them. The implicit recipe and the documented recipe disagree.

Two existing files already define partial standards. **Both undercount:**

- `.storybook/CONTENT-GUIDE.md` (deleted 2026-05-13 in the standards reorg; folded into [`.claude/standards/storybook-mdx-recipe.md`](../../.claude/standards/storybook-mdx-recipe.md)) — formatting rules (one H1, no dividers, no skipped headings). Read by humans, not enforced. Contradicted by every component MDX in `components/ui/` (all use `---` dividers).
- `docs/STORYBOOK-WRITING-GUIDE.md` (deleted 2026-05-13; folded into [`.claude/standards/storybook-story-shape.md`](../../.claude/standards/storybook-story-shape.md)) — *how* to write stories (cover variants, JSDoc summaries, `@summary` for MCP). Doesn't address page structure.

Neither defines the canonical page recipe — section names, section order, required-vs-optional sections, the visual contract for prose and code blocks.

### Storybook ⇄ docs-site split

The docs site at [design.brikdesigns.com](https://design.brikdesigns.com) (source: `docs-site/content/docs/` in this repo) is the canonical home for narrative documentation. Today it covers 80 components, all primitives, motion, theming, content-system industries, and getting-started/contribution guides. [`stories/Welcome.mdx`](../../stories/Welcome.mdx) already redirects readers there for "guidance, not playground."

The split:

| Surface | Owns |
|---|---|
| Storybook | Live demos, prop API, copy-pasteable code, accessibility test stories, visual regression |
| docs-site (design.brikdesigns.com) | When-to-use, anatomy, design rationale, comparisons, accessibility narrative, theming guidance |

Carbon does the same split — `react.carbondesignsystem.com` (Storybook) vs `carbondesignsystem.com/components/{name}` (design docs). Carbon's load-bearing connector is the **triple-link header** at the top of every Storybook page: `Source code | Usage guidelines | Accessibility`. Brik has no such connector today, so a reader hitting the Storybook Button page has no obvious path to the docs-site Button page.

### Carbon's normative shape (sources: `Accordion.mdx`, `Button.mdx`, `DataTable.mdx`, `TextInput.mdx`, `Tabs.mdx`, `Tooltip.mdx`)

```
# {ComponentName}

[Source code] | [Usage guidelines] | [Accessibility]

## Table of Contents      (auto-generated; doctoc-managed)

## Overview               (prose → default <Canvas>)

## {Variant}              (one H2 or H3 per visual/behavioral variant)
  → optional 1–4 sentence framing
  → <Canvas of={Stories.X} additionalActions={[Stackblitz]} />

## Component API          (<ArgTypes />, optionally augmented with per-prop H3s)

## Feedback               (single-paragraph boilerplate)
```

**Inconsistencies in Carbon** (each requires a normative call from us):
- "Overview" heading present on Accordion/Button/Tooltip; absent on TextInput/Tabs (variants are H3s directly under the TOC); replaced with "Getting started" on DataTable.
- Per-prop H3 expansion under Component API: Accordion/Button do; Tooltip/TextInput/Tabs don't.
- In-page accessibility section: only DataTable has one — the other five rely entirely on the top-of-page link.
- "Component API" (5 of 6) vs "Props" (DataTable) heading label.

Carbon explicitly does **not** duplicate usage-guideline or accessibility content in Storybook. Both live on `carbondesignsystem.com` and are linked from the triple-link header. This is the load-bearing pattern Brik should adopt; it's also what makes it cheap to keep both surfaces consistent.

## Decision

Define a normative **component page recipe** and codify it as ADR-007. New component pages MUST conform; existing pages migrated in batches per the Implementation Plan below.

The **operational recipe** — required imports, the canonical shape (`Title → ComponentLinks → Description → Default → (Variants) → (Patterns) → Props`, with `## Variants` conditionally required only when ≥1 Q3 variant story exists and `## Patterns` conditionally required only when the component has Q4/Q5 stories per ADR-010), optional sections (`## CSS Override API`, `## Notes`), banned section list, callout vocabulary, foundation/dashboard page templates, stub pattern — lives in [`.claude/standards/storybook-mdx-recipe.md`](../../.claude/standards/storybook-mdx-recipe.md) and is auto-retrieved by the [`storybook-mdx-recipe`](../../.claude/skills/storybook-mdx-recipe/SKILL.md) skill at `*.mdx` edit time. The lint script [`scripts/lint-storybook-recipe.js`](../../scripts/lint-storybook-recipe.js) is the enforcement layer.

> **2026-05-18 amendment** — the canonical first section is now `## Default` (story export: `Default`). `## Playground` is grandfathered on existing files; the lint accepts either. See the Amendments section below and [ADR-010 §3 amendment](./ADR-010-storybook-axes-of-information.md).

This ADR governs the **decisions** that produced the recipe; the standard governs the operational details.

### Brik's adaptations of Carbon's shape

The recipe is not Carbon's verbatim — it adopts the load-bearing parts (triple-link header, Variants section pattern, Stackblitz `additionalActions`) and drops the inconsistent or duplicative parts. The decisions:

| Carbon | Brik | Why |
|---|---|---|
| Triple-link header (`Source \| Usage \| Accessibility`) | `<ComponentLinks slug="..." />` block rendering the same three links, generated from one prop | One-line authoring; one place to change the URL pattern when docs-site routing changes |
| `## Table of Contents` (doctoc-managed) | Storybook 10's auto-TOC (already enabled in `.storybook/preview.tsx`) | TOC is page chrome, not content. doctoc adds a commit-time dependency we don't need |
| `## Overview` (prose + first Canvas) | Description (free text after `<ComponentLinks>`) → `## Default` | Matches Carbon's `--default` story slug and the canonical first-story name unified in [ADR-010 §3 amendment](./ADR-010-storybook-axes-of-information.md). Initially named `## Playground` (2026-05-04 acceptance); renamed in the 2026-05-18 amendment after the gold-standard refactors shipped `export const Default`. |
| Variant H3s with optional prose, no second-level grouping | Two H2s — `## Variants` (visual/state variants) + `## Patterns` (real-world compositions) | Brik's existing implicit shape, kept. Carbon flattens to one tier; Brik's two-tier helps a reader skim "show me all states" vs "show me how this is actually used" |
| `## Component API` | `## Props` | Shorter, matches what authors already write |
| Per-prop H3 expansion under Component API (inconsistent in Carbon) | Not in the recipe. If specific props need narrative, write the narrative on docs-site, link from `## Notes` | Avoids the prop-page becoming a second usage doc |
| `## Accessibility Considerations` (DataTable only in Carbon) | Not in the recipe. Accessibility lives on docs-site, linked from `<ComponentLinks>` | One canonical home; matches Carbon's main pattern |
| `## Feedback` boilerplate | Not in the recipe. The DevFeedbackWidget already covers this | Avoids 80 identical paragraphs |
| Stackblitz `additionalActions` per Canvas | Not in the recipe (deferred) | Worthwhile but separate work — see Out of Scope |

### Visual contract — what the rendering layer guarantees

The recipe is content-shape; the **rendering contract** is what `h1` / `h2` / `pre` / `<Canvas>` / `<ArgTypes>` are supposed to look like in light + dark + Client Sim themes. Authors write conformant MDX and trust the contract.

<!-- lint-mdx-tokens-ignore-start — historical: token names as spelled when this ADR was decided -->

| Element | Contract |
|---|---|
| `h1` | `--font-family-heading`, `--text-primary`, no underline, `margin-top: 0` |
| `h2` | `--font-family-heading`, `--text-primary`, generous top margin (≥40 px), no underline |
| `h3` | `--font-family-heading`, `--text-primary`, smaller top margin (≥24 px) |
| `p`, `li` | `--font-family-body`, `--text-secondary`, line-height ≥1.6 |
| `a` (prose) | `--text-brand-primary`, underline-on-hover only, no color flash on theme switch |
| `code` (inline) | `--surface-secondary` background, monospace family, ≤0.875em sizing |
| `pre` (block) | Must look polished in BOTH light and dark themes. Token-driven background that adapts (`--surface-code-block`) |
| `<Canvas>` surface | `--surface-primary` background, `--border-secondary` border, generous internal padding |
| `<ArgTypes>` table | Token-driven |
| Tables (markdown) | Same border-radius and color treatment as ArgTypes for visual consistency |

<!-- lint-mdx-tokens-ignore-end -->

Paired with **`--font-audit` smoke test discipline** — toggle to Client Sim theme; if anything still uses Poppins, the contract is broken.

## Audit — current state of six representative Brik component pages

Six pages chosen for variety: foundational simple (Button), composite complex (CatalogPicker), variant-heavy (TabBar), the screenshot-broken one (Tooltip), form input with prop controls (TextInput), state-machine (Accordion).

| Page | Sections present | Recipe deviations |
|---|---|---|
| [`Button.mdx`](../../components/ui/Button/Button.mdx) | Title, desc, ---, Playground, Variants (with bullet list), Icons, Interactive states, Loading, LinkButton, IconButton, Patterns, ---, Props (with sub-sections per sibling component), ---, Usage, ---, CSS Override API | Three `---` dividers; eight H2 sections instead of three (`Icons`, `Interactive states`, `Loading`, `LinkButton`, `IconButton` should be Variants stories or split to sibling MDX); has `## Usage` (banned); per-component sub-Props is unique to this file |
| [`CatalogPicker.mdx`](../../components/ui/CatalogPicker/CatalogPicker.mdx) | Title, desc, ---, Playground, Empty state, Mixed sources, Strict, Different industry, Variants, Disabled, Patterns, ---, Props, ---, Usage, ---, Source attribution, ---, When to use, When NOT to use, ---, Tokens | Five `---` dividers; nine variant H2s instead of one `## Variants` Canvas; has `Source attribution`, `When to use`, `When NOT to use`, `Tokens` (all four migrate to docs-site); `## Usage` (banned) |
| [`TabBar.mdx`](../../components/ui/TabBar/TabBar.mdx) | Title, desc, ---, Playground, Variants (with bullet list), Patterns, ---, Props, ---, Usage | Two `---` dividers; conforms to recipe except for dividers and `## Usage` |
| [`Tooltip.mdx`](../../components/ui/Tooltip/Tooltip.mdx) | Title, desc, ---, Playground, Variants, Patterns, ---, Props, ---, Usage | Two `---` dividers; otherwise close to recipe |
| [`TextInput.mdx`](../../components/ui/TextInput/TextInput.mdx) | Title, desc, ---, Playground, Variants (with bullet list), Patterns, ---, Props, ---, CSS Override API, ---, Usage, "Email, search, URL" prose section | Three `---` dividers; `## Usage` mid-page is mis-ordered (should be after Props); long prose narrative about deprecated EmailInput/SearchInput should move to docs-site or `## Notes` |
| [`Accordion.mdx`](../../components/ui/Accordion/Accordion.mdx) | Title, desc, ---, Playground, Variants (with bullet list), Patterns, ---, Props, ---, Usage | Two `---` dividers; otherwise close to recipe |

**Pattern across audit:**
- 100% of pages use `---` dividers — bans them.
- 100% of pages have `## Usage` — bans it.
- 60% of pages have only the recipe-required sections beyond the violations above (Tooltip, TabBar, Accordion).
- 40% of pages (Button, CatalogPicker, TextInput) have non-recipe sections that need either splitting (Button → IconButton/LinkButton get their own MDX), demoting to a story (Button's Icons/States/Loading become sub-stories under Variants), or migrating to docs-site (CatalogPicker's narrative blocks).

## Narrative MDX migration disposition

Files outside `components/ui/` that exist as MDX in Storybook today:

| File | Equivalent on docs-site? | Disposition |
|---|---|---|
| `stories/Welcome.mdx` | n/a — this is the pointer | **Keep** (already a docs-site router) |
| `content-system/Overview.mdx` | `docs-site/content/docs/content-system/index.mdx` | **Stub** — replace with one-line redirect to docs-site |
| `content-system/industries/dental.mdx` | `docs-site/content/docs/content-system/industries/dental.mdx` | **Stub** |
| `content-system/industries/real-estate-commercial.mdx` | yes | **Stub** |
| `content-system/industries/real-estate-rv-mhc.mdx` | yes | **Stub** |
| `content-system/industries/small-business.mdx` | yes | **Stub** |
| `content-system/voices/Overview.mdx` | `docs-site/content/docs/content-system/voices/index.mdx` | **Stub** |
| `content-system/brand/Brik.mdx` | not yet visible on docs-site | **Defer** — migrate in a follow-up |
| `content-system/compliance/Healthcare-ADA.mdx` | not yet visible on docs-site | **Defer** |
| `content-system/vocabularies/ImageMood.mdx` | not yet visible on docs-site | **Defer** |
| `stories/foundation/_components/*.tsx` (Color, Typography, Motion, etc.) | docs-site has equivalents under `primitives/` and `motion/` | **Keep as playgrounds** — these are interactive token explorers, not narrative; complement docs-site |
| `stories/theming/Atmospheres.stories.tsx`, `NavigationArchetypes.stories.tsx` | docs-site has `theming/` content | **Keep as playgrounds** if interactive; **stub** if narrative-only |
| `stories/HealthDashboard.stories.tsx`, `ContrastCompliance.stories.tsx`, `TokenCoverage.stories.tsx`, `ThemeSwitcher.stories.tsx` | n/a — these are dev tools | **Keep** — interactive dev tools, not docs |

**"Stub"** = a one-page MDX with the title, the `<ComponentLinks>` (or equivalent narrative-page linker), and one paragraph: "This page has moved. Read the canonical version at [design.brikdesigns.com/...]". Search engines, agent MCP queries, and old links continue to resolve.

**"Defer"** = leave as-is for now; open a GitHub issue per file to track migration to docs-site. Out of scope for this ADR's implementation PR.

## Implementation plan — phased, one PR per phase

This ADR was one PR. The actual rollout was sequenced:

**Phase 1 — `<ComponentLinks>` block + visual contract.** New `.storybook/blocks/ComponentLinks.tsx` rendering the triple-link header. Reduce `storybook-overrides.css` `!important`-soup where the visual contract conflicts. Replace hardcoded `#1e1e1e` code-block background with a token-driven approach. Verify against Client Sim theme. Single PR; no MDX touched yet.

**Phase 2 — gold-standard reference component.** Migrate **Tooltip** to the full recipe end-to-end. Tooltip is chosen because it's the screenshot the user flagged as broken. PR includes the migrated MDX + verification screenshots in light + dark + Client Sim. This becomes the template for Phase 3.

**Phase 3 — batch migration.** Convert remaining `components/ui/*/*.mdx` to the recipe. Batches of 9–12 components per PR, ordered by complexity (mechanical strips → narrative-cycle pages → authoring track).

**Phase 4 — close-out + lint enforcement.** Delete non-recipe-shape MDX (reference catalogs, components-not-yet-ready), wire the lint to `--enforce` in pre-commit + CI.

**Phase 5 (deferred).** Stackblitz `additionalActions`, doctoc-style table-of-contents anchors, per-prop H3 expansion. None are load-bearing for the recipe; defer.

## Implementation reality

What shipped, in order, against the plan above:

| PR | Phase | What |
|---|---|---|
| [#428](https://github.com/brikdesigns/brik-bds/pull/428) | 1 | ComponentLinks block, tokenized code-block colors, recipe lint script (informational) |
| [#429](https://github.com/brikdesigns/brik-bds/pull/429) | 2 | Tooltip — gold standard |
| [#430](https://github.com/brikdesigns/brik-bds/pull/430) | 3 batch 1 | 12 simplest pages (Accordion, AddressInput, AlertBanner, Avatar, Breadcrumb, ButtonGroup, CardTestimonial, Checkbox, CollapsibleCard, Counter, Divider, Dot) |
| [#432](https://github.com/brikdesigns/brik-bds/pull/432) | 3 batch 2 | 12 more (Dialog, EmptyState, FileUploader, FilterButton, Footer, Form, Menu, MultiSelect, PageHeader, Pagination, PasswordInput, Popover) |
| [#433](https://github.com/brikdesigns/brik-bds/pull/433) | 3 batch 3 | 12 (NavBar, PricingCard, Radio, SidebarNavigation, Skeleton, Spinner, Stepper, Switch, TabBar, TextArea, Toast, Select) |
| [#434](https://github.com/brikdesigns/brik-bds/pull/434) | 3 batch 4 | 9 with broader banned-section strip (Slider, ChecklistItem, CompletionToggle, InteractiveListItem, SegmentedControl, TextInput, Tag, Chip, Badge) |
| [#435](https://github.com/brikdesigns/brik-bds/pull/435) | 3 batch 5 | 6 narrative-cycle (Card, CardControl, DataSection, Field, Modal, SheetSection — H3 demotion) |
| [#436](https://github.com/brikdesigns/brik-bds/pull/436) | 3 batch 6 | 4 deeper-narrative (ProgressBar, CatalogPicker, Sheet, Table) |
| [#437](https://github.com/brikdesigns/brik-bds/pull/437) | 3 batch 7 | 6 needing rename + H3 demotion (Banner, BulletList, Button, FieldGrid, ProgressCircle, TagGroup) |
| [#438](https://github.com/brikdesigns/brik-bds/pull/438) | 3 batch 8 | 3 via story-export rename (Board, FilterBar, TextLink) |
| [#440](https://github.com/brikdesigns/brik-bds/pull/440) | 3 batch 9 | 4 with new Patterns stories authored (AddableEntryList, ProgressStepper, BadgeGroup, CardList) |
| [#441](https://github.com/brikdesigns/brik-bds/pull/441) | 3 batch 10 | 4 with full restructure (AddableTextList, AddableComboList, Meter, AddableFieldRowList) |
| [#444](https://github.com/brikdesigns/brik-bds/pull/444) | 4 close-out | Delete Icons.mdx, SheetTypography.mdx, Calendar.mdx (canonical content on docs-site or component not ready). Tracking issues [#442](https://github.com/brikdesigns/brik-bds/issues/442) (Calendar) + [#443](https://github.com/brikdesigns/brik-bds/issues/443) (Icons + SheetTypography parity audit). 100% recipe conformance reached. |
| [#445](https://github.com/brikdesigns/brik-bds/pull/445) | 4 lint | `lint-storybook-recipe.js --enforce` wired into `.husky/pre-commit` + `.github/workflows/storybook-recipe-check.yml` |

Final state: 73 of 76 component dirs carry recipe-conformant MDX (the other 3 either don't need an MDX page in Storybook or gate on component readiness — see #442 / #443). Lint runs on every PR and on every commit that stages a `components/ui/**/*.mdx` file.

## Reconciliation with ADR-006

ADR-006 (sidebar taxonomy + story shape, accepted 2026-04-26) was authored on a parallel timeline and addresses a different layer of the same surface. **Both ADRs apply.** The two-sentence summary of how they fit together:

- **ADR-006** governs `*.stories.tsx` — what stories a component file exports and where it sits in the sidebar.
- **ADR-007** governs `*.mdx` — the section structure of the docs page that renders alongside the stories.

The collision risk reads from the section names. ADR-006 explicitly bans these as **story export names**: `Variants`, `Tones`, `Patterns`. ADR-007 treats `## Variants` and `## Patterns` as **conditionally required MDX H2 sections** — present only when the component ships the matching story class (`## Variants` ← ≥1 Q3 variant story; `## Patterns` ← a Q4/Q5 story per ADR-010). See [#608](https://github.com/brikdesigns/brik-bds/issues/608) (Patterns) and [#1328](https://github.com/brikdesigns/brik-bds/issues/1328) (Variants) for the matrix-vs-recipe reconciliation. Same words, different layers. Read carefully:

| Layer | ADR-007 (MDX) | ADR-006 (stories.tsx) |
|---|---|---|
| `## Variants` H2 | **Conditional** — include only when ≥1 Q3 variant story exists (omit for single-appearance components) | n/a |
| `## Patterns` H2 | **Conditional** — include only when Q4/Q5 stories exist | n/a |
| `export const Variants` | n/a | **Banned** |
| `export const Tones` | n/a | **Banned** |
| `export const Patterns` | n/a | **Banned** |
| `export const Default` | Referenced via `<Canvas of={Stories.Default} />` | **Required** (`Playground` accepted as legacy on grandfathered files) |
| `export const Warning`, `Error`, etc. | Referenced via `<Canvas of={Stories.Warning} />` under `## Variants` H3 sub-section | **Required** (one per meaningful state) |

A new component written under both ADRs looks like this:

```tsx
// {Component}.stories.tsx — ADR-006-conformant
export const Default = ...           // canonical args-driven sandbox
export const Warning = ...           // per-state, named after the state
export const Error = ...
export const Success = ...
export const OnboardingChecklist = ...   // composition (irreducible — args can't express)
```

```mdx
{/* {Component}.mdx — ADR-007-conformant */}
## Default
<Canvas of={Stories.Default} />

## Variants
### Warning
<Canvas of={Stories.Warning} />
### Error
<Canvas of={Stories.Error} />
### Success
<Canvas of={Stories.Success} />

## Patterns
<Canvas of={Stories.OnboardingChecklist} />
```

Both ADRs satisfied. The recipe lint passes. The story-shape rule passes.

**Existing files (the 73 migrated in Phase 3) are grandfathered.** They carry `Stories.Variants` / `Stories.Patterns` exports that ADR-006 bans for new files. ADR-006 §Migration explicitly waives retroactive cleanup of these — the truce is documented there. New components must not create new violations; existing components keep what Phase 3 produced until / unless someone opens a separate sweep.

**Lint coverage.** ADR-007's recipe lint enforces the MDX side. ADR-006's story-shape lint (banning `Variants` / `Tones` / `Patterns` story exports in *new* files) is a candidate follow-up not yet wired up — see [ADR-006 §Enforcement](./ADR-006-storybook-taxonomy-and-story-shape.md#enforcement). If you write a new story file with a banned export name today, no script will stop you; PR review is the gate.

## Out of scope

Captured here so they don't drift back in:

- **Manager chrome theming.** [PR #425](https://github.com/brikdesigns/brik-bds/pull/425) addressed the `setConfig` race; residual sidebar-doesn't-update-on-toggle is a selector audit task with its own PR.
- **Stackblitz integration on Canvas.** Real value but separate work — needs a Stackblitz prefill helper, build-time story serialization, and the `additionalActions` plumbing in every Canvas. Phase 5.
- **Full deprecated-page migration** (`brand/Brik.mdx`, `compliance/Healthcare-ADA.mdx`, `vocabularies/ImageMood.mdx`). Three docs-site PRs after this ADR lands.
- **Per-prop narrative** (Carbon's Accordion/Button pattern). Brik's split puts that on docs-site; in-Storybook prop docs are the ArgTypes table, full stop.
- **Storybook search re-ranking, sidebar groupings, sidebar icon decisions.** These belong with ADR-006 (story taxonomy / shape).

## Acceptance criteria

A page **conforms to ADR-007** when:

1. Top of file imports `Meta`, `Canvas`, `ArgTypes` from `@storybook/addon-docs/blocks`, imports `* as Stories`, imports `ComponentLinks`, contains `<Meta of={Stories} />`.
2. The first heading is one `# {Component name}`. Nothing above it except the imports and `<Meta>`.
3. Immediately after H1: `<ComponentLinks slug="..." />` then a 1–2 sentence description paragraph.
4. Unconditional required sections appear in this order, no omissions, no deviations from spelling: `## Default`, `## Props`. The first section may alternatively be `## Playground` on files that have not yet migrated per the [2026-05-18 amendment](#amendments) — lint accepts either; PR review enforces `## Default` for net-new components. `## Variants` is conditionally required — present only when the component ships ≥1 Q3 variant story per ADR-010, omitted for single-appearance components (see the [2026-07-22 amendment](#amendments)); when present it sits between the first section and `## Props` and must contain a `<Canvas>`. `## Patterns` is conditionally required — present only when the component has Q4/Q5 stories per ADR-010; when present it sits between `## Variants` and `## Props` and must contain a `<Canvas>`. `## CSS Override API` and `## Notes` are optional and follow `## Props` in that order.
5. No `---` dividers anywhere in the file.
6. No `## Usage`, `## When to use`, `## When NOT to use`, `## Source attribution`, `## Tokens`, or other narrative-bearing section. (Stubs MAY appear in the description: "See usage at [design.brikdesigns.com/docs/components/{slug}](...).")
7. Every `<Canvas>` references a story exported from the file's matching `*.stories.tsx`.
8. The page renders cleanly in **all three Storybook themes** (Brik Brand, Brik Brand Dark, Client Sim Font Audit) with no theme-specific visual breakage.
9. The page passes a static lint check: `scripts/lint-storybook-recipe.js` (added in Phase 1) reports zero violations.

A page violates ADR-007 if any of the above fails. Phase 3 closes when 100% of `components/ui/*/*.mdx` files conform.

## Amendments

### 2026-12-25 — Writing and formatting rules, and a guidance-page template

The recipe standard gains two sections: writing and formatting rules for every Storybook docs surface, and a template for guidance pages (non-component MDX).

- **Writing and formatting:** binds component MDX, guidance MDX and `parameters.docs.description` strings. Shared writing rules stay single-sourced in [fumadocs-content § Writing](../../.claude/standards/fumadocs-content.md); the recipe adds Storybook rules for structure, headings, history placement, code (`<Canvas>` / `<Source>` / fenced block), and story descriptions.
- **Guidance pages:** H1 + one-sentence summary → decision guide → concept sections → live examples → Related → History. Applies to `stories/Welcome.mdx`, `components/ui/Chart/ChartOverview.mdx` and `components/ui/ReadModePage/ReadModePage.mdx`.
- **`## When to use` stays banned.** Component guidance still lives on docs-site; a guidance page may carry a decision table instead.
- **Lint:** unchanged. The new rules are author-time guidance; [`scripts/lint-storybook-recipe.js`](../../scripts/lint-storybook-recipe.js) still checks component-page structure only.

**Decision driver:** OPERATOR SAID 2026-12-25 (VS Code session, `d2a06019-24b3-4f85-a5a5-b5ccf4f38640.jsonl:369`): "good work - we should have writing and formatting standards established for Storybook. Let's ensure these guidelines exist for agents. We'll need to work to follow these writing and formatting standards throughout storybook."

### 2026-07-22 — `## Variants` made conditional for single-appearance components

`## Variants` moves from **unconditionally required** to **conditionally required**, paralleling the treatment `## Patterns` already received in [#608](https://github.com/brikdesigns/brik-bds/issues/608).

- **New rule:** include `## Variants` IFF the matching `*.stories.tsx` ships ≥1 Q3 semantic-variant story (one per meaningful visual/behavioral state). A **single-appearance component** — a fixed-glyph or single-visual-state affordance whose only story is the `Default`/`Playground` sandbox (state is Controls-only) — omits the section entirely.
- **Reference omit case:** `CloseButton` — a fixed bold "X" dismiss glyph; `label` + `disabled` are Controls, not variants. It has no Q3 story, so a recipe-conformant page (`## Playground` → `## Props`, no `## Variants`) is now authorable without contriving a variant (banned by [ADR-006](./ADR-006-storybook-taxonomy-and-story-shape.md) / the story-shape standard).
- **Order preserved:** when present, `## Variants` still sits between the first section (`## Default` / `## Playground`) and `## Props`; a `## Variants` present-but-empty (no `<Canvas>`) still fails lint.
- **Lint:** [`scripts/lint-storybook-recipe.js`](../../scripts/lint-storybook-recipe.js) moves `## Variants` from `REQUIRED_SECTION_SPECS` to `CONDITIONAL_SECTIONS_WITH_CANVAS`.

**Decision driver:** `CloseButton` (surfaced documenting the [#893](https://github.com/brikdesigns/brik-bds/issues/893) tail) had no recipe-conformant page — the only ways to satisfy the old hard `## Variants` requirement were to contrive a variant story (banned) or leave the component undocumented. Making the section conditional resolves the contradiction the same way `## Patterns` was resolved.

### 2026-05-18 — Canonical first section renamed `## Playground` → `## Default`

The first required H2 section is renamed from `## Playground` to `## Default`. The matching story export and Canvas reference rename in lockstep (`export const Default`, `<Canvas of={Stories.Default} />`).

**Operational rule and migration posture** live in [ADR-010 §3 amendment](./ADR-010-storybook-axes-of-information.md). Summary:

- **New canon:** `## Default` heading, `export const Default`, `<Canvas of={Stories.Default} />`
- **Legacy accepted:** `## Playground` + `export const Playground` on files that have not yet been touched
- **Migration:** forward-only — rename when a file is touched anyway; no retroactive sweep
- **Lint:** [`scripts/lint-storybook-recipe.js`](../../scripts/lint-storybook-recipe.js) accepts either as the first required section during the transition

**Decision driver:** The Button + TextInput + 29 other gold-standard refactors landed `export const Default` while the recipe still required `## Playground` as the heading. The two stayed compatible (the heading and the canvas-of reference don't have to share a name), but it produced exactly the cross-referencing friction this recipe was meant to remove — a reader sees `## Playground` over a Canvas that links to `Stories.Default` and has to reconcile. Renaming closes that gap.

**Audit table above is not updated.** The "current state" table in [§Audit](#audit--current-state-of-six-representative-brik-component-pages) captures sections as named when the migration began. Those files still ship `## Playground`; the lint accepts them; they migrate to `## Default` opportunistically. Updating the table retroactively would erase the historical record this ADR is meant to preserve.

---

*Update cadence: this ADR is amended when the recipe materially changes (new required section, change in section order, change to the visual contract). Minor wording tweaks happen in [`.claude/standards/storybook-mdx-recipe.md`](../../.claude/standards/storybook-mdx-recipe.md), the operational standard auto-retrieved by the `storybook-mdx-recipe` skill on MDX edits. The lint script `scripts/lint-storybook-recipe.js` is the enforcement layer.*
