---
name: Component build standard (BDS)
description: Canonical rules for building components in components/ui/. File layout, CSS structure, token discipline, primitives-first composition, prop conventions, states, accessibility, sizing.
type: reference
scope: brik-bds
applies-to: "**/components/ui/**/*.{tsx,css}"
retrieved-via: brik-rag query "component build standard"
last-verified: 2026-08-25
---

# Component build standard (BDS)

Rules for `brik-bds/components/ui/**/*.{tsx,css}`. Source of truth lives in this file (git-tracked); agents retrieve via `brik-rag query "component build standard"`.

**Out of scope:** story file shape (see [storybook-story-shape](./storybook-story-shape.md)); MDX page recipe (see [storybook-mdx-recipe](./storybook-mdx-recipe.md)); toolbar globals (see [storybook-toolbar-globals](./storybook-toolbar-globals.md)).

## Pre-implementation — build directly in Storybook

BDS components are designed by building them in `.tsx` + `.css` and iterating in **Storybook** — Storybook + the coded component are the component source of truth. There is no separate mockup gate.

- **Figma** is the *token* source of truth (and an optional visual reference that may legitimately differ from code) — not a component-layout gate.
- **Paper is for website / client builds, NEVER BDS components.** Do not mock BDS components in Paper.
- Prefer **nesting existing token-sized primitives** (they fit any container — card, list row, table cell) over authoring new components. Reach for a new component only when the purpose test below justifies it.

**Discipline:** all values come from BDS token CSS variables — never raw hex / hardcoded sizes (see § Tokens only). Validate component CSS across themes in Storybook, especially the ★ Client Sim theme (it assigns distinct typefaces per family to expose mismatches).

## Component vs variant vs control — decide this first

Before writing any code, place the thing you are building in one of three tiers. The tier determines where it lives, what it exports, and how it appears in Storybook.

### The three tiers

| Tier | Definition | Where it lives | Storybook shape |
| --- | --- | --- | --- |
| **Component** | Standalone purpose + recognizable identity. A designer or developer reaches for it by name because it has a distinct UX contract. | `components/ui/ComponentName/` — own directory, MDX, public export | One or more stories in its own file |
| **Variant** | A distinct contextual expression of a component that carries its own semantic signal: own color logic, icon convention, or behavioral expectation. A designer would choose it intentionally in a wireframe. | Same directory as its component | Dedicated story (ADR-010 Q3) |
| **Control / Prop** | Customization within a variant that does not change the component's identity or contextual meaning. | A prop or `argTypes` entry | `argTypes` only — never a story |

### Decision questions

1. **Would a designer or developer reach for this by name?** If yes → it is a component.
2. **Does it carry a semantic signal a designer would choose deliberately** (own icon, own color logic, distinct behavioral expectation)? If yes → it is a variant (story). If no → it is a control.
3. **Does it share >70% of props or CSS with an existing primitive?** If yes and the purpose test above did not already justify a component → extend the primitive with a prop instead.

### Examples

| Thing | Tier | Reasoning |
| --- | --- | --- |
| `Toast` | Component | Standalone notification surface; reached for by name |
| `Toast` `tone="destructive"` | Variant / story | Own icon + color logic; designer picks it deliberately |
| `Toast` `showActions={false}` | Control | Does not change Toast's identity |
| `TextInput` | Component | Core text-entry primitive |
| `TextInput` on-dark | Variant / story | Borderless visual contract for dark surfaces; designer chooses it intentionally |
| `TextInput` `size="lg"` | Control | Does not change TextInput's identity |
| `SearchInput` | Component | Distinct search affordance, clear-button interaction, `role="search"` — its own UX contract |
| `EmailInput` | ❌ Not a component | `type="email"` is a browser hint; no UX distinction from `TextInput` |

See [ADR-004 §Amendment 2026-05-17](../../docs/adrs/ADR-004-component-bloat-guardrails.md) for the full purpose-test rationale and the corrected input taxonomy.

