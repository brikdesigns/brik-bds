# ADR-006 — Storybook Taxonomy + Story Shape

**Status:** Accepted (2026-04-26); Part A amended 2026-05-16 (6-bucket flat taxonomy — see Amendments); Part B amended 2026-05-18 (canonical first-story name → `Default`); Part A amended 2026-05-18 (post-flatten audit corrections); Part A amended 2026-05-18 (table top-up for net-new members since 2026-05-16 — see Amendments); Part A amended 2026-12-18 (composition test replaces the border test for `Components/` vs `Containers/`); Part A amended 2026-12-14 (`Charts/` top-level, chart family split per chart); Part A amended 2026-07-22 (Cards top-level, Sections→Navigation, Blueprints promoted, Foundation/Assets populated, Displays dissolved — see Amendments)
**Rules in force:** [`storybook-story-shape.md`](../../.claude/standards/storybook-story-shape.md). This ADR records the decision and why; where the two differ, the standard wins and this ADR gets an amendment.
**Date:** 2026-04-26
**Supersedes:** —
**Superseded by:** —
**Related:** [ADR-004](./ADR-004-component-bloat-guardrails.md) (component bloat guardrails); [ADR-007](./ADR-007-storybook-page-recipe.md) (component page recipe — the page-formatting peer to this story-shape ADR)
**Owner:** Nick Stanerson

## Context

Two parallel cleanups landed on the same set of files at the same time:

