# Changelog

Consumer-facing changes to `@brikdesigns/bds`, newest first.

This file is **not** the release record — the GitHub Release for each tag is,
and it is auto-generated from the PRs since the previous tag
([`docs/RELEASE.md`](docs/RELEASE.md) § Flow step 4). What lives here is the one
thing a generated note cannot carry: a **Breaking (consumer CSS)** mapping.

A consumer targets BDS class hooks from its own override CSS. When BDS renames
or removes one, the consumer's selector silently stops matching — no build
error, no type error, no lint ([#1186](https://github.com/brikdesigns/brik-bds/issues/1186)).
So a rename or removal of a public class hook gets an old → new table here, and
a consumer greps this file before bumping.

`prepublishOnly` enforces this section: a removed hook with no table row fails
the publish, and consumers can run `class-hooks-gate consumer <dir>` in CI
([`docs/RELEASE.md`](docs/RELEASE.md) § Class-hook gate).

## Unreleased

**Breaking (consumer CSS):** `PricingCard` and `CardControl` are deleted; `Card layout="pricing"` and `Card layout="control"` replace them ([#3734](https://github.com/brikdesigns/brik-bds/issues/3734), [#2571](https://github.com/brikdesigns/brik-bds/issues/2571)). No alias ships. Rename the selector. The recommended pricing tier is `variant="raised"`, not a `highlighted` modifier.

| Old class hook | New class hook |
|---|---|
| `.bds-pricing-card` | `.bds-card.bds-card--layout-pricing` |
| `.bds-pricing-card--highlighted` | `.bds-card--variant-raised` |
| `.bds-pricing-card__action` | `.bds-card__pricing-action` |
| `.bds-pricing-card__badge` | `.bds-card__pricing-badge` |
| `.bds-pricing-card__checkmark` | `.bds-card__pricing-check` |
| `.bds-pricing-card__description` | none; the description is a `children` node the consumer styles |
| `.bds-pricing-card__divider` | `.bds-card__pricing-divider` |
| `.bds-pricing-card__feature` | `.bds-card__pricing-feature` |
| `.bds-pricing-card__features` | `.bds-card__pricing-features` |
| `.bds-pricing-card__header` | `.bds-card__pricing-header` |
| `.bds-pricing-card__image` | `.bds-card__pricing-media` |
| `.bds-pricing-card__period` | `.bds-card__pricing-period` |
| `.bds-pricing-card__price` | `.bds-card__pricing-price` |
| `.bds-pricing-card__price-block` | `.bds-card__pricing-price-block` |
| `.bds-pricing-card__title` | `.bds-card__pricing-title` |
| `.bds-card-control` | `.bds-card.bds-card--layout-control` |
| `.bds-card-control--align-center` · `.bds-card-control--align-top` | the `actionAlign` prop on `Card layout="control"` |
| `.bds-card-control__action` | `.bds-card__control-action` |
| `.bds-card-control__content` | `.bds-card__control-content` |
| `.bds-card-control__description` | `.bds-card__control-description` |
| `.bds-card-control__text` | `.bds-card__control-text` |
| `.bds-card-control__title` | `.bds-card__control-title` |

**Breaking (consumer CSS + TS):** `ContactIcon` drops the `type` prop ([#3675](https://github.com/brikdesigns/brik-bds/issues/3675), the removal step #2481 scheduled). Glyph is the only rendering and lives on the base class; the `badge` rendering is gone. There were zero `type="badge"` consumers at retirement (inventory on #2481).

| Old class hook | New class hook |
|---|---|
| `.bds-contact-icon--type-glyph` | `.bds-contact-icon` |
| `.bds-contact-icon--type-badge` | `.bds-contact-icon` (badge removed; renders as glyph) |

**Added:** five icon-only `Button` purposes for toggles: `expand` (`ph:caret-right`), `collapse` (`ph:caret-down`), `sidebar` (`ph:sidebar-simple`), `dark-mode` (`ph:moon`), `light-mode` (`ph:sun`) (part of brikdesigns/brik-client-portal#8615). They let a consumer drop the deprecated `IconButton` for disclosure, side-panel and theme toggles. Additive, no type break.

**Added:** `TableActionsCell` and `FilterBar` fold extra buttons into a "⋯" overflow ([#3617](https://github.com/brikdesigns/brik-bds/issues/3617), part of #3599). A table row shows 3 actions inline; a 4th or later, and any destructive (`negative*`) action, go in the "⋯" Menu. A `FilterBar` shows 4 filters inline and folds the rest into a "More filters" popover. Runtime behaviour only, no type change; `BUTTON_GROUP_LEVELS` gains a `table-row` row.

**Breaking (consumer API + TS):** `DataSection` `subtitle` is `string`, not `ReactNode` ([#3628](https://github.com/brikdesigns/brik-bds/issues/3628), part of #3599). A one-line description is plain text and never a status, so a Badge, Tag or styled span in `subtitle` now fails typecheck. `PageHeader` and `BoardHeader` already took `string`. Move a status into a `Field` in the body.

**Added:** `Button` logs a development warning, once per label, when a string label is over 2 words ([#3603](https://github.com/brikdesigns/brik-bds/issues/3603), part of #3599). Production renders unchanged. The rule (at most 2 words, verb first) is the Labels row in `button-group.mdx` § Button rules by container.

**Breaking (consumer API + TS):** container action slots are typed and capped ([#3601](https://github.com/brikdesigns/brik-bds/issues/3601), part of #3599). Page and section containers take slot objects instead of any `ReactNode`, so a header over its max fails typecheck. The slots are `PageActions` (`primary`, `secondary` one or two, `destructive`; max 3 plus an uncounted destructive, size `md`) and `SectionActions` (two `secondary`, or `primary` + `secondary`; size `sm`; `destructive` goes in the "⋯" overflow Menu). `ButtonGroup` gains `level="page" | "section"` and `BUTTON_GROUP_LEVELS`; in development it logs a `console.error` for an over-max count or a `ghost` child. Card, Banner, EmptyState, Sheet, Modal, TableActionsCell and FilterBar follow in sibling issues before the release is tagged.

| Component | Prop | Old type | New type |
|---|---|---|---|
| `PageHeader` | `actions` | `ReactNode` | `PageActions` |
| `DataSection` | `actions` | `ReactNode` | `SectionActions` |
| `SectionHeader` | `actions` | `ReactNode` | `SectionActions` |
| `ContentBlock` | `actions` | `ReactNode` | `SectionActions` |

`PageHeaderActions` stays exported as a thin wrapper over level `page`. `Accordion`, `Collapsible` and `CollapsibleCard` are unchanged: their actions render inside the toggle (a `<button>` or `role="button"`), and a button there would be nested interactive content.

**Breaking (consumer API + TS):** `Card`, `Banner` and `EmptyState` actions are typed slots too ([#3618](https://github.com/brikdesigns/brik-bds/issues/3618), part of #3599). A third action fails typecheck. `Card` and `Banner` take the same prop name with a slot object; `EmptyState` replaces `buttonProps` with `actions`. Card takes `SectionActions` (the section rule: two `secondary`, or `primary` + `secondary`; size `sm`; `destructive` in the "⋯" menu, uncounted). Banner and EmptyState take `PromptActions` (`primary` + `secondary`, size `sm`, no destructive). `BUTTON_GROUP_LEVELS` gains `card` and `prompt`. On `Card layout="control"` the status-owned Retry still renders before the slots.

| Component | Prop | Old type | New type |
|---|---|---|---|
| `Card` | `action` | `ReactNode` | `SectionActions` |
| `Banner` | `action` | `ReactNode` | `PromptActions` |
| `EmptyState` | `buttonProps` → `actions` | `{ children; onClick?; iconPurpose? }` | `PromptActions` |

`EmptyState` no longer hides its action when `children` is set: `actions` and `children` both render. Its button is `sm`, not `md`. `DataView`'s `emptyState.buttonProps` is unchanged and maps to `actions.primary`.

```tsx
// Before
<Card layout="stack" title="Brand" action={<Button variant="secondary">Open</Button>} />
<EmptyState title="No projects" buttonProps={{ children: 'Create project' }} />

// After
<Card layout="stack" title="Brand" action={{ primary: <Button variant="secondary">Open</Button> }} />
<EmptyState title="No projects" actions={{ primary: <Button>Create project</Button> }} />
```

Ghost becomes secondary: `PageHeader`'s edit-mode Cancel and `ButtonGroup`'s own "View More" overflow trigger were `ghost`; both are now `secondary`. Section actions now default to size `sm` (explicit `size` still wins), so a `ContentBlock` / `SectionHeader` call-to-action that relied on the `md` default renders smaller; pass `size="md"` on the button to keep it.

```tsx
// Before
<PageHeader actions={<><Button variant="primary">Save</Button><Button variant="ghost">Cancel</Button></>} />
<DataSection actions={<ButtonGroup><Button>View</Button><Button>Edit</Button></ButtonGroup>} />

// After
<PageHeader actions={{ primary: <Button variant="primary">Save</Button>, secondary: <Button variant="secondary">Cancel</Button> }} />
<DataSection actions={{ secondary: [<Button key="v">View</Button>, <Button key="e">Edit</Button>] }} />
```

**Breaking (consumer API + TS):** the `Sheet` and `Modal` `footer` is a typed slot ([#3619](https://github.com/brikdesigns/brik-bds/issues/3619), part of #3599). It takes `FooterActions` (`secondary` Cancel + `primary`, size `md`, `destructive` far left and uncounted), so a third non-destructive action fails typecheck. `BUTTON_GROUP_LEVELS` gains `footer`. `Sheet`'s edit-mode Cancel and read-mode Close, both `ghost`, are now `secondary`. `SheetConfig.footer` (via `configureSheet`) takes `FooterActions` too. `Modal` gains `footerContent` for non-action footer content (`SearchOverlay`'s key hints); it never holds buttons.

| Component | Prop | Old type | New type |
|---|---|---|---|
| `Sheet` | `footer` | `ReactNode` | `FooterActions` |
| `Modal` | `footer` | `ReactNode` | `FooterActions` |
| `configureSheet` / `SheetConfig` | `footer` | `ReactNode` | `FooterActions` |

```tsx
// Before
<Modal footer={<><Button variant="ghost">Cancel</Button><Button>Save</Button></>} />

// After
<Modal footer={{ secondary: <Button variant="secondary">Cancel</Button>, primary: <Button>Save</Button> }} />
```

**Breaking (consumer API + TS):** an icon-only `Button` takes an icon purpose, not an arbitrary icon ([#3623](https://github.com/brikdesigns/brik-bds/issues/3623), part of #3599). It names one from `BUTTON_ICON_ONLY_PURPOSES` with `iconPurpose` (no children, `label` required). The purposes are `view`, `edit`, `delete`, `add`, `remove`, `close`, `more`, `menu`, `previous`, `next`, `move-up`, `move-down`, `minimize`, `restore`, `open-external`, `sync`, `connect`, `disconnect`, `download`, `upload`, `copy`, `start`, `complete`, `help` and `notifications`. They are not gated by the theme's `buttonIconPurposes` list. `icon` is retired the way #3602 retired `iconBefore` / `iconAfter`: the type rejects it at once, and it still renders for one minor with a console warning. `IconButton` (deprecated) keeps its `icon` prop. A `ButtonGroup` overflow menu item now shows its button's purpose glyph. `ButtonIconOnlyPurpose` and `BUTTON_ICON_ONLY_PURPOSES` are exported.

| Component | Prop | Old type | New type |
|---|---|---|---|
| `Button` (icon-only) | `icon` → `iconPurpose` | `ReactNode` | `ButtonIconOnlyPurpose` |

```tsx
// Before
<Button icon={<Icon icon="ph:x" />} label="Close" />

// After
<Button iconPurpose="close" label="Close" />
```

**Breaking (consumer CSS):** Breadcrumb's switch caret is the trigger's `menu` purpose glyph, so its own class is gone ([#3623](https://github.com/brikdesigns/brik-bds/issues/3623)).

| Removed | Use instead |
|---|---|
| `bds-breadcrumb__switch-caret` | `bds-breadcrumb__switch-trigger .bds-icon-button__icon` |

**Changed (consumer CSS + TS):** the four typography weight role tokens are back, and label text is now semibold ([#3584](https://github.com/brikdesigns/brik-bds/issues/3584), ADR-029 § Amendment 2026-12-18). `--bds-font-weight-{display,heading,label,body}` and `weight.{display,heading,label,body}` resolve again. Every BDS component reads them, so labels on Button, Badge, Tag, fields and the rest render at 600 instead of 500. Nothing breaks: the scale steps still resolve. A consumer that copied `--bds-font-weight-medium` onto label text from the #3429 table can switch back to `--bds-font-weight-label` so it follows the theme. Line-height role aliases stay retired.

**Fixed (consumer CSS):** the Hero's breadcrumb slot no longer scrolls the page sideways at 375px ([#3380](https://github.com/brikdesigns/brik-bds/issues/3380), WCAG 1.4.10). Since 0.251 the Breadcrumb never wraps ([#3344](https://github.com/brikdesigns/brik-bds/issues/3344)); inside the Hero's `align-items: flex-start` column the `.bds-hero__breadcrumb` wrapper shrink-wrapped to the full one-line trail and overran the gutter. The wrapper now carries `max-width: 100%`, and `.bds-hero__content` `min-width: 0` so its grid track can shrink, so a long trail folds into its `More breadcrumbs` menu or ellipsises. A consumer override that sets `max-width` on `.bds-hero__breadcrumb` needs no change.

**Breaking (consumer CSS + TS):** the 8 typography role aliases are deleted — weight and line-height are root scales with no role alias ([#3429](https://github.com/brikdesigns/brik-bds/issues/3429), ADR-029 § Amendment). The Figma variables are gone, so the names no longer resolve; `weight.heading` / `weight.label` / `weight.body` and `lineHeight.<role>` leave `tokens/index.ts`. A role composes a step:

| Old | New |
|---|---|
| `--bds-font-weight-display` / `--bds-font-weight-heading` | `--bds-font-weight-semibold` |
| `--bds-font-weight-label` | `--bds-font-weight-medium` |
| `--bds-font-weight-body` | `--bds-font-weight-regular` |
| `--bds-font-line-height-display` | `--bds-font-line-height-tight` |
| `--bds-font-line-height-heading` / `--bds-font-line-height-label` | `--bds-font-line-height-snug` |
| `--bds-font-line-height-body` | `--bds-font-line-height-normal` |

**Breaking (consumer API + CSS):** deprecated aliases with no consumer use are removed ([#3320](https://github.com/brikdesigns/brik-bds/issues/3320)). A consumer search of `NPM_CONSUMERS` found none passing them; `SocialIcon` `tone`, `Field` `tier`, `Stack` `direction` and `ServiceLine` `service` stay because a consumer still does.

| Removed | Use instead |
|---|---|
| `Form` / `Field` `layout` prop | `orientation` |
| `ContactIcon` / `TextLink` `tone` prop | `emphasis` |
| `Tag` `onRemove` prop, `bds-tag__remove` class | `Chip` with `onRemove` (`bds-chip__remove`) |

`AddableTagList` and `MultiSelect` now render their selected items as `Chip` instead of `Tag`, so each removable pill uses the Chip look (`secondary` variant) rather than Tag's solid neutral fill.

**Breaking (consumer CSS):** the last bare modifiers move onto existing axes ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)); the rule-4 baseline is now empty.

| Old | New |
|---|---|
| `bds-tooltip__bubble--portal` | `bds-tooltip__bubble--layout-portal` |
| `bds-addable-entry-list__read-primary--url` | `bds-addable-entry-list__read-primary--variant-url` |
| `bds-filter-button__option--all` | `bds-filter-button__option--variant-all` |
| `bds-sheet-stack__frame--back` | `bds-sheet-stack__frame--variant-back` |
| `bds-page__content--scroll` | `bds-page__content--overflow-scroll` |

**Breaking (consumer CSS):** Collapsible's toggle-icon modifiers sit on the existing `variant` axis ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)).

| Old | New |
|---|---|
| `bds-collapsible__icon--plus` / `--minus` | `bds-collapsible__icon--variant-plus` / `--variant-minus` |

**Breaking (consumer CSS):** Meter's label and TextInput's icon modifiers carry the new `relation` axis ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927), ADR-033 § Amendments). The `labelPosition`, `iconBefore` and `iconAfter` props are unchanged.

| Old | New |
|---|---|
| `bds-meter__label--above` / `--below` | `bds-meter__label--relation-above` / `--relation-below` |
| `bds-text-input__icon--before` / `--after` | `bds-text-input__icon--relation-before` / `--relation-after` |

**Breaking (consumer CSS):** Card's leading-media modifier is a presence boolean and takes the `has-` prefix ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927), ADR-033 § 4). The `media` prop is unchanged.

| Old | New |
|---|---|
| `bds-card--media` | `bds-card--has-media` |

**Breaking (consumer CSS):** Sheet's floating modifier sits on the `variant` axis ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927), ADR-033 § 4). The `variant` prop is unchanged.

| Old | New |
|---|---|
| `bds-sheet--floating` | `bds-sheet--variant-floating` |

**Breaking (consumer CSS):** TabBar's scroll modifier carries the new `overflow` axis ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927), ADR-033 § Amendments). The `overflow` prop is unchanged.

| Old | New |
|---|---|
| `bds-tab-bar--scroll` | `bds-tab-bar--overflow-scroll` |

**Breaking (consumer CSS):** SocialIcon and ContactIcon's rendering modifiers carry the new `type` axis ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927), ADR-033 § Amendments). The `type` prop is unchanged.

| Old | New |
|---|---|
| `bds-social-icon--badge` / `--glyph` | `bds-social-icon--type-badge` / `--type-glyph` |
| `bds-contact-icon--badge` / `--glyph` | `bds-contact-icon--type-badge` / `--type-glyph` |

**Breaking (consumer CSS):** Badge's animation classes carry the new `motion` axis ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927), ADR-033 § Amendments). CSS-only hooks; no prop emits them, so a consumer that adds one by hand must rename it.

| Old | New |
|---|---|
| `bds-badge--animate-in` | `bds-badge--motion-enter` |
| `bds-badge--shake` | `bds-badge--motion-shake` |
| `bds-badge--pulse` | `bds-badge--motion-pulse` |

Dot's `bds-dot--pulse` is unchanged: it is a boolean state.

**Removed (types, exports):** the deprecated aliases no other issue owned ([#3320](https://github.com/brikdesigns/brik-bds/issues/3320)). Each had no use in `NPM_CONSUMERS`.

| Removed | Use |
|---|---|
| `ContactIconTone`, `SocialIconTone`, `TextLinkTone` | `ContactIconEmphasis`, `SocialIconEmphasis`, `TextLinkEmphasis` |
| `FieldLayout`, `FormLayout`, `StackDirection` | `FieldOrientation`, `FormOrientation`, `StackOrientation` |
| `SheetSectionHeadingLevel` | `SheetSectionTitleAs` |
| `ServiceBadgeSize` | `ServiceTagSize` |
| `BackgroundPattern`, `BackgroundPatternProps`, `BackgroundPatternVariant` | `Texture`, `TextureProps`, `TextureVariant` |
| ContactIcon / SocialIcon `tone="grayscale"` | `emphasis="neutral"` |

Kept because a consumer or an internal caller still uses it: `BreadcrumbSwitcher` / `BreadcrumbSwitcherOption` (portal, brikdesigns), `ServiceLine` `service` (brikdesigns `src/lib/tokens.ts:291`), `Tag` `onRemove` (AddableTagList and MultiSelect still render it).

**Breaking (consumer CSS):** Button's style is now one flat `variant` list, and every style class carries the `variant` axis ([#3275](https://github.com/brikdesigns/brik-bds/issues/3275), ADR-033 § Amendments). The separate `tone` and `emphasis` classes are gone: a Button now emits exactly one `bds-button--variant-*` class. No aliases ship. The same classes apply to `IconButton` and `LinkButton`.

| Old (0.247.0) | New | Prop |
|---|---|---|
| `bds-button--primary` | `bds-button--variant-primary` | `variant="primary"` |
| `bds-button--secondary` | `bds-button--variant-secondary` | `variant="secondary"` |
| `bds-button--outline` | `bds-button--variant-outline` | `variant="outline"` |
| `bds-button--ghost` | `bds-button--variant-ghost` | `variant="ghost"` |
| `bds-button--inverse` | `bds-button--variant-inverse` | `variant="inverse"` |
| `bds-button--emphasis-on-color` | `bds-button--variant-on-color` | `variant="on-color"` |
| `bds-button--primary.bds-button--tone-negative` | `bds-button--variant-negative` | `variant="negative"` |
| `bds-button--outline.bds-button--tone-negative` | `bds-button--variant-negative-outline` | `variant="negative-outline"` |
| `bds-button--ghost.bds-button--tone-negative` | `bds-button--variant-negative-ghost` | `variant="negative-ghost"` |
| `bds-button--primary.bds-button--tone-positive` | `bds-button--variant-positive` | `variant="positive"` |

**Removed (props, types):** `tone` and `emphasis` on Button, IconButton and LinkButton, the `ButtonTone` and `ButtonEmphasis` types, Hero's `ctaEmphasis` and Button `size="tiny"` ([#3320](https://github.com/brikdesigns/brik-bds/issues/3320)). Use `variant` and `size="xs"`.

**Breaking (consumer CSS):** Footer's variant modifiers now carry the `variant` axis they derive from, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). No aliases ship.

| Old | New | Prop |
|---|---|---|
| `bds-footer--{default,brand,inverse}` | `bds-footer--variant-{default,brand,inverse}` | `variant` |

**Breaking (consumer CSS):** The `on-color` modifiers now carry the `emphasis` axis they derive from, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). `on-color` was already admitted to `emphasis` by #1983. No aliases ship. Button's `--inverse` is a separate Rule 4 row and is untouched.

| Old | New | Prop |
|---|---|---|
| `bds-button--on-color` | `bds-button--emphasis-on-color` | `emphasis="on-color"` |
| `bds-{tab-bar,content-block,eyebrow,stat}--on-color` | `bds-{tab-bar,content-block,eyebrow,stat}--emphasis-on-color` | `onColor` |

**Fix (consumer CSS):** Modal's `full` size rule is renamed `bds-modal--full` → `bds-modal--size-full`, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). `Modal.tsx` already emitted `bds-modal--size-full`, so the old selector never matched and `size="full"` got no `max-width: 95vw`; it does now. No alias ships.

**Breaking (consumer CSS):** Sheet and Pagination side modifiers now carry an axis, per ADR-033 § 6 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). A new `side` axis (`right · left · bottom`) is admitted for Sheet. Pagination uses the existing `align` prefix. No aliases ship.

| Old | New | Prop |
|---|---|---|
| `bds-sheet--{right,left,bottom}` | `bds-sheet--side-{right,left,bottom}` | `side` |
| `bds-pagination--{left,center,right}` | `bds-pagination--align-{left,center,right}` | `position` |

**Breaking (consumer CSS):** Tooltip and Menu side modifiers now carry the `placement` axis they derive from, per ADR-033 § 6 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). A new `placement` axis (`top · bottom · left · right`) is admitted. No aliases ship. Tooltip's `__bubble--*` placement rules were never emitted by the component; they are renamed with the arrow's, not removed.

| Old | New | Prop |
|---|---|---|
| `bds-tooltip__{arrow,bubble}--{top,bottom,left,right}` | `bds-tooltip__{arrow,bubble}--placement-{top,bottom,left,right}` | `placement` |
| `bds-menu--top` | `bds-menu--placement-top` | `placement` |

**Breaking (consumer CSS):** Badge, Tag and Avatar fill modifiers now carry the `appearance` axis they derive from, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). No alias ships. Rename the selector. Button's `--outline` is a different axis and is untouched.

| Old | New | Prop |
|---|---|---|
| `bds-{badge,tag}--{solid,subtle,outline}` | `bds-{badge,tag}--appearance-{solid,subtle,outline}` | `appearance` |
| `bds-avatar--subtle` | `bds-avatar--appearance-subtle` | `appearance` |

**Breaking (consumer CSS):** ProgressStepper's step-state modifiers now carry the `status` axis they derive from, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). No alias ships. Rename the selector.

| Old | New | Prop |
|---|---|---|
| `bds-progress-stepper__{circle,label}--{active,complete,upcoming}` | `bds-progress-stepper__{circle,label}--status-{active,complete,upcoming}` | `currentStep` |
| `bds-progress-stepper__connector--{complete,incomplete}` | `bds-progress-stepper__connector--status-{complete,incomplete}` | `currentStep` |
| `bds-progress-stepper__dot--{active,complete,inactive}` | `bds-progress-stepper__dot--status-{active,complete,inactive}` | `currentStep` |

**Breaking (consumer CSS):** TaskConsole's item and icon state modifiers now carry the `status` axis they derive from, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). No alias ships. Rename the selector.

| Old | New | Prop |
|---|---|---|
| `bds-task-console__{item,icon}--{completed,failed,in-progress,pending}` | `bds-task-console__{item,icon}--status-{completed,failed,in-progress,pending}` | `items[].status` |

**Breaking (consumer CSS):** Card's control-status modifiers now carry the `status` axis they derive from, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). No alias ships. Rename the selector.

| Old | New | Prop |
|---|---|---|
| `bds-card__control-status--{not-configured,connected,synced,negative,disabled}` | `bds-card__control-status--status-{not-configured,connected,synced,negative,disabled}` | `connectionStatus` |

**Breaking (consumer CSS):** Avatar's presence dot modifiers now carry the `status` axis they derive from, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). No alias ships. Rename the selector.

| Old | New | Prop |
|---|---|---|
| `bds-avatar__status--{online,offline,busy,away}` | `bds-avatar__status--status-{online,offline,busy,away}` | `status` |

**Breaking (consumer CSS):** eight bare BEM modifiers that twinned an axis-prefixed value now carry their axis prefix, per ADR-033 § 4 ([#1926](https://github.com/brikdesigns/brik-bds/issues/1926)). No alias ships: the old class is no longer emitted, so an override that targets it stops matching with no build error. Rename the selector. The class is now `bds-{block}--{axis}-{value}`, derived from the prop.

| Old (every block) | New | Prop |
|---|---|---|
| `--xs` `--sm` `--md` `--lg` `--xl` | `--size-xs` `--size-sm` `--size-md` `--size-lg` `--size-xl` | `size` |
| `--compact` on Badge, Tag, Sheet, BoardCard | `--density-compact` | `density="compact"` |
| `--center` `--start` on SectionHeader | `--align-center` `--align-start` | `align` |
| `--left` `--center` `--right` on TableActionsCell | `--align-left` `--align-center` `--align-right` | `align` |

Blocks carrying a size modifier: AddressInput, Avatar, Badge, Button (`bds-button`, `bds-icon-button`), Card (`__media`), Chip, Counter, DatePicker, Dot, FilterButton (`__trigger`), FilterToggle, InteractiveListItem, Logo, Meter (`__track`, `__fill`), Modal, PageHeader, ProgressCircle (`__center`), ProgressStepper (and its parts), SegmentedControl, Select (`bds-select`, `bds-select-label`), ServiceTag (and `__dot`), Spinner, Stepper, Tag, TextArea, TextInput, TimePicker, ToggleSwitch (`__label`), TableImageCell. Astro blueprint markup (`Cta`, `Hero`, `CalloutPanel`) now emits `bds-button--size-md` / `--size-lg`.

Not renamed, still bare (their prop axis has no legal prefix, so they ride with #1927): `bds-pagination--center` (`position`) and `bds-field--compact` (`tier`).

**Breaking (consumer CSS):** Avatar's initials fill now carries the `color` axis it derives from, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). No alias ships. Rename the selector.

| Old | New | Prop |
|---|---|---|
| `bds-avatar--accent-{blue,green,orange,purple,red,yellow}` | `bds-avatar--color-{blue,green,orange,purple,red,yellow}` | `color` |

**Breaking (consumer CSS):** Grid and FieldGrid's column-count modifiers now carry the `columns` axis they derive from, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). No alias ships. Rename the selector.

| Old | New | Prop |
|---|---|---|
| `bds-grid--cols-{1..6}` | `bds-grid--columns-{1..6}` | `columns` |
| `bds-grid--auto-fit` · `bds-grid--auto-fill` | `bds-grid--columns-auto-fit` · `bds-grid--columns-auto-fill` | `columns` |
| `bds-field-grid--cols-{2,3,4}` | `bds-field-grid--columns-{2,3,4}` | `columns` |

**Breaking (consumer CSS):** ServiceTag's bare `icon` and `dot` variant modifiers now carry the `variant` axis they derive from, and the icon variant's size class joins the `size` axis, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). No alias ships. A consumer selecting the old classes must switch, or the selector silently stops matching. The icon badge now also carries `--size-{sm,md,lg}`; its box rules are compounded with `--variant-icon` so the text pill's `--size-*` rules do not leak onto it (zero visual change).

| Old | New | Prop |
|---|---|---|
| `bds-service-tag--icon` | `bds-service-tag--variant-icon` | `variant="icon"` |
| `bds-service-tag--dot` | `bds-service-tag--variant-dot` | `variant="dot"` |
| `bds-service-tag--icon-{sm,md,lg}` | `bds-service-tag--size-{sm,md,lg}` (alongside `--variant-icon`) | `size` |

**Breaking (consumer CSS):** CardControl's action-alignment modifiers now carry the `align` axis they derive from, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). No alias ships. Rename the selector.

| Old | New | Prop |
|---|---|---|
| `bds-card-control--action-center` · `bds-card-control--action-top` | `bds-card-control--align-center` · `bds-card-control--align-top` | `actionAlign` |

**Breaking (consumer CSS):** TaskConsole's corner modifiers now carry a `corner` axis, per ADR-033 § 4, and the amendment admits `corner` ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). No alias ships. Rename the selector.

| Old | New | Prop |
|---|---|---|
| `bds-task-console--bottom-right` · `bds-task-console--bottom-left` | `bds-task-console--corner-bottom-right` · `bds-task-console--corner-bottom-left` | `position` |

**Breaking (consumer CSS):** TabBar's `text-underline` variant modifier now carries the `variant` axis it derives from, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). No alias ships. Rename the selector. The `variant` prop value is unchanged.

| Old | New | Prop |
|---|---|---|
| `bds-tab-bar--text-underline` | `bds-tab-bar--variant-text-underline` | `variant="text-underline"` |

**Breaking (consumer CSS):** CompletionToggle's brand hover modifier and ToggleSwitch's `accent-knob` modifier now carry the axis they derive from, per ADR-033 § 4 ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). CompletionToggle's brand is a hue source, so it takes `emphasis`; ToggleSwitch's is a form, so it takes `variant`. No alias ships. Rename the selector. Both prop values are unchanged.

| Old | New | Prop |
|---|---|---|
| `bds-completion-toggle--accent-brand` | `bds-completion-toggle--emphasis-brand` | `accent="brand"` |
| `bds-toggle-switch--accent-knob` | `bds-toggle-switch--variant-accent-knob` | `variant="accent-knob"` |

**Breaking (consumer CSS + props):** Card's service-line surface takes the canonical `serviceLine` word, and its modifier carries a new `service-line` axis, per ADR-033 § 4 and the amendment that admits it ([#1927](https://github.com/brikdesigns/brik-bds/issues/1927)). The props and the exported type are renamed too: `tint` → `serviceLine`, `tintInverse` → `serviceLineInverse`, `CardTint` → `CardServiceLine`. No alias ships. Rename the prop and the selector.

| Old | New | Prop |
|---|---|---|
| `bds-card--tint-{brand,marketing,information,product,back-office}` | `bds-card--service-line-{brand,marketing,information,product,back-office}` | `tint` → `serviceLine` |

Six Tier 4 hooks are renamed to the ADR-014 shape `--bds-{component}[-{part}]-{property}` ([#2651](https://github.com/brikdesigns/brik-bds/issues/2651)). Each old name still works: the component reads it first and falls back to the new one. The old names are **deprecated** and drop in the next major. Every hook is now listed in `manifest/tier4-hooks.json`, with whether a consumer may set it (`knob`) or the component sets it at render (`runtime`).

**Deprecated (consumer CSS):** rename these in your override CSS before the next major.

| Old | New |
|---|---|
| `--bds-bg-field-src` | `--bds-ambient-field-src` |
| `--bds-bg-field-tint` | `--bds-ambient-field-tint` |
| `--bds-bg-field-opacity` | `--bds-ambient-field-opacity` |
| `--bds-bg-field-particle` | `--bds-ambient-field-particle-color` |
| `--bds-social-icon-brand` | `--bds-social-icon-platform-color` |
| `--bds-board-card-accent` | `--bds-board-card-accent-color` |

**Removed (consumer CSS):** 11 Tier 4 text-color hooks that nothing in BDS set and no consumer sets are gone ([#3027](https://github.com/brikdesigns/brik-bds/issues/3027)). Each section now reads its Semantic text token directly, with the same value as before. A swept consumer set none of them (brik-client-portal `origin/staging`, brikdesigns, brik-templates, brik-website-themes, every `web/*` site). To recolor one of these, set the text role on the section, not a hook.

| Removed | Now reads |
|---|---|
| `--bds-cta-heading-color`, `--bds-cta-method-color` | `--bds-text-inverse` (`--split`: `--bds-text-primary`) |
| `--bds-cta-body-color` | `--bds-text-inverse` (`--split`: `--bds-text-secondary`) |
| `--bds-narrative-heading-color` | `--bds-text-primary` |
| `--bds-narrative-body-color` | `--bds-text-secondary` |
| `--bds-narrative-eyebrow-color` | `--bds-text-brand-primary` |
| `--bds-stats-bar-value-color`, `--bds-stats-bar-label-color` | `--bds-text-inverse` |
| `--bds-testimonials-featured-quote-color` | `--bds-text-primary` |
| `--bds-testimonials-featured-cite-color` | `--bds-text-secondary` |
| `--bds-testimonials-featured-mark-color` | `--bds-text-brand-primary` |

## Migration: prefix bridge removed (#2711)

Ships in the release after 0.226.1 (minor). The ADR-043 prefix bridge is gone: the 719 pre-prefix token names (`--text-primary`, `--color-poppy-light`, `--color-system-youtube`, the renamed component knobs, ...) no longer resolve. A read of an old name is an unset custom property, and an override of one is a no-op. Read and set the `--bds-` name.

**Breaking (consumer tokens):**

| Old | New |
|---|---|
| `@brikdesigns/bds/prefix-bridge.css` | removed; no CSS replacement |
| old-name set and old → new lookup via that CSS | `@brikdesigns/bds/retired-token-names.json` (`{ "--old": "--bds-new" }`) |
| `BEGIN BDS PREFIX BRIDGE` section at the end of `dist/tokens.css` | removed |
| `bds-check-binding --bridge <f>` | `--retired <f>` (default `dist/retired-token-names.json`) |

To rewrite old reads in a consumer, run `scripts/codemod-bds-prefix.mjs` from a brik-bds checkout (it is not shipped in the package). `bds-check-binding` stays: an old-name override now fails because it can no longer take effect.

Consumer checklist: brik-client-portal `scripts/canonical-check.mjs:82`, `src/lib/theming/__tests__/theme-bds-binding.test.ts:35` and `theme-emitter-bds-binding.test.ts:34` (read the old-name set from the JSON), then resync the DevBar widget mirror and regenerate the blueprint seed; tncld `scripts/check-bds-binding.mjs:40`; brikdesigns DevBar widget resync (`scripts/sync-devbar-widgets.sh`).

## v0.223.0 — 2026-11-04

`BlueprintSection` takes `title` / `subtitle`; `heading` / `subheading` still render but are deprecated and drop in the next major. A section carries one spelling or the other, never a mix, and every blueprint reads it through `resolveSectionTitles()` ([#2563](https://github.com/brikdesigns/brik-bds/issues/2563)). A minor, per `docs/RELEASE.md` on 0.x.

**Breaking (types):** `BlueprintSection` is now a union, so spreading a `Partial<BlueprintSection>` over defaults or writing `interface X extends BlueprintSection` fails to typecheck. Type the partial as `Partial<BlueprintSectionContent> & { title?: string | null; subtitle?: string | null }`, the way `BlueprintDispatcher.test.ts` does. The unused `html_snippet` / `css_snippet` fields are gone from the blueprint schema type ([#2871](https://github.com/brikdesigns/brik-bds/issues/2871)).

**Breaking (consumer CSS):** `.bds-hero__breadcrumb` is now `display: contents` and generates no box, so an override that sets its margin, padding, background or border no longer applies. Target its child instead ([#2288](https://github.com/brikdesigns/brik-bds/issues/2288)).

| Old | New |
|---|---|
| `.bds-hero__breadcrumb { margin… }` | `.bds-hero__breadcrumb > * { margin… }` |

## v0.222.0 — 2026-11-03

Indicators share one anatomy: Badge and Tag take `appearance` `solid | subtle | outline`, Avatar takes `solid | subtle`, and Tag takes a `color` (`neutral` or an accent hue). `subtle` is always a pale `--bds-background-*-light` fill with the dark-ink label `--bds-text-on-color-light`; `outline` is transparent with `--bds-text-primary` and a border. Badge, Tag and Avatar CSS read no `--bds-surface-*` and no `--bds-color-*` primitive ([#2943](https://github.com/brikdesigns/brik-bds/issues/2943)). A minor, per `docs/RELEASE.md` on 0.x.

**Breaking (`<Tag appearance>`):** the two old values swap meaning, and `muted` is removed. A consumer must migrate in one pass: a find/replace done in two steps turns every `muted` Tag into `outline`. Run `node node_modules/@brikdesigns/bds/scripts/codemod-tag-appearance.mjs --dry-run src`, then once without `--dry-run`. It rewrites only `<Tag>`, lists any dynamic `appearance={...}` as `needs review`, and is not idempotent: never re-run it on a migrated tree.

| Old | New |
|---|---|
| `<Tag appearance="subtle">` (transparent + border) | `<Tag appearance="outline">` |
| `<Tag appearance="muted">` (quiet neutral fill) | `<Tag appearance="subtle">` |
| `.bds-tag--subtle` (transparent + border) | `.bds-tag--outline` |
| `.bds-tag--muted` | `.bds-tag--subtle` |

**Also (consumer CSS):** every `.bds-tag` now carries a `.bds-tag--color-{hue}` class (default `.bds-tag--color-neutral`), and Tag fills are now keyed on `appearance` x `color` compound selectors, so an override of `.bds-tag--solid` alone may lose on specificity. The subtle Badge tones now read `--bds-background-{tone}-light` (pale fills) and brand subtle reads `--bds-background-brand-secondary`; the dark-mode override on brand subtle is gone. New: `.bds-badge--outline`, `.bds-avatar--subtle`.

## v0.221.1 — 2026-11-02

`--font-weight-thin` (value 300, which is CSS *Light*) is renamed `--font-weight-light` at the Figma source; the value is unchanged. **Breaking (consumer CSS):** `--bds-font-weight-thin`, `--bds-font-weight--thin`, `--font-weight-thin`, `--font-weight--thin` and `weight.thin` ship one minor as deprecated aliases of the `light` names, then drop. The JS `fontWeights` mirror now matches the CSS tokens exactly: `light` stays, the duplicate `thin` key is removed, and `semi-bold` / `extra-bold` become `semibold` / `extrabold` (no downstream repo reads those keys). No `100` / `200` rungs ship, and none are implied ([#2222](https://github.com/brikdesigns/brik-bds/issues/2222)).

| Old | New |
|---|---|
| `--font-weight-thin` | `--font-weight-light` |
| `--font-weight--thin` | `--font-weight--light` |
| `weight.thin` | `weight.light` |

## v0.220.1 — 2026-11-01

The selected `SegmentedControl` item now carries a `--bds-border-brand-primary` border, because its fill alone measured 1.12:1 against the track and WCAG 1.4.11 wants 3:1 for a selected-state indicator ([brikdesigns#1427](https://github.com/brikdesigns/brikdesigns/issues/1427)). No class hook renamed or removed. **Box change:** every `.bds-segmented-control-item` now has a `--bds-border-width-md` transparent border, and its padding is reduced by that width so the item's size is unchanged. If a consumer overrides `padding` or `border` on `.bds-segmented-control-item`, re-check it.

## v0.220.0 — 2026-11-01

`FieldGrid` `columns` is now a maximum that steps down with its container width (`4` → 3 → 2 below `720px` / `480px`, `3` → 2 below `480px`; `2` is unchanged), and `Field` takes `span="full"` (class `.bds-field--span-full`). No class hook renamed or removed. **Structure change:** `FieldGrid` renders a new child `.bds-field-grid__cells`. For `columns={2}` (the default) nothing else changes: `.bds-field-grid` is still the grid and the child is `display: contents`. For `columns={3}` / `{4}` the root becomes the size container (`container-type: inline-size`) and the grid is the child, so an override of `grid-template-columns` or `gap` on `.bds-field-grid` must target `.bds-field-grid__cells`. **Constraint (3 / 4):** inline-size containment removes the root's intrinsic width, so in a shrink-to-fit parent (centered layout, inline-block, a flex item without a basis) the grid collapses to the parent's other content; give that parent a definite width or the flex item a `flex` basis.

## v0.202.0 — 2026-10-20

Adds an opt-in `lazy` prop to `GhlForm` (React + Astro). Additive; no class-hook changes. With `lazy`, the iframe omits `src` and carries the URL on `data-src`; the page sets `frame.src = frame.dataset.src` when the form is first shown. Default output is unchanged.

## v0.201.0 — 2026-10-19

**Breaking (consumer CSS + exports).** Adds `GhlForm` (React + Astro).

| Old | New |
|---|---|
| `.bds-about`, `.bds-about--align-center`, `.bds-about__{callout,container,lead,narrative,subtitle,title}` | `.bds-narrative…` (same suffixes) |
| `.bds-stats-dark-bar`, `.bds-stats-dark-bar__{item,label,list,value}` | `.bds-stats-bar…` |
| `--bds-about-{bg,body-color,eyebrow-color,heading-color}` | `--bds-narrative-…` |
| `--bds-stats-dark-bar-{bg,divider,label-color,padding-y,value-color}` | `--bds-stats-bar-…` |

Exports: `About`→`Narrative`, `StatsDarkBar`→`StatsBar` (React + `blueprints-astro`).

Removed ([#2794](https://github.com/brikdesigns/brik-bds/pull/2794)): `HeroSplit6040`, `HeroInteriorMinimal` → `Hero`; `Services3ColCardGrid`, `ServicesDetailTwoColumn` → `CardGrid`; `CalloutSplit` → `CalloutPanel`; `Features3ColBrandedDark` → `Features`; `AboutStorySplit` → `Narrative`; `CtaDarkCentered`, `CtaSplitContact` → `Cta`.

## v0.193.1 — 2026-10-01

No class hook is renamed or removed, so there is **no breaking class-hook
table**. But this release is a **visual change for every consumer**: the
layout tier ([ADR-042](docs/adrs/ADR-042-layout-tier-device-clamp.md), [#2660](https://github.com/brikdesigns/brik-bds/issues/2660)).

| Token | 320px | 768px | 1440px+ | Was |
|---|---|---|---|---|
| `--page-inset` | 16px | 32px | 96px | 24px fixed |
| `--section-padding-block` (new) | 64px | 80px | 104px | `.bds-blueprint-section`: `clamp(var(--padding-xl), 7vw, var(--padding-huge))` |

- Both tokens scale fluidly between those widths. They are flat above 1440px.
- `[data-mode-spacing]` no longer changes `--page-inset`.
- `layout-fluid.css` loads after `gap-fills.css` in `dist/tokens.css`. A
  consumer that redefines `--page-inset` in `:root` *before* `tokens.css` is
  now overridden.
- Check visual regression on your bump PR before merging it.

## v0.184.0 — 2026-09-06

Additive only — **no breaking class-hook changes**. Three new presentational,
non-interactive hero media-card exports (`HeroMediaCard`, `HeroMediaCardImage`,
`HeroMediaCardPrice`) extracted from the `@deprecated` `HeroSplitImageCardOverlay`
adapter, so a consumer can render `.bds-hero__media-card` markup inside an
interactive `<Card href>` / `<a>` without hand-copying the class strings or
nesting an interactive BDS component. `Hero` now owns the `.bds-hero__breadcrumb`
wrapper on its `breadcrumb` slot — consumers no longer inject that magic class
string themselves ([#2284](https://github.com/brikdesigns/brik-bds/issues/2284)).
Every class name is pre-existing; the adapter's output is unchanged.

## v0.183.0 — 2026-09-04

Breaking, in the minor slot: pre-1.0, npm's `^0.182.0` resolves `>=0.182.0 <0.183.0`,
so no consumer auto-upgrades across it ([`docs/RELEASE.md`](docs/RELEASE.md) § Flow).

### Breaking (consumer CSS)

ADR-033 § 2 assigns `tone` to the valence axis and mints `emphasis` for the
hue-source axis, so the three components whose `tone` was the hue source rename
their prop, their exported union, and their BEM modifier
([#1925](https://github.com/brikdesigns/brik-bds/issues/1925)). Resolved colors
are unchanged — this is a vocabulary change, not a visual one.

| Old class hook | New class hook |
|---|---|
| `.bds-text-link--tone-neutral` | `.bds-text-link--emphasis-neutral` |
| `.bds-social-icon--grayscale` | `.bds-social-icon--emphasis-neutral` |
| `.bds-social-icon--brand` | `.bds-social-icon--emphasis-brand` |
| `.bds-social-icon--accent` | `.bds-social-icon--emphasis-accent` |
| `.bds-contact-icon--grayscale` | `.bds-contact-icon--emphasis-neutral` |
| `.bds-contact-icon--accent` | `.bds-contact-icon--emphasis-accent` |

`.bds-social-icon--badge` / `--glyph` and `.bds-contact-icon--badge` / `--glyph`
are the `type` axis and are **unchanged**.

### Deprecated — honoured for one minor, then removed

| Old | New |
|---|---|
| `<TextLink tone>` | `<TextLink emphasis>` |
| `<SocialIcon tone>` | `<SocialIcon emphasis>` |
| `<ContactIcon tone>` | `<ContactIcon emphasis>` |
| `SocialIcon` / `ContactIcon` value `"grayscale"` | `"neutral"` |
| type `TextLinkTone` | `TextLinkEmphasis` |
| type `SocialIconTone` | `SocialIconEmphasis` |
| type `ContactIconTone` | `ContactIconEmphasis` |

Passing the old prop or the old value still renders the new modifier and logs
one `console.warn` per component + prop + value. `emphasis` wins when both
props are passed.

### Added

- **`<SocialIcon emphasis="inverse">`** — near-black badge, the default treatment
  for a monochrome social row on a light surface
  ([#2274](https://github.com/brikdesigns/brik-bds/issues/2274)). `type="badge"`
  fills `--surface-inverse`; `type="glyph"` takes the `--color-grayscale-950`
  primitive that resolves to. Replaces reaching into `.bds-social-icon__bg`, a
  BDS-internal part. New class hooks — nothing renamed:
  `.bds-social-icon--emphasis-inverse` on both types.
- **`inverse` admitted to ADR-033 § 2's `emphasis` axis**, whose closed value
  list is now `neutral · brand · accent · inverse`
  ([#2279](https://github.com/brikdesigns/brik-bds/issues/2279)). Affects any
  consumer authoring an `emphasis`-named prop union against the naming canon.