### Preset boundary — the far edge of a `preset` (ADR-018)

ADR-004 routes *new shape → component or preset* (prefer a preset for a same-surface layout variant). [ADR-018](../../docs/adrs/ADR-018-card-preset-boundary.md) adds the boundary on the **other** side:

> A **`preset`** on a container is justified only when it renders the **same bounded surface in a different _generic, content-agnostic_ arrangement**. The moment a candidate preset (a) prescribes a **content-typed** layout (a "service card", a "pricing tier"), (b) exists to be **arranged by a parent** (a grid cell, a carousel slide), or (c) **hardcodes structure that blocks composition** (a fixed heading level, no `children` slot, an embedded responsive breakpoint) — it is a **Block**, a **Section/Layout element**, or a **standalone Component**, never a container preset.

Diagnostic: if you're about to add `preset="{content-type}"` (`preset="testimonial"`, `preset="pricing"`) or a preset whose entire job is to be repeated by a layout, stop — that's a Block/Section/Component. `Card preset="display"` is grandfathered as the documented `CardGrid` cell; do not propagate the pattern to new content types.

## File structure

```
components/ui/ComponentName/
├── ComponentName.tsx           Logic + class composition
├── ComponentName.css           All visual styles
├── ComponentName.stories.tsx   Storybook stories
├── ComponentName.mdx           Documentation page
├── index.ts                    Public exports
└── VariantName.tsx             Semantic variant (rare)
```

## Styles live in CSS — never inline

`.tsx` handles logic, `.css` handles appearance. No `CSSProperties` objects, no `as unknown as number` casts.

```tsx
import './Badge.css';

return (
  <span className={bdsClass('bds-badge', `bds-badge--${size}`, `bds-badge--${status}`, className)}
        style={style} {...props}>
    {children}
  </span>
);
```

Inline `style` is acceptable only for:

- Pass-through of user-provided `style` prop
- Runtime-calculated values (percentages, positions)
- Story layout helpers (`.stories.tsx` only)

## Class naming — BEM under the `bds-` namespace

```
.bds-{component}                       base
.bds-{component}--{variant}            variant or size
.bds-{component}--{state}              state (loading, selected, current, disabled)
.bds-{component}__{slot}               child element (slot)
.bds-{component}__{slot}--{modifier}   slot modifier
```