1. **Taxonomy migration (Phase 1, merged):** PRs [#257](https://github.com/brikdesigns/brik-bds/pull/257), [#258](https://github.com/brikdesigns/brik-bds/pull/258), [#259](https://github.com/brikdesigns/brik-bds/pull/259) moved Form / Field / FieldGrid / Addable* under `Components/Form/*` and `Components/Addables/*`. The current Storybook sidebar mixes three top-level buckets — `Components/` (most primitives), `Displays/` (Card, Sheet, Modal, Table, Calendar, Accordion, Timeline, etc.), `Foundations/` (Avatar, Icons), plus `Theming/` and `Overview/` from the `stories/` dir.
2. **Story-shape audit (this ADR):** A 2026-04-26 review of `Banner.stories.tsx` and `EmptyState.stories.tsx` surfaced a copy-pasted file shape that defeats Storybook's primitives:

   ```text
   Playground       — args + controls
   Variants         — render() stacking 3-5 examples
   Tones            — render() stacking the tone axis
   Patterns         — render() stacking "use case" scenarios
   ```

   The `Variants` / `Tones` / `Patterns` buckets overlap by construction (a tone *is* a variant; a pattern *uses* variants), and the stacked-render approach forfeits per-story Chromatic snapshots, MCP discovery, working Controls, A11y addon coverage, and permalinks.

Both cleanups touch the same `*.stories.tsx` files. Doing them as separate passes means every file gets edited twice. This ADR merges them so the audit-pass touches each file once.

## Decision

Two parallel rules. Story files must satisfy both at merge time.

### Part A — Taxonomy: where stories live in the sidebar

> **Amended 2026-05-16.** The subcategory layer inside `Components/` is abolished and replaced by six flat top-level buckets defined by composition role. See the 2026-05-16 amendment entry and [#629](https://github.com/brikdesigns/brik-bds/issues/629). The `preview.tsx` `storySort.order` is updated in the rename sweep PRs (gated on #618 wrap), not in this amendment.

> **Operational source of truth moved.** The table below is the 2026-05-16 snapshot. `Blocks/` was dissolved into `Components/` on 2026-07-29 (see that amendment) and further buckets have changed since; the live taxonomy is [`storybook-story-shape.md` § Sidebar taxonomy](../../.claude/standards/storybook-story-shape.md#sidebar-taxonomy), matching `.storybook/preview.tsx` `storySort.order`.

The Storybook sidebar uses **six flat component top-levels** plus the unchanged structural ones. No subcategory layer inside any bucket.

| Bucket | Role | Members |
| --- | --- | --- |
| **`Components/`** | Single atomic primitive | button, button-group, filter-button, filter-toggle, filter-bar, text-link, address-input, password-input, text-input, text-area, number-input, search-input, select, multi-select, checkbox, radio, completion-toggle, switch, segmented-control, slider, stepper, file-uploader, pagination, badge, badge-group, chip, tag, tag-group, dot, counter, spinner, progress-bar, progress-circle, avatar, banner, empty-state, toast, tooltip, icons, marketing-illustration, divider, meter, service-tag, skeleton, modal, popover, collapsible, testimonial, nav-item |
| **`Containers/`** | Styled holder composing blocks into a bounded unit (own border/padding/elevation/radius) | card, collapsible-card, pricing-card, card-summary, card-testimonial, form, contact-form, feedback-form, login-form, search-form, sign-up-form, accordion, sheet, sheet-section, dialog, table, menu, notification-list, data-section, activity-timeline, calendar, task-console, board, addable-combo-list, addable-entry-list, addable-field-row-list, addable-tag-list, addable-text-list, catalog-picker |
| **`Blocks/`** *(dissolved 2026-07-29 → `Components/`)* | Fixed slot shape filled with atoms — used standalone and inside Containers | field, field-grid, date-picker, time-picker, bullet-list, checklist, interactive-list-item |
| **`Layouts/`** | Pure composition primitive — arrangement only, no styling beyond structure | stack, cluster, grid, frame, row, split, card-list |
| **`Sections/`** | Full-page composed region | nav-bar, footer, sidebar-navigation, sub-navigation, breadcrumb, progress-stepper, page-header, tab-bar |
| **`Tools/`** | Dev/internal utilities | brik-dev-bar, dev-feedback-widget |

**Unchanged top-levels:**

- **`Foundation/`** — design tokens, color, typography, icons, avatars.
- **`Patterns/`** — composite recipes that use multiple components together. Sub-bucket `Patterns/Forms/*` for form compositions; `Patterns/Pages/*` reserved for full-page blueprints.
- **`Theming/`** — theme switcher, atmosphere layers, navigation archetypes.
- **`Overview/`** — design-system metadata: Welcome, Health Dashboard, Token Coverage, Contrast Compliance.
- **`Deprecated/`** — retained only for migration reference. Sorted last. Tagged `['!manifest']` so MCP discovery skips them.

**Eliminated groups (as of the rename sweeps):**

- **`Components/<subcategory>/`** — the subcategory layer (`Action`, `Form`, `Input`, `Control`, etc.) is removed; atoms go directly to `Components/<component>`.
- **`Navigation/`** — `nav-bar`, `footer`, `sidebar-navigation`, `breadcrumb`, `progress-stepper` → `Sections/`.
- **`Displays/`** — bounded holders → `Containers/`; slot-shaped blocks → `Blocks/` (since dissolved into `Components/`); remaining atoms → `Components/`.

### Part B — Story shape: what's inside the file

> **Amended 2026-05-18** — canonical first-story name renamed from `Playground` to `Default`. See the 2026-05-18 amendment entry and [ADR-010 §3 amendment](./ADR-010-storybook-axes-of-information.md). Legacy `Playground` exports are grandfathered; migration is forward-only.

The story-shape decision lives here at the high level; the operational rules + the story-vs-control matrix are codified separately:

- **Two story shapes per file** — `Default` (args-driven sandbox; canonical first story) + one story per meaningful state, named directly (`Warning`, not `Variants > Warning`).
- **No `Variants` / `Tones` / `Patterns` gallery buckets** inside a component file. They duplicate the sidebar, break Controls, and merge axes that should split.
- **Narrow exception:** single-axis comparison galleries (`Sizes`, `Densities`, `Placements`) earn one dedicated story when side-by-side comparison is the entire point AND the autodocs page can't make the same comparison clear AND it's one axis, not a mix.
- **`render` is for irreducible cases only** — multi-component composition or hook-driven state machines args can't express. Not for documentation galleries.

**For the full operational rules — including the story-vs-control matrix (Q1–Q5: toolbar global / argTypes-only / dedicated story / irreducible render / play-only), MCP discipline, surface-tag rules, banned-export list, Storybook 9 imports, and the pre-commit checklist — see:**

- **[ADR-010 — Storybook axes of information](./ADR-010-storybook-axes-of-information.md)** — the story-vs-control matrix
- **[`.claude/standards/storybook-story-shape.md`](../../.claude/standards/storybook-story-shape.md)** — the canonical ruleset (retrieved via brik-rag at edit time by the `storybook-story-shape` skill)

The decisions above govern; the standard is the operational expression. When the standard and this Part B disagree, the standard is the live truth — open a PR amending this ADR (or ADR-010) when a *decision* changes.

## Migration

**Forward-only.** This ADR codifies the decisions; the file-level refactor of existing stories is **shelved**, not landed.

### Why shelved (and not retroactively applied)

A 142-file refactor sweep was prepared in 2026-04-26 (batches 0–11 covering deprecated cleanup, Feedback, Indicator, Action, Control, Form, Container, Card, Navigation, Overlay). It typechecked clean and was preserved on branch `task/storybook-shape-migration-wip` (commit `8daccd0`).

Between then and merge, [ADR-007](./ADR-007-storybook-page-recipe.md) shipped its Phase 3 page-recipe migration on `main` ([#433](https://github.com/brikdesigns/brik-bds/pull/433)–[#444](https://github.com/brikdesigns/brik-bds/pull/444)) — Carbon-style triple-link header, normative section order, H3 demotion, ComponentLinks block on every component MDX. ADR-007's work overlaps **137 of the 142 files** this branch touched. A merge or rebase would either re-introduce `Variants`/`Patterns` galleries (undoing ADR-007) or strip the page recipe (also undoing ADR-007).

Decision: ADR-007 wins on file content because it's already merged and lint-enforced. ADR-006's decisions stand as the rulebook; the existing-stories sweep is abandoned. The shelved branch stays as a reference if Phase 4 ever wants to revisit specific story bodies.

### Forward rule

**New component story files** — written after this ADR is accepted — use the amended taxonomy + two-shape model from day one:

- Title goes under `<Bucket>/<component>` using the live taxonomy in [`storybook-story-shape.md` § Sidebar taxonomy](../../.claude/standards/storybook-story-shape.md#sidebar-taxonomy) (e.g. `Components/button`, `Containers/card`, `Components/field`).
- No subcategory layer (`Components/Action/button` is the old style — superseded).
- File contains `Default` (args + controls; canonical first story) plus one args-driven story per meaningful state.
- No `Variants` / `Tones` / `Patterns` gallery buckets.
- Deprecated components move to `Deprecated/<component>` with `tags: ['!manifest']`.
- Axis-only galleries (`Sizes`, `Placements`) only when the narrow exception applies.

### Existing files

Pre-existing `*.stories.tsx` files keep whatever shape ADR-007's page-recipe pass left them in. **Do not retroactively rewrite** them to match this ADR — the conflict is documented above. If a specific component file is being touched anyway (a real refactor, prop addition, etc.), opportunistically migrate it to the two-shape model in the same PR.

### Out of scope (still applies)

- **SheetTypography (4 components) + `SheetSection.heading` vs `SheetSectionTitle`** — stays at `Displays/Sheet/*` until [ADR-004](./ADR-004-component-bloat-guardrails.md) §1 lands the Field-tier consolidation. That work touches portal sheets, not just BDS.
- **`Patterns/` top-level population** — empty for now. Will be seeded as recipes are documented.
- **`Avatar` story-shape refactor** — Foundations/Assets is its own taxonomy concern; revisit if/when Foundations gets its own pass.

## Rationale

- **One pass per file.** Taxonomy and story-shape touch the same lines (title strings + `export const` blocks). Doing them together avoids two rounds of merge churn.
- **Storybook is the gallery.** The sidebar, the autodocs page, and per-story permalinks are the gallery surface. A second gallery built inside `render` duplicates the surface Storybook already provides.
- **Each Storybook capability (Chromatic, MCP, Controls, A11y, deep-links) is per-story.** A story bundling N states forfeits N-1 capabilities for each one.
- **The `Variants`/`Tones`/`Patterns` buckets aren't crisp.** Across the audit, they consistently overlap and consistently mix axes. Sign the categories aren't real, not that they need refinement.
- **`Displays/` doesn't carry weight.** Card, Sheet, Modal, Table — they're all components with content slots. The Displays/Components split was inherited, not designed.
- **Simplicity scales.** Two story shapes + four sidebar buckets is a rule a contributor applies without consulting docs.
- **Complements [ADR-004](./ADR-004-component-bloat-guardrails.md).** ADR-004: don't add a new component when a prop will do. This ADR: don't add a new story bucket when args will do. Same shape of decision at a different layer.

## Alternatives considered

- **Keep the three intra-file buckets, write better separation rules.** Rejected — buckets overlap by construction. No rule keeps them disjoint without lawyering.
- **Keep `Displays/` as a top-level.** Rejected — the split implied a behavioral category that isn't real, and the contents are heterogeneous (Modal is interactive, Calendar is data, Card is layout).
- **Split the two cleanups into separate ADRs and PRs.** Rejected — they touch the same files. Doing them together is one audit pass instead of two.
- **Soft guidance only.** Rejected — the writing guide already says "single concept per story" and "args over render." Soft guidance hasn't held.

## Consequences

### Positive

- Chromatic catches per-state regressions instead of masking them in stacks
- MCP discovery returns the actual states agents need to recommend in portal/renew-pms
- Controls work on every story, not just the canonical `Default`
- Each state has a permalink and an a11y check
- Sidebar collapses from 3-5 inconsistent top-levels to 4 disciplined ones
- Story files get shorter (`<Stack>` / `<SectionLabel>` helpers and `render` blocks drop out)
- New contributor's mental model is "two shapes, four buckets" — not three overlapping intra-file categories and an undocumented sidebar

### Negative

- One-time migration cost across `components/ui/`. Mitigated by single-pass audit.
- Loses the at-a-glance "all variants in one screen" view inside a single story. Mitigated by autodocs page (renders all stories together) and the rare `Sizes`-style axis gallery.

### Neutral

- Story file count goes up; line count per file goes down. Net repo size roughly flat.
- Some sidebar deep-links in external docs / Notion will break when titles move. Acceptable; tracked separately if it becomes friction.

## Enforcement

- Operational ruleset lives in [`.claude/standards/storybook-story-shape.md`](../../.claude/standards/storybook-story-shape.md) and is auto-retrieved by the [`storybook-story-shape`](../../.claude/skills/storybook-story-shape/SKILL.md) skill on every `*.stories.tsx` edit.
- [ADR-010](./ADR-010-storybook-axes-of-information.md) carries the story-vs-control matrix referenced by Part B above.
- BDS `CLAUDE.md` "Storybook" section carries a one-line pointer to this ADR and to ADR-010.
- New component story files reviewed against the two-shape model + matrix in PR review.
- **Story-shape lint is wired** ([`scripts/lint-story-shape.js`](../../scripts/lint-story-shape.js), gated on pre-commit + CI via [`.github/workflows/storybook-story-shape-check.yml`](../../.github/workflows/storybook-story-shape-check.yml)) — rejects banned render-mode gallery exports (`Variants` / `Tones` / `Patterns` / `Examples`) and `*And*` axis-merge compounds in any `*.stories.tsx`. Extended by [#1321](https://github.com/brikdesigns/brik-bds/issues/1321) with structural MCP-payload rules: no `Playground` exports (canonical name is `Default`), `@summary` required and ≤ 60 chars on every story export, exactly one surface tag per meta, `@deprecated` components (or `Deprecated/` titles) require `!manifest`, and `InteractionTest…` exports require story-level `!manifest` with no `name:` override. Each rule shipped with the sweep that emptied its violation set — no allowlist. The Phase 3 sweep ([#1278](https://github.com/brikdesigns/brik-bds/issues/1278), [#1279](https://github.com/brikdesigns/brik-bds/issues/1279)) emptied the set repo-wide first, so **no grandfather allowlist is needed** — every file is expected to pass from day one ([#569](https://github.com/brikdesigns/brik-bds/issues/569)). The complementary page-recipe lint ([`scripts/lint-storybook-recipe.js`](../../scripts/lint-storybook-recipe.js)) covers `*.mdx` per ADR-007; the two operate at different layers (see §Reconciliation with ADR-007).
- Existing files are not retroactively swept. See Migration above for why.

## Amendments

### 2026-12-18 — Part A: a composition test replaces the border test (#3583)

OPERATOR SAID 2026-12-18 (chat, `~/.claude/projects/-Users-nickstanerson-Documents-GitHub-brik-brik-bds/9293aeee-958e-44c5-a114-8ff873138db7.jsonl:85`): "let's continue with the existing rule, but let's better define as the current ruling is too restrictive. We're not clear on the container logic with it's own border and padding since that technicallly pertains to any component and seems vague. Let's redefine our existing rules for better clarity. Calendar, for instance, is NOT a component considering it's comprised of several elements. status-list is NOT a component. Let's reasses - deep work."

The bucket set is unchanged. What changes is the test that sorts a member into `Components/` or `Containers/`. The old test ("styled holder with own border/padding/elevation/radius") sorted nothing: `text-input` has a border and is an atom, and `status-list` has none and is built from rows of `InteractiveListItem` + `Badge`. The new test asks what a thing is made of, not how it is painted.

**The test: one thing, or several things put together?** Ask in order. The first yes decides.

1. **Does a family bucket claim it?** A form-family holder goes to `Forms/`, a chart to `Charts/`, page content with no controls of its own (quote, prose, stat) to `Content/`, anything rendering a `<nav>` or page chrome to `Navigation/`, a pure arranger of any children to `Layouts/`, a full page section to `Blueprints/`.
2. **Is it several things?** Set aside the parts that belong to one thing (list below). If two or more parts are left that each do their own job, or it has a slot built to hold other components (a body, an action, a leading or trailing item), it goes to `Containers/`.
3. **Otherwise it is one thing** and goes to `Components/`.

**Parts that belong to one thing, and don't count:**

- its icon, image, avatar or status-badge icon
- its label, help text and its own value (a `Field`'s value, a `MultiSelect`'s chips)
- its own options and dropdown (a `RadioGroup`'s radios, a `Select`'s listbox)
- a button that acts only on itself: clear, reveal, step, remove, dismiss

Border, padding, radius and shadow play no part. A Container can be borderless (`status-list`), and a Component can be bordered (`text-input`).

In atomic-design terms ([Frost, ch. 2](https://atomicdesign.bradfrost.com/chapter-2/)), `Components/` holds atoms and `Containers/` holds molecules and organisms. In the [composition layers](../../docs-site/content/docs/build-standards/composition-layers.mdx) model, the Component layer is `Components/`; the Block, Control and Container layers are all `Containers/` unless step 1 claims them.

**Moves (23).** Forward-only `title:` re-titles; no component code or export changes.

| Member | From → to | Why |
| --- | --- | --- |
| `badge-group`, `tag-group`, `banner-group`, `button-group` | Components → Containers | A group of several components, each with its own job |
| `checklist-group` | Components → Containers | Several independent task rows under one title. `checkbox-group` stays because its boxes are one field's options |
| `field-grid` | Components → Containers | Holds several `Field`s. It is field-specific, so `Layouts/` does not claim it |
| `calendar` | Components → Containers | `CalendarToolbar` + the FullCalendar grid ([Calendar.tsx:16](../../components/ui/Calendar/Calendar.tsx#L16)). Supersedes the 2026-11-12 entry below |
| `calendar-toolbar` | Components → Containers | `Button`, `Popover` and `SegmentedControl`, each operated on its own |
| `filter-bar` | Components → Containers | `SearchInput` + filter controls + `Counter` |
| `comment-composer` | Components → Containers | `TextArea` + `Tag` + submit `Button` |
| `empty-state` | Components → Containers | Message + an action `Button` that acts elsewhere |
| `banner` | Components → Containers | Has an `action` slot ([Banner.tsx:43](../../components/ui/Banner/Banner.tsx#L43)). `toast` stays: its badge is its status icon and its close button only dismisses itself |
| `status-list` | Components → Containers | Rows of `InteractiveListItem` + `Badge` |
| `interactive-list-item` | Components → Containers | `leading` / `trailing` slots built to hold an avatar, badge or control ([InteractiveListItem.tsx:36-49](../../components/ui/InteractiveListItem/InteractiveListItem.tsx#L36-L49)) |
| `popover` | Components → Containers | A body slot that holds any component. `tooltip` stays: its content is a text hint |
| `dependent-select` | Components → Containers | Two fields (`Select` + `MultiSelect`), filled separately |
| `file-card` | Components → Containers | File preview + `ButtonGroup` actions + `FileUploader` |
| `search-overlay` | Components → Containers | `Modal` + `SearchInput` + `FilterToggle` + results |
| `pagination` | Components → Navigation | Renders `<nav aria-label="Pagination">` ([Pagination.tsx:145](../../components/ui/Pagination/Pagination.tsx#L145)), the same reason `period-nav` moved (#2611) |
| `progress-stepper` | Components → Navigation | Renders `<nav>` ([ProgressStepper.tsx:152](../../components/ui/ProgressStepper/ProgressStepper.tsx#L152)) |
| `block-quote`, `testimonial` | Components → Content | Page content with no controls of their own |
| `ambient-field` | Containers → Components | One decorative element: no slot, and it renders no other BDS component |

**Kept in `Components/` under the new test** (the near-misses): `toast`, `chip`, `close-button`, `tooltip`, `field`, `checklist`, `checkbox-group`, `radio-group`, `segmented-control`, `select`, `multi-select`, `service-tag-select`, `date-picker`, `time-picker`, `password-input`, `search-input`, `number-input`, `filter-button`, `cell-link`, `selectable-media-tile`, `file-uploader`. Every other `Containers/` member passes step 2 and stays.

AGENT DECIDED (revisable): `banner` → Containers while `toast` stays a Component, and `field` stays a Component while `field-grid` moves. Both follow from the test as written. Evidence: the rows above. Revert: re-title the member back and add it to the near-miss list with the reason.

- **Revert (whole amendment).** Restore the 2026-11-12 Part A wording in `storybook-story-shape.md` § Sidebar taxonomy and `composition-layers.mdx`, and re-title the 23 members back.
- **Visual baselines.** The moved story ids are re-keyed by the **Update Visual Baselines** workflow (`visual:rebaseline` label), never locally.

### 2026-12-14 — Part A: `Charts/` top-level added; chart family split into one page per chart

OPERATOR SAID 2026-12-14 (chat, `~/.claude/projects/-Users-nickstanerson-Documents-GitHub-brik-brik-bds/ade4508c-b974-4bdd-9a21-4399210642ab.jsonl:4`): "Let’s use Fable to perorm a comprehensive audit our storybook. We’re looking for broken components, broken formatting, inconsistent logic, fragmented logic. Let’s ensure our components are well built and categorized. We should have storybook best practices in place on when to create a story vs a establishing a component control property. Let’s also have “Chart” become its own category “Charts” along with Components and Containers. Our current chart component includes a number of nested components in one story - is this the right way to build our chart components? Should we individual? Let’s also look at components like “cell-link” - how is this different from text-link and table cell types? Let’s look at our table component - is this built properly? We have 15 stories. Is data-section and data-view built properly? Does this tie into our read-mode page logic?"

The new top-level is `Charts/`, placed after `Containers/` in `storySort.order`. `Components/chart` becomes `Charts/bar-chart`, `Charts/line-chart`, `Charts/donut-chart` and `Charts/sparkline`, plus a docs-only `Charts/overview` pinned first. Forward-only `title:` re-title and file split; no component code or export changes.

AGENT DECIDED (revisable): one story file and one MDX page per chart, not one combined file.

- **Evidence.** `Chart.stories.tsx` had one meta with `component: BarChart`, so the `Line`, `Donut`, `StatusDonut` and `SparklineInStat` stories were argless `render` stories with dead Controls, and `<ArgTypes of={Stories}>` documented `BarChart` props only. `LineChart` (`xKey`, `yAxisLabel`), `DonutChart` (`valueKey`, `centerLabel`, `colors`) and `Sparkline` (`pointLabels`, `label`) had no props table. The DataView "four views, one meta" exception (story-shape standard, Rule 4) does not apply: those views share one prop surface; the charts do not.
- **Kept deliberately.** The `*Dark` stories and the Loading, Empty and ErrorState stories stay for now. They break the story-vs-control matrix (theme is a toolbar global; loading and error are Controls), but they are the only dark-theme and state baselines the visual gate holds for charts. Removing them is a separate decision.
- **`ChartFrame`.** Public export with no story; documented in the `Charts/overview` page instead, which also holds the one chart-selection table.
- **Revert.** Re-title the four files back to `Components/chart` and merge them into one `Chart.stories.tsx` / `Chart.mdx`; drop `Charts` from `preview.tsx`.
- **Visual baselines.** The `components-chart-*` baselines are keyed by story id and are re-keyed by the **Update Visual Baselines** workflow (`visual:rebaseline` label), never locally.

### 2026-11-12 — Part A: `Containers/calendar` → `Components/calendar` (#2148)

AGENT DECIDED (revisable): re-title `Containers/calendar` to `Components/calendar`, joining the date/time family. Forward-only `title:` re-title; no component code changes.

- **Evidence.** `Containers/` is a "styled holder … own border/padding/elevation/radius" (Part A table). Calendar is an unbuilt placeholder ([Calendar.stories.tsx](../../components/ui/Calendar/Calendar.stories.tsx)) with no CSS file, so nothing supports the holder claim. `date-picker` and `time-picker` are `Components/`; `period-nav` moved to `Navigation/` (#2611) since it renders a `<nav>`.
- **Revert.** Re-title back to `Containers/calendar` and restore the docs link `containers-calendar--placeholder` if the built component turns out to own a bounded surface.
- **Visual baseline.** `containers-calendar-placeholder` is renamed by the **Update Visual Baselines** workflow (`visual:rebaseline` label), never locally.

### 2026-11-12 — Part A: product page archetypes live in `Blueprints/` (#2526)

AGENT DECIDED (revisable): broaden `Blueprints/` to hold product page archetypes; `Containers/read-mode-page` → **`Blueprints/read-mode-page`**. A forward-only `title:` re-title; no component code changes.

- **Why.** `read-mode-page` composes `PageHeader` + `DataSection` + `FieldGrid` + `Field` into a whole page, which is the Blueprint layer of the six composition layers, not a bounded holder. `Blueprints/` already means "assembled page-region template"; the only difference is surface (marketing vs product), and `read-mode-page` carries `surface-product` while the section templates carry `surface-web`.
- **Rejected: new `Archetypes/` top-level.** One Storybook member today (record edit, collection, profile and section hub are documented in docs-site only), so a new bucket would add a navigation hop with no discovery payoff, the same finding that dissolved `Blocks/` (2026-07-29).
- **Revert.** Re-title to `Containers/read-mode-page`, restore the inbound links (`containers-read-mode-page--*`) and the `preview.tsx` comment.
- **Visual baselines.** The two `containers-read-mode-page-*` baselines are renamed by the **Update Visual Baselines** workflow (`visual:rebaseline` label), never locally.

### 2026-09-10 — Part A: Modal → `Containers/`, Dialog → `Deprecated/` (#2365)

Two overlay-family corrections, both forward-only `title:` re-titles; no component code changes.

- `Components/modal` → **`Containers/modal`**. Modal owns a bounded surface — `--surface-primary` fill + `--border-radius-lg` + `--shadow-overlay` ([Modal.css:22-24](../../components/ui/Modal/Modal.css#L22)) — so by the Part A composition-role rule ("styled holder with own border/padding/elevation") it is a Container, not an atomic Component. This applies the same reasoning as the [2026-05-18 `dialog` relocation](#2026-05-18--part-a-table-top-up-for-net-new-members) (Components → Containers, "own border/padding/elevation surface").
- `Containers/dialog` → **`Deprecated/dialog`**. `Dialog` is `@deprecated` — superseded by `Modal preset="confirm"` ([Dialog.tsx:38](../../components/ui/Dialog/Dialog.tsx#L38)) — and already `!manifest`-tagged. Per Part A's `Deprecated/` rule, `!manifest`-tagged stories sort there; leaving it in `Containers/` alongside live holders was a straggler.

**Net effect:** the live overlay (Modal) sits in `Containers/` beside `sheet`, `dialog`'s deprecated stub sorts last under `Deprecated/`. Two docs-site Storybook-slug refs re-pointed ([modal.mdx](../../docs-site/content/docs/components/modal.mdx) → `containers-modal--overview`; [dialog.mdx](../../docs-site/content/docs/components/dialog.mdx) → `deprecated-dialog--overview`). The frozen Part A table is not rewritten (amendment convention); this entry is the source of truth.
### 2026-09-10 — Part A: `Content/` top-level added for content-rendering components (#2371)

A new `Content/` top-level bucket, sequenced after `Forms/`, groups the four content-rendering components that lack a bounded surface and were scattered under `Components/`:

- `Components/prose` → **`Content/prose`**
- `Components/content-block` → **`Content/content-block`**
- `Components/section-header` → **`Content/section-header`**
- `Components/marquee` → **`Content/marquee`**

Forward-only `title:` re-titles plus a `'Content'` entry after `'Forms'` in the `storySort.order` in [`.storybook/preview.tsx`](../../.storybook/preview.tsx); no component code changes. One docs-site Storybook-slug ref re-pointed ([marquee.mdx](../../docs-site/content/docs/components/marquee.mdx) → `content-marquee--overview`).

**Rationale.** Same name-family precedent as [`Cards/` (#1330)](#2026-07-22--part-a-cards-top-level-navigation-rename-blueprints-promoted-foundationassets-displays-dissolved-1330) and [`Forms/` (#1565)](#2026-07-29--part-a-forms-top-level-added-form-family-pulled-out-of-containers-1565): these four render page *content* (rich text, a titled band, a section heading ramp, a scrolling ticker) and read as one family, but scattered among ~48 `Components/` atoms they were hard to find. They are **not `Containers/`** — none owns a border/padding/elevation surface (`Prose.css` / `ContentBlock.css` / `SectionHeader.css` are near-empty), so the composition-role rule keeps them out of Containers; a `Content/` bucket names the family without misfiling them as holders.

**Distinct from `Content System`.** The pinned curated `Content System` section (Overview / Industries / Voices / Vocabularies / Compliance) is the **BCS vocabulary docs** — content *authoring* guidance, not components. `Content/` holds the content-rendering *components*. Two names, two layers; the storySort comment notes the distinction.

**Out of scope.** `block-quote` and `bullet-list` (other former-`Blocks/` members now in `Components/`) were not part of this move — revisit if the family grows.

Per the amendment convention this file follows, the frozen Part A table is not rewritten; this entry is the source of truth for the current bucket set.
### 2026-09-10 — Part A: `Cards/` folded back into `Containers/`; Collapsible → `Containers/` (#2386)

**This overrides the [2026-07-22 `Cards/` top-level (#1330)](#2026-07-22--part-a-cards-top-level-navigation-rename-blueprints-promoted-foundationassets-displays-dissolved-1330).** The card family returns to `Containers/`, and Collapsible joins it:

- `Cards/card` → **`Containers/card`**
- `Cards/card-list` → **`Containers/card-list`**
- `Cards/product-summary-card` → **`Containers/product-summary-card`**
- `Components/collapsible` → **`Containers/collapsible`**

(`pricing-card` is already `Deprecated/` and does not move; the `Cards/` top-level empties completely and its `storySort.order` entry is removed.)

**Operator ratification.** #1330 traded composition-role purity for name-family discoverability. This amendment reverses that trade — cards are bounded holders (own border/padding/elevation) and belong with the other holders. This is an explicit operator decision, not an agent-originated taxonomy change:

> OPERATOR SAID 2026-09-10 (chat): "Yes to 2 above" — ratifying "Cards + Collapsible → Containers ... reverses ADR-006 #1330. Proceed as an explicit ADR override."

Collapsible carries its own surface (`Collapsible.css` — `--surface-primary` fill + `--padding-lg` + `--border-radius-md`), so `Containers/` is the composition-role-correct home; the earlier `Components/` placement (2026-05-18, "split out ... no card surface") is superseded by the component's current shape.

Forward-only `title:` re-titles + `storySort.order` edit (`'Cards'` removed) + 8 Storybook-slug refs re-pointed (7 docs-site: card / card-list / product-summary-card / collapsible / collapsible-card ×3; 1 in-repo: [PricingCard.mdx](../../components/ui/PricingCard/PricingCard.mdx)). No component code changes. The living taxonomy tables in [`.claude/standards/storybook-story-shape.md`](../../.claude/standards/storybook-story-shape.md) are updated to match; the frozen Part A table is not rewritten (amendment convention).

**Note on the `Forms/` precedent.** #1565 cited #1330's name-family reasoning when creating `Forms/`. `Forms/` stands on its own merits (a large, cohesive card-less family) and is unaffected; this amendment narrows the name-family-wins principle to *not* apply where a composition-role home already fits cleanly, as it does for the card holders.

### 2026-07-29 — Part A: `Forms/` top-level added; form family pulled out of `Containers/` (#1565)

A new `Forms/` top-level bucket, sequenced right after `Cards/`, groups the six form-family stories that previously lived in `Containers/`:

- `Containers/form` → `Forms/form`
- `Containers/contact-form` → `Forms/contact-form`
- `Containers/feedback-form` → `Forms/feedback-form`
- `Containers/login-form` → `Forms/login-form`
- `Containers/sign-up-form` → `Forms/sign-up-form`
- `Containers/search-form` → `Forms/search-form`

Forward-only `title:` re-titles plus a `'Forms'` entry after `'Cards'` in the `storySort.order` in [`.storybook/preview.tsx`](../../.storybook/preview.tsx); no component code changes. The one docs-site `storybook.brikdesigns.com/?path=/docs/containers-form--overview` link re-points to `forms-form--*`.

**Rationale.** This is the same name-family move as the [2026-07-22 `Cards/` bucket (#1330)](#2026-07-22--part-a-cards-top-level-navigation-rename-blueprints-promoted-foundationassets-displays-dissolved-1330): name-family grouping wins over composition-role for a family large and cohesive enough that sidebar discoverability beats taxonomic purity. The form family — one base `Form` container plus five composed form demos — reads as one thing, and burying it inside `Containers/` alongside tables, sheets, and accordions made the family hard to find. All six are card-less form compositions; a `Forms/` bucket names the family the way `Cards/` names the card family.

**Supersedes the [2026-07-25 form-placement decision (#1323)](#2026-07-25--taxonomy-form-pattern-placement--tools-flattening-1323).** That amendment kept the composed forms in `Containers/`, reasoning that a `Patterns/` top-level for "five internal composition demos isn't warranted." That reasoning was against a *`Patterns/` nesting*; it predates applying the `Cards/` name-family precedent to the form family, and it excluded the base `Form` container. This amendment supersedes it: the family (all six, base `Form` included) moves to a flat `Forms/` bucket, not a `Patterns/Forms/` nesting. The #1323 Tools-flattening half of that amendment is unaffected.

Per the amendment convention this file follows, the frozen Part A table is not rewritten; this entry is the source of truth for the current bucket set. The living taxonomy tables in [`.claude/standards/storybook-story-shape.md`](../../.claude/standards/storybook-story-shape.md) are updated to match.

### 2026-07-29 — Part A: `Blocks/` dissolved into `Components/`

The `Blocks/` top-level bucket is retired; its six members re-title into `Components/`:

- `Blocks/field` → `Components/field`
- `Blocks/field-grid` → `Components/field-grid`
- `Blocks/bullet-list` → `Components/bullet-list`
- `Blocks/checklist` → `Components/checklist`
- `Blocks/interactive-list-item` → `Components/interactive-list-item`
- `Blocks/selectable-media-tile` → `Components/selectable-media-tile`

Forward-only `title:` re-titles plus removal of `'Blocks'` from the `storySort.order` in [`.storybook/preview.tsx`](../../.storybook/preview.tsx); no component code changes. The six docs-site `storybook.brikdesigns.com/?path=/docs/blocks-*` links re-point to `components-*`.

**Rationale.** `Blocks/` never earned its own top-level. It held six members against `Components/`'s ~48, and the "slot-shaped filler vs atomic primitive" split it encoded is a distinction users don't make when *reaching for* a component — they browse `Components/` for anything reusable and non-holder. The bucket added a navigation hop without a discovery payoff. Folding the fillers into `Components/` leaves the composition-role taxonomy intact where it does work (holders → `Containers/`/`Cards/`, arrangement → `Layouts/`, page regions → `Navigation/`/`Blueprints/`).

**Relationship to the [2026-07-25 picker reclassification (#1359)](#2026-07-25--part-a-date-picker--time-picker-reclassified-blocks--components-1359).** That amendment moved the pickers *out* of `Blocks/` on the reasoning that `Blocks/` was reserved for slot-shaped fillers and a picker fills no slot. This amendment goes further and concludes the reserved bucket itself isn't worth a top-level — the fillers are more discoverable alongside every other `Components/` primitive. #1359's picker move stands (a picker is a composite input control regardless); this pass simply removes the bucket the pickers were being distinguished *from*.

**Not affected.** This is a *sidebar-taxonomy* change only. The **Block composition layer** (Section→Layout→Container→Block→Component) in the build standards and [ADR-018](./ADR-018-card-preset-boundary.md)'s "conceptually Blocks" language refer to the composition-layer sense of "block," not this sidebar bucket, and are unchanged.

Per the amendment convention this file follows, the frozen Part A table is not rewritten; this entry is the source of truth for the current bucket set. The living taxonomy tables in [`.claude/standards/storybook-story-shape.md`](../../.claude/standards/storybook-story-shape.md) are updated to match.

### 2026-07-25 — Taxonomy: form-pattern placement + Tools flattening (#1323)

Two reconciliations between the written taxonomy and `.storybook/preview.tsx`, decided 2026-07-25:

- **Form patterns stay in `Containers/`.** The five composed form stories (`stories/patterns/forms/` — contact, feedback, login, search, sign-up) keep their shipped `Containers/<name>` titles. Their header comments previously claimed a `Patterns/Forms/` home per an early ADR-010 amendment; the #1330 8-bucket taxonomy defines no `Patterns/` top-level, and adding one for five internal composition demos isn't warranted. The comments now match the titles.
- **`Tools/` widget subcategory flattened.** `Tools/widgets/{events,feedback,inspect}` → `Tools/events-widget` / `Tools/feedback-widget` / `Tools/inspect-widget`, conforming to the flat `<Bucket>/<name>` rule. No exception carve-out.

### 2026-07-25 — Part A: date-picker + time-picker reclassified Blocks → Components (#1359)

Both pickers move from `Blocks/` to `Components/`. Forward-only `title:` re-title (`Blocks/date-picker` → `Components/date-picker`, same for `time-picker`) plus the `storySort.order` edit in [`.storybook/preview.tsx`](../../.storybook/preview.tsx); no component code changes.

**Rationale.** A date-picker / time-picker is a **composite input control the user operates as a single form field** — a trigger input plus a popover. That is the same shape as `select`, `multi-select`, and `address-input`, which have always lived in `Components/` (Part A table). The pickers were the odd members out in `Blocks/`, split from their sibling input controls. `Blocks/` is reserved for **slot-shaped layout fillers** — `field`, `field-grid`, `bullet-list`, `checklist`, `interactive-list-item` — a picker fills no slot shape, it *is* the control. Reclassifying restores the "composite input controls live in `Components/`" consistency. The Part A `Components/` role line ("Single atomic primitive") reads as "atomic UI **control**" — already inclusive of the composite inputs enumerated in that same row — so the frozen table is not rewritten (per the amendment convention this file follows).

**Also in this pass:** `Navigation/` `storySort.order` alphabetized (`top-navigation` had been sequenced ahead of `page-header`). No membership change.

### 2026-07-25 — Enforcement: structural lint rules (#1321)

The 2026-07-22 story-shape audit found that every surviving violation class was statically checkable but ungated — `Playground` naming, over-length `@summary` lines, dual surface tags, and untagged play-assertion stories all passed the name-only lint. [#1321](https://github.com/brikdesigns/brik-bds/issues/1321) swept each class to zero and added the five structural rules to `lint-story-shape.js` as hard `--enforce` failures (see §Enforcement). The `@summary` ≤ 60 requirement applies to story exports; a meta-level `@summary` remains recommended-not-gated.

### 2026-07-22 — Part A: Cards top-level, Navigation rename, Blueprints promoted, Foundation/Assets, Displays dissolved (#1330)

A sidebar-cleanup pass introduced three structural changes and two consolidations. All are forward-only `title:` re-titles plus a `storySort.order` rewrite in [`.storybook/preview.tsx`](../../.storybook/preview.tsx); no component code changes (the `NavBar → TopNavigation` component rename is a **separate breaking PR**, tracked apart from this taxonomy pass).

**New / renamed top-levels:**

| Bucket | Change | Members |
|---|---|---|
| `Cards/` | **New top-level.** Groups the card-named family by name, pulled out of `Containers/` + `Layouts/`. | card, card-list, pricing-card, product-summary-card |
| `Navigation/` | **Renamed from `Sections/`.** | breadcrumb, top-navigation, sidebar-navigation, sub-navigation, tab-bar, page-header |
| `Blueprints/` | **Promoted to top-level** (was the `Sections/Blueprints/` subfolder). | the 16 content-system section templates + footer |

**`Sections/` fully dissolved** — its members redistributed: nav items + `page-header` → `Navigation/`; `footer` → `Blueprints/` (page-region template); `progress-stepper` → `Components/` (it is a stepper primitive, not a page region).

**Consolidations:**

- **`Foundation/Assets/` populated** — `icon`, `icons`, `animated-icon`, `logo`, `avatar`, `image` moved out of `Components/` into the previously-empty `Foundation/Assets/` slot. Resolves the "multiple icon categories" scatter; assets are foundational, not atomic UI primitives.
- **`Displays/` dissolved** — its lone drifted member `data-view` → `Containers/` (it is a bounded data holder). The 2026-05-16 amendment already eliminated `Displays/`; this cleans up the straggler.

**Card-family-wins-over-layer exception.** The [2026-05-18 post-flatten correction](#2026-05-18--part-a-post-flatten-audit-corrections) placed `card-list` in `Layouts/` because it is arrangement-only (no surface). The new `Cards/` bucket overrides that for the card set: name-family grouping wins over composition-role for card-named primitives, so `card-list` lives in `Cards/` alongside `card`. This is a deliberate departure from the pure composition-role principle, accepted for sidebar discoverability given the size of the card family.

**Decision driver:** the realized sidebar had drifted (a standalone `Displays/data-view`, a `Sections/` bucket mixing navigation with non-navigation regions, six asset primitives scattered through `Components/`, blueprints buried one level deep). This pass trades a strict composition-role taxonomy for fewer, more atomic top-levels — the card family and the navigation family each read as one thing.

### 2026-05-05 — Taxonomy table top-up

The Components table in Part A is amended:

- **`catalog-picker`** moved from `Form` → `Addables`. The intent of `Addables` is "lists the user builds entry-by-entry" — `catalog-picker` matches that intent (catalog-driven entry selection). Keeping it in `Form` was an artifact of the original `Form/Input` consolidation in Phase 1.
- **`checklist`** added to `List` (was `ChecklistItem` under `Form`). Component renamed from `ChecklistItem` → `Checklist` in the same change to match the table convention; `bds-checklist-item` CSS classes renamed to `bds-checklist`. Breaking change for any consumer importing `ChecklistItem` from `@brikdesigns/bds`.
- **`interactive-list-item`** added to `List` (was `InteractiveListItem` under the now-removed `Components/Display/*` bucket). No rename; only the Storybook title moves.
- **`completion-toggle`** added to `Form` (was missing from the original table). Stays in `Form` as the atomic primitive paired with `checklist` as the labeled-row composition, mirroring the `Checkbox` / `Radio` pattern of atomic primitives staying in `Form`.

These are table top-ups, not structural changes — no new subcategories, just member reassignment. Lands alongside the Storybook title moves in a follow-on PR.

### 2026-05-18 — Part A: table top-up for net-new members

A sidebar audit found 14 stories that shipped between the 2026-05-16 amendment and 2026-05-18 but were never added to Part A's member tables. They're listed here so the bucket tables reflect the realized sidebar instead of the spec snapshot.

| Bucket | Added | PR / Source |
|---|---|---|
| `Components/` | `collapsible` | Split out from `collapsible-card` as a standalone primitive (no card surface) |
| `Components/` | `nav-item` | Atom used by `nav-bar`, `sidebar-navigation`, `sub-navigation` |
| `Components/` | `number-input` | [PR #704](https://github.com/brikdesigns/brik-bds/pull/704) — TextInput sibling with stepper buttons (closes [#623](https://github.com/brikdesigns/brik-bds/issues/623)) |
| `Components/` | `search-input` | TextInput sibling with clear button + leading icon (closes [#624](https://github.com/brikdesigns/brik-bds/issues/624)) |
| `Components/` | `slider` | Form input atom that was omitted from the 2026-05-16 spec table |
| `Components/` | `testimonial` | [PR #709](https://github.com/brikdesigns/brik-bds/pull/709) — renamed from `card-testimonial`; new variant lives in Components/ with `surface-web` tag. `card-testimonial` (Containers) is retained as the bounded-surface variant. |
| `Containers/` | `addable-tag-list` | New Addable family variant |
| `Containers/` | `contact-form` | [PR #637](https://github.com/brikdesigns/brik-bds/pull/637) — Patterns/Forms population (closes [#618](https://github.com/brikdesigns/brik-bds/issues/618) Batch A) |
| `Containers/` | `feedback-form` | [PR #637](https://github.com/brikdesigns/brik-bds/pull/637) |
| `Containers/` | `login-form` | [PR #637](https://github.com/brikdesigns/brik-bds/pull/637) |
| `Containers/` | `search-form` | [PR #637](https://github.com/brikdesigns/brik-bds/pull/637) / [PR #655](https://github.com/brikdesigns/brik-bds/pull/655) — Form gold-standard relocated |
| `Containers/` | `sign-up-form` | [PR #637](https://github.com/brikdesigns/brik-bds/pull/637) |
| `Containers/` | `dialog` | Relocated from `Components/` to `Containers/` (own border/padding/elevation surface) |
| `Sections/` | `sub-navigation` | New section primitive |

**Note on testimonial coexistence:** `Containers/card-testimonial` (bounded-surface variant) and `Components/testimonial` (`surface-web`-tagged primitive) both legitimately exist post-[#709](https://github.com/brikdesigns/brik-bds/pull/709) rename. Both are listed in their respective bucket rows; this is not a duplication.

**Layouts aspirational members.** `Layouts/` lists `row` and `split` but the components don't ship yet. The 2026-05-16 amendment kept them on the spec as planned future-scope primitives; that posture is unchanged. File `feat(layout): row` / `feat(layout): split` issues when consumer demand surfaces (sibling shape to [#622](https://github.com/brikdesigns/brik-bds/issues/622) / [#623](https://github.com/brikdesigns/brik-bds/issues/623) / [#624](https://github.com/brikdesigns/brik-bds/issues/624)). *Amended 2026-11-05: `Layouts/row` and `Layouts/split` now ship ([#2037](https://github.com/brikdesigns/brik-bds/issues/2037)); this note is historical.*

### 2026-05-18 — Part A: post-flatten audit corrections

A sidebar audit against the realized state of [#629](https://github.com/brikdesigns/brik-bds/issues/629) surfaced three member-assignment corrections to Part A's tables. All three are forward-only re-titles in [`.storybook/preview.tsx`](../../.storybook/preview.tsx) and the affected `*.stories.tsx` files; no component code changes.

| Member | Was | Now | Reasoning |
|---|---|---|---|
| `card-list` | `Containers/` | **`Layouts/`** | [CardList.css](../../components/ui/CardList/CardList.css) has no border / padding / elevation / radius — just `display: flex` + `gap` + `orientation` props. Matches the Layouts definition ("Pure composition primitive — arrangement only, no styling beyond structure"). The 2026-05-16 amendment listed it under Containers but the component's actual shape is Layout. |
| `card-control` | `Containers/` | **`Deprecated/`** | [CardControl.stories.tsx](../../components/ui/CardControl/CardControl.stories.tsx) is `!manifest`-tagged following [#657](https://github.com/brikdesigns/brik-bds/issues/657) / [PR #707](https://github.com/brikdesigns/brik-bds/pull/707) (deprecated; logic merged into `Card preset="control"` per [ADR-004](./ADR-004-component-bloat-guardrails.md)). Per Part A's `Deprecated/` rule, `!manifest`-tagged stories sort there. |
| `navigation-archetypes` | `Sections/` (then briefly `Theming/` in the audit) | **`Foundation/`** | [PR #675](https://github.com/brikdesigns/brik-bds/pull/675) dissolved `Theming/` as a top-level. The sibling theme-exploration page [`Foundation/Atmospheres`](../../stories/theming/Atmospheres.stories.tsx) is the live destination shape for this kind of content. NavigationArchetypes is a theming exploration (navigation IA patterns by archetype), not a page-level Section. |

Three docs-site Storybook URL refs were updated in the same change to point at the new slugs ([card-list.mdx:103](../../docs-site/content/docs/components/card-list.mdx#L103), [card.mdx:160–162](../../docs-site/content/docs/components/card.mdx#L160), [card-control.mdx:124](../../docs-site/content/docs/components/card-control.mdx#L124)) — the docs-site had already been authored against the corrected slugs in some places, so this fix restores consistency rather than introducing a new convention.

`.storybook/preview.tsx` `storySort.order` re-sequenced to the spec order: Overview → Foundation → Motion → Content System → Components → Containers → Blocks → Layouts → Sections → Tools → \* → Deprecated. The dead `Displays/` slot (no story file targets it; `dist/components/ui/SheetTypography/` is build output) was removed. `sub-navigation` added to the Sections allowlist; `card-list` added to the Layouts allowlist; `Navigation Archetypes` added to the Foundation allowlist.

### 2026-05-18 — Part B: canonical first-story name → `Default`

The canonical first story per file is renamed from `Playground` to `Default`. Operational rule and migration posture live in [ADR-010 §3 amendment](./ADR-010-storybook-axes-of-information.md). Part B's prose now reads `Default (args-driven sandbox)`; legacy `Playground` exports are grandfathered until each file is touched anyway.

**Decision driver:** The Button + TextInput gold-standard refactors ([PR #614](https://github.com/brikdesigns/brik-bds/pull/614), [PR #620](https://github.com/brikdesigns/brik-bds/pull/620), and the rest of the [#618](https://github.com/brikdesigns/brik-bds/issues/618) Batch A series) all landed `export const Default` while the ADRs and the recipe lint still named `Playground` as canonical. The name `Default` matches Carbon's named-reference shape and removes the friction between section heading (`## Playground`) and the actual story it embedded (`Stories.Default`) observed on the first 31 refactored files.

The recipe lint accepts either name as the first required section during the transition. PR review enforces `Default` for net-new components.

### 2026-05-16 — Part A: 6-bucket flat taxonomy (#629)

The `Components/<subcategory>/` layer, `Navigation/`, and `Displays/` top-levels are abolished. All component stories move to one of six flat top-level buckets defined by composition role.

**Decision driver:** subcategories under `Components/` (Action, Form, Indicator, Navigation, etc.) added depth without clarity — the split was inherited, not designed. `Displays/` vs `Components/` implied a behavioral category that wasn't real. Carbon, Material, and Chakra all use flat-ish top-level taxonomies for the same reason.

**Open member questions resolved (2026-05-15 mapping session):**

| Question | Resolution | Reasoning |
| --- | --- | --- |
| `Form` — Container or Component? | **Container** | Styled holder composing Field blocks — own border/padding/elevation |
| `Field` / `FieldGrid` — Block or Container? | **Block** | Fixed slot shape filled with atoms |
| `Addable*` family — Container or Block? | **Container** | Own border + padding + elevation around a composed list |
| `FilterBar` — Block or Container? | **Component** (sub-judgment) | Composed row, no own bounded surface today |
| `ButtonGroup` — Block or Container? | **Component** | Compound primitive, not a slot-shape Block |
| `NavBar`, `Footer`, `SidebarNavigation` — Section or Component? | **Section** | Page-level composed regions with surrounding structure |
| Sub-categories within top-levels | **Flat** | Reduces clicks; defer sub-folders unless a bucket exceeds ~30 items |
| `Theming/` (Blueprints) | **Parallel top-level** — unchanged | Foundation work, not component |
| `Foundations/` | **Unchanged** | Same reasoning |

**`preview.tsx` update:** `storySort.order` is updated in the rename sweep PRs (one per bucket, tracked in [#629](https://github.com/brikdesigns/brik-bds/issues/629)) after [#618](https://github.com/brikdesigns/brik-bds/issues/618) wraps. Existing `meta.title:` strings keep their current values during the migration window; new stories use the flat bucket path from this date forward.