**The `__slot` suffix is governed by shape, not a list.** Any kebab-case slot matching the grammar `bds-<block>__<slot>--<modifier>` passes — a well-formed new slot needs no canon edit. Malformed shapes (camelCase, single underscores, uppercase) fail `slot-pattern-check`. Marketing/layout *terms* (`__eyebrow`, `__hero-title`) are well-shaped but banned semantically by `lint-blueprint-naming`. See [ADR-017](../../docs/adrs/ADR-017-slot-pattern-gate-supersedes-closed-allowlist.md) (which superseded ADR-008 §2's closed allowlist) and [`docs/SLOT-ALLOWLIST.md`](../../docs/SLOT-ALLOWLIST.md) for the pattern spec.

| What | Canon source |
| --- | --- |
| BEM rules, `bds-` namespace, structural-only modifier rule, id generation | [Naming Conventions](../../docs-site/content/docs/build-standards/naming-principles.mdx) |
| Slot pattern spec + banned semantic slots | [`docs/SLOT-ALLOWLIST.md`](../../docs/SLOT-ALLOWLIST.md) |
| Why the system governs by pattern, not an enumerated allowlist | [ADR-017](../../docs/adrs/ADR-017-slot-pattern-gate-supersedes-closed-allowlist.md) (supersedes [ADR-008](../../docs/adrs/ADR-008-naming-canon-closed-allowlist.md) §2) |

When this standard and the canon disagree, the canon wins. Open a PR to align this file.

## Tokens only — no hardcoded values, no primitives

All values come from **semantic** tokens. A token name is born in Figma only; the authority is the Figma-generated files (`tokens/figma-tokens*.css`, `modes-*.css`, `layout-fluid.css`). `dist/tokens.css` is build output that also bundles hand-written names.

```css
/* Right — semantic tokens */
.bds-card {
  padding: var(--bds-padding-lg);
  border: var(--bds-border-width-md) solid var(--bds-border-secondary);
  font-size: var(--bds-body-md);
}

/* Wrong — hardcoded */
.bds-card { padding: 24px; border: 1px solid #e0e0e0; font-size: 16px; }

/* Wrong — primitives leak through */
.bds-card { padding: var(--space--700); font-size: var(--font-size--400); }
```

**Tokens in TS/TSX** — never write raw `var(--...)` strings in an inline `style={{…}}` object. In a BDS component the fix is **CSS-over-inline**: move the token into the component's CSS file, keyed on state via class / `[data-*]` / `[aria-*]` (see [§ Styles live in CSS](#styles-live-in-css--never-inline)). Enforced by `scripts/lint-inline-var.mjs` (brik-bds#892) — the gate fails the build on a new inline token consumer.

The **one** inline use that is allowed: *defining* a `--bds-*` custom property as a runtime binding — a value the component computes at render and the CSS reads back. This is the sanctioned Component-tier pattern in [token-anatomy](../../docs-site/content/docs/foundation/token-anatomy.mdx), not a token *consumer*.

```tsx
/* Wrong — consuming a token in an inline style value → move it to the component CSS */
style={{ color: 'var(--bds-text-primary)', fontSize: '16px' }}

/* Right — defining a --bds-* custom property inline is a runtime binding, not consumption */
style={{ '--bds-slider-percent': `${pct}%` }}  // CSS reads var(--bds-slider-percent)
```

> **Not `@/lib/tokens`.** Consumer apps (portal / renew / freedom) have a typed token layer imported from `@/lib/tokens` + `@/lib/styles` for their *app* code — that alias does **not** exist in brik-bds itself. Here, a component's tokens live in its CSS file.

Validate every token reference against the Figma-generated files before using it — the [`validate-token-names`](../../) skill auto-invokes on relevant edits.

## Compose primitives — never reimplement them

Blueprints and BDS components MUST compose existing primitives instead of reimplementing them with raw HTML and custom CSS.

```tsx
/* Right — compose */
import { LinkButton } from '../../components/ui/Button/LinkButton';
import { Breadcrumb } from '../../components/ui/Breadcrumb/Breadcrumb';

<Breadcrumb items={breadcrumb} />
<LinkButton href={cta.url} variant="primary" size="md">{cta.label}</LinkButton>

/* Wrong — raw HTML with custom classes */
<nav className="bp-hero__breadcrumb"><ol>...</ol></nav>
<a href={cta.url} className="bp-hero__cta">{cta.label}</a>
```

```astro
{/* Astro composes BDS classes via the canonical button pattern */}
<a href={cta.url} class="bds-button bds-button--primary bds-button--size-md">
  <span class="bds-button__content">{cta.label}</span>
</a>
```

**Why:** reimplementing a primitive (a) breaks variant + size consistency, (b) duplicates a11y handling, (c) duplicates token logic, (d) drifts away from the BDS story shape.

**Before writing JSX**, query `bds-find` or the Storybook MCP to confirm which primitives exist. If a primitive doesn't exist that the blueprint needs, build the primitive first (separate PR) and consume it from the blueprint, not the other way around.

## Icons in components

### Always use `<Icon>` — never inline SVGs

BDS uses [Phosphor icons](https://phosphoricons.com/) via `@iconify/react`. Named constants live in [`components/icons.ts`](../../components/icons.ts).

```tsx
/* Right — named constant + Icon component */
import { Icon } from '@iconify/react';
import { X, Eye, EyeSlash, MagnifyingGlass } from '../../icons';

<Icon icon={X} />
<Icon icon={showPassword ? EyeSlash : Eye} />

/* Wrong — inline SVG when an icons.ts constant exists */
const XIcon = () => <svg width="14" height="14">...</svg>;

/* Wrong — raw Iconify string, not from icons.ts */
<Icon icon="ph:x" />
```

**Why:** inline SVGs hardcode their own dimensions via `width`/`height` attributes and bypass the font-size sizing system. They also duplicate an icon that's already tested and bundled.

**Before writing any icon SVG inline**, check `components/icons.ts`. If the icon you need isn't there, add it to `icons.ts` as a named constant — don't embed the SVG.

### Size icons via `font-size` — never `width`/`height`

`<Icon>` renders as an inline SVG that scales with the CSS `font-size` of its parent. Set `font-size` on the button or wrapper, not `width`/`height` on the icon element.

```css
/* Right — font-size on the parent button */
.bds-search-input__clear {
  font-size: var(--bds-icon-sm); /* 16px — scales the Icon inside */
}

/* Wrong — hardcoded dimensions on the icon itself */
<Icon icon={X} width={14} height={14} />
```

### Canonical icon sizes for controls (4px grid)

Icons inside form controls and action buttons must be on the 4px grid. Use `font-size` on the parent wrapper.

| Control height | Icon size | CSS value |
| --- | --- | --- |
| `sm` — 32px | 12px | `font-size: 12px` |
| `md` — 40px | 16px | `font-size: var(--bds-icon-sm)` |
| `lg` — 48px | 16px | `font-size: var(--bds-icon-sm)` |
| Standalone / header | 20px | `font-size: var(--bds-icon-lg)` |

**Avoid `--icon-xs` (≈14px) and `--icon-md` (18px)** — both are off the 4px grid. Use 12, 16, or 20 instead.

### Icon containers — padding composes to the 4-point grid

An icon container is any square affordance wrapping a single glyph — a dismiss button, an IconButton, a badge's leading-icon slot. Size the glyph with `font-size` (never `width`/`height` — see above), then reach the 4-point grid (24 / 32 / 40 / 48 / 56) with symmetric `--padding-*`. Don't hardcode the container's `width`/`height` — let padding + font-size resolve it.

Base padding primitives: `--padding-tiny` 8px · `--padding-xs` 10px · `--padding-sm` 12px. Verified on-grid recipes:

| Container | Glyph (`font-size`) | Padding each side | Sum |
| --- | --- | --- | --- |
| 32px (`sm`) | 16px `--bds-icon-sm` | 8px `--bds-padding-tiny` | 8 + 16 + 8 = 32 ✓ |
| 40px (`md`) | 20px `--bds-icon-lg` | 10px `--bds-padding-xs` | 10 + 20 + 10 = 40 ✓ |
| 40px (`md`) | 16px `--bds-icon-sm` | 12px `--bds-padding-sm` | 12 + 16 + 12 = 40 ✓ |

**Reference implementations:** `CloseButton` uses the 10 + 20 + 10 = 40 recipe; `IconButton` follows the `tiny/sm/md/lg/xl` grid in "Button & IconButton sizing" below. Match those before hand-rolling padding — the off-grid glyph sizes above are the usual cause of a container that misses the grid.

## Props — canonical shape

```
variant     union type for visual style
size        'sm' | 'md' | 'lg' (some add 'xs' / 'xl' / 'tiny')
className   composed via bdsClass(), user classes last
style       pass-through for overrides
...props    spread remaining HTML attributes
```

Extend from the matching HTML attributes interface:

```tsx
interface BadgeProps extends HTMLAttributes<HTMLSpanElement> { ... }
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { ... }
```

The canonical `variant` / `size` union values per component live in [`manifest/component-axes.json`](../../manifest/component-axes.json) — auto-generated from the exported types via [ADR-009](../../docs/adrs/ADR-009-typegen-component-axes.md). Don't invent new values; if a new union member is needed, update the type and re-run `npm run typegen:axes`.

## Class composition

```tsx
import { bdsClass } from '../../utils';

const classes = bdsClass(
  'bds-component',                       // base
  `bds-component--${variant}`,           // variant
  `bds-component--${size}`,              // size
  loading && 'bds-component--loading',   // conditional
  className                              // user classes (last)
);
```

Falsy values are filtered automatically.

## Interactive states

For any component with hover, focus, or active behavior:

```css
.bds-component { }
.bds-component:hover:not(:disabled):not(.bds-component--loading) { }
.bds-component:active:not(:disabled) { }
.bds-component:focus-visible { }
.bds-component:disabled { }
```

**Selection is not a per-component invention.** A persistent `aria-pressed` toggle whose chosen state reads as brand emphasis is **one** interaction with one canonical source — consume it, don't re-copy the `aria-pressed` wiring and re-paint the tint and ring in your own CSS. Four components hand-roll it today (`CompletionToggle`, `InteractiveListItem`, `FilterToggle`, `SelectableMediaTile`); that duplication is the drift, not the pattern. And a selected **row** (list) and a selected **tile** (grid) share the semantics but not the CSS — never port one layout's selected styling onto the other. Canon: [Selectable](https://design.brikdesigns.com/docs/foundation/interaction-states#selectable).

## Semantic splitting

Split a component when different props render different HTML elements, require different prop sets, or carry different a11y contracts:

```
Button      → <button>     in-page actions
LinkButton  → <a>          navigation styled as button
IconButton  → <button>     icon-only with aria-label
```

Don't split for visual variants — that's what the `variant` prop is for.

## Danger variants

Interactive components that trigger destructive actions get danger variants:

```
danger           filled red
danger-outline   red border
danger-ghost     red text only
```

Not every component needs all three. Only add what makes sense.

## Accessibility — required minimums

```
Icon-only buttons     aria-label required (via label prop)
Loading state         aria-busy="true"
Disabled state        native disabled attribute (never aria-disabled alone)
Focus                 focus-visible outline, never removed
Links as buttons      role="button" on <a>
Danger actions        color + text/icon (never color alone)
```

A11y behavior — keyboard nav, focus management, dismissal handlers — composes from **Radix UI primitives** (`@radix-ui/react-*`). BDS owns the styling. Never use shadcn/ui or other CSS-variable libraries (brik-bds CLAUDE.md non-negotiable).

## Button & IconButton sizing — the 4-point grid

All sizes follow the 4px grid (24, 32, 40, 48, 56 px). Text and icon-only `Button` share the same height at every size.

```
xs    (24px)   Compact UI — sidebar icons, inline badges, dense lists
sm    (32px)   Table cells, filter bars, toolbars, section titles, compact card footers
md    (40px)   Default — page-header actions, form controls, dialog footers, standard cards
lg    (48px)   Dialog / sheet primary confirm
xl    (56px)   Hero actions — landing pages, mobile touch targets
```

**Grouping rules (ButtonGroup):**

- **One primary per group.** Everything else is secondary / outline / ghost.
- **Max 3 buttons per group, primary included.** A 4th+ rolls into an overflow control that opens a `Menu` — ellipsis icon button for icon groups, "View More" text button for text groups.
- **One size per group.** Text and icon buttons grouped together share a size (and therefore height). If heights look mismatched, fix the child `size`; if they truly differ at the same size, revisit the size tokens.

**Context rules:**

- **Table cells** → `sm`: a single text button, or icon buttons (view / edit / delete) — also `sm`. `TableActionsCell` defaults to `sm`.
- **Page headers** → `md` for every action in `PageHeaderActions`, one primary.
- **Filter bars / toolbars** → one size below the page header's buttons (`sm` under an `md` header); never `primary`.
- **Section titles** → `sm`, text and icon buttons the same size.
- **Dialog / sheet actions** → `md` for secondary, `lg` for primary confirm.
- **Card footers** → `sm` for compact cards, `md` for standard cards.
- **Inline with text** → `xs` only, and only when the button is decorative.

**IconButton ≠ smaller Button.** An icon-only button at a given size is the same height as a labeled Button at that size. Don't mix sizes in one row to fake a "compact" icon button.

## Table cell patterns

Table cells accept any ReactNode. Consistent patterns per column type:

```
Status column       Badge or StatusBadge (never raw text for status)
Action column       IconButton (md, right-aligned, flex row with gap-xs)
Name/title column   CellLink (a TextLink — style in TextLink.mdx § Standard)
Metadata column     Plain text (text-secondary, body-sm)
Tag column          Tag component (sm size)
```

**One datum per cell.** A cell never pairs a Tag or Badge with text, an ID with a name, two values with a separator, or a link with data — each gets its own column. Cell types, exceptions and the GitHub label → Tag colour map: [`docs-site/content/docs/components/table.mdx` § Cell standard](../../docs-site/content/docs/components/table.mdx) (#3074).

**Action column rules:**

- Use `IconButton` at `md` size for all row-level actions.
- Right-align actions with `justify-content: flex-end`.
- Group multiple actions in a flex row with `gap-xs`.
- Primary action first (leftmost), destructive last.
- Use `title` prop on every IconButton — it is the only label visible on hover.

**Text links in cells:**

- Use `TextLink` (not raw `<a>`) for navigable names.
- Color: `text-primary`, never `text-brand` inside table rows.
- No underline by default — underline on hover only.
- If the entire row is clickable, don't also make the name a link (double navigation).

## Anti-patterns — re-read before component work

```tsx
// ❌ Ghost variant on a primary action
<IconButton variant="ghost" icon={<Play />} label="Start" />
// ✅ Preserve the action's hierarchy
<IconButton variant="primary" icon={<Play />} label="Start" />
// Rule: Converting Button → IconButton doesn't change the action's importance.

// ❌ Raw var() string in style prop
style={{ color: 'var(--bds-text-primary)', fontSize: '16px' }}
// ✅ Import from the token layer
import { color, font } from '@/lib/tokens';
style={{ color: color.text.primary, fontSize: font.size.body.md }}

// ❌ Hardcoded hex
style={{ backgroundColor: '#E35335' }}
// ✅ Always look up the semantic token
style={{ backgroundColor: color.brand.primary }}

// ❌ Font family with wrong size scale
style={{ fontSize: font.size.body.md, fontFamily: font.family.heading }}
// ✅ Use composed style presets
import { text } from '@/lib/styles';
style={text.body}  // family + size + lineHeight matched correctly

// ❌ Heading element using body font family
.bds-card__name { font-family: var(--font-family-body); }
// ✅ Semantic family matches element role
.bds-card__name { font-family: var(--font-family-heading); }
// Heading/title/name → --font-family-heading
// Label/badge/tag/button/caption → --font-family-label
// Body copy/description → --font-family-body
//
// WHY: BDS defaults all three tokens to Poppins, so misuse is invisible during
// BDS development. The violation surfaces only when a client theme assigns
// distinct typefaces per family. Always validate component CSS with the
// ★ Client Sim theme in Storybook — it assigns Georgia/Verdana/Courier New
// to expose mismatches instantly.
//
// HEADING SCALE STARTS AT 18px: --bds-heading-tiny = font-size/200 = 18px.
// font-size/100 (16px) is body/label territory. Never use it on a heading element.

// ❌ Editing the submodule directly
// brik-client-portal/brik-bds/components/ui/Button/Button.css
// ✅ Edit in the standalone repo, sync to consumers
// ~/Documents/GitHub/brik/brik-bds/
// Then: ./scripts/bds-sync.sh in each consuming project
```

## Retiring a `@deprecated` component

A `@deprecated` JSDoc tag is a *promise to remove the component*, not a permanent label. Without a retirement schedule, deprecated components ship banned-shape stories indefinitely — the AlertBanner case ([#605](https://github.com/brikdesigns/brik-bds/issues/605)) is the prototype: a `Variants` + `Patterns` story file lingered after the component was superseded by `<Banner tone="warning|error|information" />`, hidden from MCP via `tags: ['!manifest']` but still visible to humans in Storybook.

Every deprecation moves through three stages:

| Stage | When | What happens | What stays |
| --- | --- | --- | --- |
| **1. Deprecation lands** | A `@deprecated` JSDoc tag is added to the exported component | Story file gets `tags: ['!manifest']`; MDX `## Notes` adds *"Deprecated — use `<X>` instead. Stories will be retired in `vN.M`."*; file a retirement-tracker issue with the target version | Component continues to ship; consumers keep working |
| **2. Stories retired** | **Two minor releases after Stage 1** (default; override via the JSDoc sentinel below) | Delete `Component.stories.tsx` + `Component.mdx`; PR references the tracker issue | `Component.tsx` + `Component.css` + `index.ts` export remain — consumers on the old API don't break |
| **3. Component removed** | At the next **major** release | Delete the component directory; remove `index.ts` export; confirm consumer audit (portal / renew / web/{slug}) before merge | Tracker issue closes |

### `@deprecated` JSDoc shape

Every `@deprecated` tag must name the replacement and (optionally) override the default retirement schedule:

```tsx
/**
 * @deprecated Use `<Banner tone="warning" />` instead.
 *   Slated for retirement in v0.70 (current: v0.67).
 */
export function AlertBanner(...) { ... }
```

The sentinel `Slated for retirement in vN.M` parses cleanly for future linting (deferred — see #607). Omit it to accept the default (two minors after the tag was added).

### Default schedule (N=2 minors)

Two minor releases is the Carbon-aligned default — long enough for downstream consumers to migrate at a comfortable cadence, short enough that drift doesn't accumulate. Override with the JSDoc sentinel when:

- A consumer has explicitly asked for more time (rare; capture the ask in the tracker issue)
- The replacement isn't shipped yet (the deprecation is aspirational; pick a target after replacement lands)
- The deprecation is part of a coordinated multi-component sweep (use one shared target across the sweep)

### What this rule does NOT cover

- Cross-repo deprecation policy for `content-system/blueprints/**` or BCS resolvers — separate concern.
- Retroactive audit of currently-`@deprecated` components in `components/ui/**` — file individual retirement-tracker issues; this rule applies forward-only to new deprecations.
- Enforcement (`lint-jsdoc.js` extension) — deferred; today the rule is enforced by review.

## Migration checklist — updating an existing component

- [ ] Move styles to `.css` — remove all `CSSProperties` objects and `as unknown as number` casts
- [ ] Use `bdsClass` for class composition — pass through `className` and `style`
- [ ] Verify every token reference is semantic — run `npm run lint-tokens`
- [ ] Verify every `__slot` matches the kebab-case grammar — run `npm run slot-pattern-check`
- [ ] Add danger variants if the component triggers destructive actions
- [ ] Split into sub-components if it renders different HTML elements
- [ ] Migrate stories to the [storybook-story-shape](./storybook-story-shape.md) two-shape model
- [ ] Update `.mdx` per [storybook-mdx-recipe](./storybook-mdx-recipe.md)

## When this standard updates

1. Edit this file (the source of truth)
2. Bump `last-verified` in frontmatter
3. Stage + commit — the pre-commit hook auto-ingests changed standards into brik-rag and updates `scripts/.standards-hashes` (brik-bds#744). CI verifies the hash matches on every PR.
4. Note the change in the PR description

The skill auto-retrieves on `components/ui/**/*.{tsx,css}` edits — no other propagation needed.
