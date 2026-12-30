/**
 * Blueprint Astro package — contract types.
 *
 * Every blueprint component in `@brikdesigns/bds/blueprints-astro` accepts
 * the SAME props shape (`BlueprintProps`). No blueprint-specific props.
 * This keeps the dispatcher trivial and the maintenance cost linear in
 * the blueprint count, not quadratic in keys × call-sites.
 *
 * These types are the public surface consumers import from
 * `@brikdesigns/bds/blueprints-astro`. Changes here are MAJOR bumps.
 * See `docs/adrs/ADR-053-blueprints-astro-package-spec.md` §2.8 for the versioning policy.
 */

/**
 * Known blueprint keys. Mirrors `blueprints/blueprint-library.json` as a
 * literal union for consumer type-safety. When adding a new blueprint to
 * the library, append its key here in the same PR — the v0.1 policy is
 * hand-maintained; a build-time generator replaces this in a future pass.
 *
 * Since #2308 this union is exactly the *shipped* set, not the catalogue.
 * It held 29 keys, 18 of which dispatched on neither rail — so a consumer
 * that read the type as "renderable" (the portal's `blueprintKeySchema`
 * does, via `is_active`) was offered 18 keys that render
 * `<BlueprintFallback>`. The designed-but-unbuilt layouts moved to
 * `blueprints/blueprint-roadmap.json`, which is schema-distinct and has no
 * key type by design: a roadmap entry must not be spellable in a consumer's
 * type system. A candidate graduates into this union in the PR that wires
 * it (`validate:blueprints` enforces the three-way agreement).
 */
export type KnownBlueprintKey =
  | 'hero_split'
  | 'hero_split_image_card_overlay'
  | 'hero_interior_minimal'
  | 'hero_centered'
  | 'hero_statement'
  | 'two_column_detail'
  | 'card_grid'
  | 'callout_split'
  | 'feature_grid'
  | 'features_alternating_split'
  | 'features_bento_asymmetric'
  | 'story_split'
  | 'stats_bar'
  | 'testimonials_featured_large'
  | 'testimonials_card_grid'
  | 'process_steps_numbered'
  | 'speaker_card_grid'
  | 'centered_profile_grid'
  | 'masonry_gallery'
  | 'tier_cards'
  | 'ce_credits_list'
  | 'ticket_card'
  | 'ticker_strip'
  | 'cta_centered'
  | 'cta_split_contact'
  | 'logo_wall'
  | 'collection_index'
  | 'collection_entry'
  | 'faq_accordion_grouped';

/**
 * Blueprint keys that have a shipped Astro component wired into the
 * `BLUEPRINT_REGISTRY` in `BlueprintDispatcher.astro`. A key in
 * `KnownBlueprintKey` but absent here renders via `<BlueprintFallback>`
 * until its component ships — the expected v0.1 → v1.0 ramp.
 *
 * This is the SINGLE authoritative "is this blueprint implemented?" source.
 * The portal generation preflight (#621) reads it to warn when a generated
 * key is known-but-unwired (renders as fallback).
 *
 * Kept honest two ways, both on pre-push (`npm run validate:full`):
 *   - `satisfies readonly KnownBlueprintKey[]` (tsc) — every wired key is a
 *     real blueprint key.
 *   - `scripts/validate-blueprints.mjs` — this list, the dispatcher's
 *     `BLUEPRINT_REGISTRY` keys, and library.json's active keys must agree.
 *
 * When a blueprint component ships: add it to `BLUEPRINT_REGISTRY` AND append
 * its key here in the same PR.
 */
export const WIRED_BLUEPRINT_KEYS = [
  'hero_split',
  'hero_split_image_card_overlay',
  'hero_interior_minimal',
  'hero_centered',
  'hero_statement',
  'two_column_detail',
  'card_grid',
  'callout_split',
  'feature_grid',
  'features_alternating_split',
  'features_bento_asymmetric',
  'story_split',
  'stats_bar',
  'testimonials_featured_large',
  'testimonials_card_grid',
  'process_steps_numbered',
  'speaker_card_grid',
  'ce_credits_list',
  'ticket_card',
  'ticker_strip',
  'cta_split_contact',
  'cta_centered',
  'logo_wall',
  'centered_profile_grid',
  'masonry_gallery',
  'tier_cards',
  'collection_index',
  'collection_entry',
  'faq_accordion_grouped',
] as const satisfies readonly KnownBlueprintKey[];

/** `masonry_gallery` renders at least this many items, or nothing. */
export const GALLERY_MIN_ITEMS = 3;
/** `masonry_gallery` renders at most this many items; the rest are dropped. */
export const GALLERY_MAX_ITEMS = 12;

/**
 * The items a gallery renders: the first `GALLERY_MAX_ITEMS`, or none when the
 * set is under `GALLERY_MIN_ITEMS` (a masonry of one or two photos reads as a
 * broken grid). Shared by both rails so they cannot disagree on the bounds.
 */
export function visibleGalleryItems<T>(items: readonly T[]): readonly T[] {
  return items.length < GALLERY_MIN_ITEMS ? [] : items.slice(0, GALLERY_MAX_ITEMS);
}

/** A `KnownBlueprintKey` with a shipped component (∈ `WIRED_BLUEPRINT_KEYS`). */
export type WiredBlueprintKey = (typeof WIRED_BLUEPRINT_KEYS)[number];

/**
 * Layout unions — the shared `layout`-as-prop axis for both rails (#2302).
 *
 * A block is one component; the layout it renders in is a prop, never a
 * filename. Both rails read these unions from this module so a layout
 * cannot be added to one rail only:
 *
 *   - Astro — `Hero.astro`, `Cta.astro`, `CardGrid.astro` take `layout`
 *     directly; `BlueprintDispatcher.astro` supplies it per blueprint key.
 *   - React — `Hero.tsx` / `Cta.tsx` re-export `HeroLayout` / `CtaLayout`
 *     from here, so `import type { HeroLayout } from './Hero'` is unchanged.
 *
 * This module is the framework-agnostic contract both rails already share
 * (`Hero.tsx` imports `BlueprintCta` + `isActionCta` from it), so the unions
 * are declared here rather than in a rail-specific file — a React-side
 * declaration would make the Astro package depend on a `.tsx` module.
 */

/**
 * `bds-hero` layouts.
 *   `split`             — content column + media column (the 60/40 hero).
 *   `interior-minimal`  — narrow content column only, no media.
 *   `with-pricing-card` — interior split; content trail + image/price card.
 *   `centered`          — single centred column, no media; measure capped at
 *                         `--bds-content-width-md`.
 */
export type HeroLayout = 'split' | 'interior-minimal' | 'with-pricing-card' | 'centered' | 'statement';

/**
 * `bds-cta` layouts.
 *   `default` — single centred column on the inverse surface.
 *   `split`   — message column + contact-method aside.
 */
export type CtaLayout = 'default' | 'split';

/**
 * `bds-card-grid` layouts — the item shape the section wrapper renders when
 * it is driven by `section.items` rather than composed children.
 *   `card-grid`       — 3-up bordered cards with media, category, CTA.
 *   `two-column-list` — 2-up plain title/description rows, no card surface.
 *
 * The React rail takes the same `layout` prop on its `<CardGrid>` (#2352).
 * Adding a third layout still means adding it here first.
 */
export type CardGridLayout = 'card-grid' | 'two-column-list';

/**
 * `bds-features` layouts.
 *   `grid`              — the responsive grid of brand-coloured feature cards on
 *                         the dark default surface.
 *   `alternating-split` — one row per item, each a text side and a media side,
 *                         the sides swapped on every even row (from the tablet
 *                         rung up; rows stack text-then-media below it). Takes
 *                         the `mediaPosition` axis to start on the media side.
 *   `bento`             — an asymmetric card grid: the first item is the featured
 *                         cell, spanning two rows beside the others from the
 *                         desktop rung up; an item carrying `stat` renders a stat
 *                         cell (the figure plus a descriptor) instead of media.
 *                         Collapses to one column below the tablet rung.
 *
 * The React `<Features>` takes the same `layout` prop.
 */
export type FeaturesLayout = 'grid' | 'alternating-split' | 'bento';

/**
 * Structure axis — content placement (ADR-039 §Decision 1, #2492).
 *
 * A curated closed union, NOT free config: an agent picks a value, the block
 * writes the enum-bound `bds-{block}--align-*` modifier, and a consumer never
 * hand-writes alignment CSS. This narrows ADR-008 §3 — which banned
 * `--centered` — for *placement only*: appearance (`--dark`) and theme
 * (`--inverse`) words stay banned, because a re-theme falsifies them, while
 * alignment is a composition choice a re-theme preserves. Each block keeps its
 * established default (Hero/Narrative content is `left`; Cta/Features headers are
 * `center`) and the modifier is emitted only for the non-default value, so the
 * axis adds variants without changing any existing rendering.
 *
 * Declared here — the framework-agnostic contract both rails share (#2302) — so
 * the axis cannot be added to one rail only.
 */
export type BlueprintAlign = 'center' | 'left';

/**
 * Structure axis — column count for the block's own item grid (ADR-039
 * §Decision 1, #2492). A curated closed union backing the enum-bound
 * `bds-{block}--cols-*` modifier; the block writes it, never the consumer.
 *
 * Applies to blocks that render their OWN grid: `Features` (both rails) and
 * `CardGrid`'s Astro dispatched item grid. `CardGrid`'s React rail composes
 * children and delegates column count to the consumer's `<Grid columns>` (its
 * own contract), so it does not read this prop — the `bds-card-grid--cols-*`
 * vocabulary is still single-sourced in `react/CardGrid.css` so the class is
 * published to `dist/styles.css` for canonical-class-check (ADR-040).
 *
 * Omitted → the block keeps its responsive default ramp (1 → 2 → 3), so the
 * axis is additive and changes no existing rendering.
 */
export type BlueprintColumns = 2 | 3 | 4;

/**
 * Structure axis — which side of a two-column block its media column sits on
 * (ADR-039 §Decision 1, #3051). Same vocabulary as `MediaTabs` /
 * `SyncedMediaSteps` `mediaPosition`. `end` (default) keeps the media column
 * after the content; `start` places it first. On `Narrative` the "media" column
 * is the aside (pull-quote) column.
 *
 * Like those components, it renders as a `[data-media-position]` attribute, not
 * a BEM modifier — `start`/`end` has no closed axis in ADR-033 § 4's
 * MODIFIER_AXES. The block emits it only for the non-default value, so the axis
 * is additive and changes no existing rendering. DOM order is unchanged (content
 * first), so reading order is the same for every value.
 *
 * Declared here — the framework-agnostic contract both rails share (#2302) — so
 * the axis cannot be added to one rail only.
 */
export type BlueprintMediaPosition = 'start' | 'end';

/**
 * Structure axis — how a two-column block's content and media columns stack
 * (ADR-039 §Decision 1, #3051). `horizontal` (default) sits them side by side
 * from the tablet rung up; `vertical` keeps them stacked at every width, the
 * media column after the content (`mediaPosition="start"` puts it first).
 *
 * Rendered as a `[data-orientation]` attribute, emitted only for the non-default
 * value — same convention as `BlueprintMediaPosition`.
 */
export type BlueprintOrientation = 'horizontal' | 'vertical';

/**
 * Media axis — the media a block carries (ADR-039 §Media axis, #2493).
 *
 * A curated closed union, NOT hand-rolled `<video>` markup: an agent picks a
 * value and the shared `BlockMedia` primitive (`react/BlockMedia.tsx` +
 * `astro/_Media.astro`) renders the matching element wrapped in `<Frame>` for
 * aspect-lock — so a consumer never hand-writes `aspect-ratio`, an autoplay
 * attribute, or a `<video>` tag. Reference sites (fuel, connecteam) lead with
 * hero video; blueprints were image-only before this axis.
 *
 *   `image`    — a still `<img>` (lazy-loaded).
 *   `video`    — a foreground, user-controlled player (`controls`, no autoplay).
 *   `bg-video` — an ambient autoplay/muted/loop video. Reduced-motion-gated by
 *                construction (React: `autoPlay={!reduced}`; Astro: no static
 *                `autoplay` attribute — an inline guard enables it only when
 *                motion is allowed, so the poster shows with JS off or under
 *                `prefers-reduced-motion`) and lazy (`preload="none"`).
 *   `ambient`  — a looping `AmbientField` behind the block (ADR-039 § B1, #3505).
 *                It carries no asset: the Lottie source comes from the optional
 *                `src` or the per-client `--bds-ambient-field-src` token. React
 *                animates it through the existing `AmbientField`; the Astro rail
 *                has no twin and renders the still layer (ADR-039 § B2). Under
 *                `prefers-reduced-motion: reduce` it holds one still frame
 *                (§ B4), never hidden.
 *   `none`     — no media (the primitive renders nothing).
 *
 * Declared here — the framework-agnostic contract both rails share (#2302) — so
 * the axis cannot be added to one rail only. The `Frame` aspect ratio the
 * primitive locks to is the `ratio` half of the axis (`FrameRatio`), deferred
 * here from #2492.
 */
export type BlueprintMedia = 'image' | 'video' | 'bg-video' | 'ambient' | 'none';

/**
 * Aspect-ratio slugs a section's `media.ratio` may carry — the non-deprecated
 * `FrameRatio` set, matching the portal's `FRAME_RATIOS`.
 */
export type BlueprintMediaRatio =
  | '1-1' | '3-2' | '2-3' | '4-3' | '3-4' | '4-5' | '16-9' | '9-16' | '21-9'
  | 'square' | 'photo-landscape' | 'photo-portrait' | 'cinema';

/** Where a section's media asset comes from. */
export type BlueprintMediaSource = 'client' | 'stock' | 'placeholder';

/** Per-section media axis value (`role: 'none'` carries no ratio / source). */
export type BlueprintSectionMedia =
  | { readonly role: 'none' }
  | { readonly role: 'ambient'; readonly ratio: BlueprintMediaRatio }
  | {
      readonly role: 'image' | 'video' | 'bg-video';
      readonly ratio: BlueprintMediaRatio;
      readonly source: BlueprintMediaSource;
    };

/**
 * Motion axis — block entrance reveal (ADR-039 §Decision 2, #2494).
 *
 * A curated closed union that replaces the free-text `visualNotes.animationSuggestion`
 * prose nothing rendered. An agent picks a value and the shared `bds-block-reveal--*`
 * modifier (the React `BlockReveal` primitive, or the class applied directly on the
 * Astro rail) drives the matching entrance via the existing `bds-fade-in` /
 * `bds-slide-up` keyframes and
 * `--stagger-*` delays (`tokens/animations.css` + `tokens/motion-classes.css`), all
 * backed by `--duration-*` / `--ease-*` — so a consumer never writes a `@keyframes`
 * or an inline `animation:`.
 *
 * **Reduced-motion-gated by construction**: `BlockReveal.css` disables every preset
 * under `@media (prefers-reduced-motion: reduce)`, so an agent selecting a reveal
 * value cannot ship un-gated motion (mirrors #2493's `bg-video` gate).
 *
 *   `none`    — no entrance animation (the default; existing rendering unchanged).
 *   `fade`    — the block fades + scales in as one unit (`bds-fade-in`).
 *   `rise`    — the block slides up from below as one unit (`bds-slide-up`).
 *   `stagger` — the block's direct children fade in sequentially (`--stagger-*`),
 *               for content stacks (hero copy) and item grids.
 *   `kinetic` — the block's heading enters line by line (kinetic-type, ADR-039
 *               § B1). Line breaks need the rendered layout, so the shared
 *               `kinetic-type.ts` runtime wraps each rendered line and staggers
 *               them with `bds-slide-up` + `--stagger-*`. Before the runtime
 *               runs, and under `prefers-reduced-motion: reduce`, the heading is
 *               plain static text with one accessible name (ADR-039 § B4).
 *
 * Declared here — the framework-agnostic contract both rails share (#2302) — so
 * the axis cannot be added to one rail only.
 */
export type BlueprintReveal = 'none' | 'fade' | 'rise' | 'stagger' | 'kinetic';

/**
 * Motion axis — scroll-linked motion on a section's media (ADR-039 § B1, #3501).
 *
 * A curated closed union for motion that is tied to scroll position: it runs
 * for as long as the section is on screen, so it is neither an entrance
 * (`BlueprintReveal`) nor content motion (`BlueprintContentMotion`). A section
 * carries at most one value. One shared runtime (`./scroll-motion.ts`) serves
 * every value; each value adds a preset, never a second runtime.
 *
 *   `none`     — no scroll-linked motion (the default; rendering unchanged).
 *   `parallax` — the section's image moves slower than the section as the page
 *                scrolls. Overscanned and clipped by its frame, so no empty edge
 *                shows at either end of the scroll range.
 *   `zoom`     — the section's image scales up from rest as the page scrolls
 *                (scroll-zoom). Scale never drops below 1, so its frame's clip
 *                never shows an empty edge.
 *   `mask-reveal` — the section's image is uncovered by a mask that opens as
 *                the page scrolls (scroll-mask-reveal). Fully open by the time
 *                the section reaches the middle of the viewport.
 *
 *   `pin-horizontal` — the section pins and its rows slide sideways as the page
 *                scrolls, one full-viewport panel per row (#8931; shipped on
 *                vale-partners' audience pathways). Not an image treatment: read
 *                by Features' `alternating-split` layout only; Hero ignores it.
 *                Keyboard focus on an off-screen panel scrolls to it.
 *
 *   `collage`  — the section pins and up to six photos (`items[].imageUrl`) fly
 *                out from the centre around the CTA as the page scrolls
 *                (brik-client-portal#9092; shipped on treehouse-pediatric-dentistry's
 *                closing CTA). Read by Cta's `default` layout only; Hero ignores it.
 *
 * **Reduced-motion-gated by construction** (ADR-039 § B4): the runtime does not
 * start under `prefers-reduced-motion: reduce`, so the image sits at rest, full
 * size and unclipped, a pin reads as its plain rows, and a collage is a static
 * photo grid under the CTA. That is also the no-JavaScript state.
 */
export type BlueprintScrollMotion = 'none' | 'parallax' | 'zoom' | 'mask-reveal' | 'pin-horizontal' | 'collage';

/**
 * Motion axis — content-specific motion treatment (ADR-039 §Decision 2, #2494).
 *
 * A curated closed union, the content half of the motion axis (`reveal` is the
 * block-entrance half). An agent picks a value and a shared content-motion
 * dispatcher renders it through the matching motion primitive — never hand-rolled
 * motion.
 *
 *   `none`         — no content motion (the default; content renders as-is).
 *   `marquee`      — a seamless scrolling ticker via the `Marquee` primitive
 *                    (`bds-marquee*`), reduced-motion-gated by that component.
 *   `count-up`     — a number that counts up into view via the `CountUp`
 *                    primitive (`bds-count-up`); the final number is the DOM
 *                    text, so both rails ship it static and the JS sweep is a
 *                    pure enhancement (React effect / Astro `<script>` twin),
 *                    reduced-motion-gated by construction.
 *   `animated-svg` — a Lottie icon via the `AnimatedIcon` primitive. **React-rail
 *                    -only** for the live animation (#2533): `AnimatedIcon` is
 *                    Lottie/React-only with no pure-CSS or trivial-vanilla-JS
 *                    twin, so the Astro rail renders the item's static `imageUrl`
 *                    poster (which IS the reduced-motion / no-JS state), documented
 *                    in the adopting block rather than left a silent divergence.
 *
 * **All three values render (#2531/#2532/#2533).** Each value's dispatcher ships
 * with the block that first adopts it, because a component unreachable from the
 * blueprint dispatcher cannot ship (#2012) — `marquee` → LogoWall, `count-up` →
 * StatsBar, `animated-svg` → Features (each card's icon, from `items[].animationUrl`).
 * `marquee` and `count-up` render identically on both rails; `animated-svg`
 * animates on the React rail and shows its static poster on the Astro rail.
 *
 * Declared here — the framework-agnostic contract both rails share (#2302).
 */
export type BlueprintContentMotion = 'none' | 'marquee' | 'count-up' | 'animated-svg';

/**
 * Surface axis — the band a section sits on (brik-client-portal#8925).
 *
 * A curated closed union an agent picks per section so a page can alternate
 * bands without a hand-written background. The block stamps `data-surface` on
 * its root element; `../section-shell.css` resolves it to a background and the
 * section-level text colour. Omitted → no attribute, so the block renders
 * exactly as it did before the axis existed.
 *
 *   `base`    — the page surface (`--bds-page-primary`).
 *   `subtle`  — a quiet step off the page (`--bds-page-secondary`).
 *   `tint`    — the brand's secondary surface (`--bds-surface-brand-secondary`).
 *   `inverse` — a dark band (`--bds-surface-inverse`); heading, eyebrow and intro
 *               text flip to `--bds-text-inverse`.
 *   `brand`   — the brand fill (`--bds-surface-brand-primary`); heading, eyebrow
 *               and intro text are white (`--bds-text-on-color-dark`) at every
 *               weight and size, and a primary button turns white with
 *               brand-colour text.
 *
 * **Cards keep their own fill.** On `inverse` and `brand` only the band and the
 * section-level text flip. A card painted inside the band keeps its fill and its
 * own dark-on-light text.
 *
 * **Named brand palettes.** BDS stores no client colour. `brand` and `tint` read
 * only the brand tokens, so a page can offer more than one brand colour by
 * re-pointing those tokens under a page-level scope — the site owns the scope
 * and its values, BDS owns the contract:
 *
 *   [data-brand-palette="harbor"] {
 *     --bds-surface-brand-primary: <the palette's fill>;
 *     --bds-background-brand-primary: <the same fill>;
 *     --bds-text-brand-primary: <the palette's accent text>;
 *     --bds-border-brand-primary: <the same fill>;
 *     --bds-surface-brand-secondary: <the palette's tint>;
 *   }
 *
 * Put the attribute on the page wrapper to re-colour every `brand` / `tint`
 * band under it, or on one section's wrapper for a single band. Point each
 * declaration at an existing token; `--bds-text-on-color-dark` is never
 * re-pointed, so text on the fill stays white.
 *
 * Declared here — the framework-agnostic contract both rails share (#2302) — so
 * the axis cannot be added to one rail only.
 */
export type BlueprintSurface = 'base' | 'subtle' | 'tint' | 'inverse' | 'brand';

/**
 * Ambient axis — the glow or orb an atmosphere draws behind a section
 * (brik-client-portal#8928).
 *
 * A curated closed union an agent picks per section. The block stamps
 * `data-ambient` on its root element; the active atmosphere's CSS
 * (`../../atmospheres/*.css`) matches `section[data-ambient="<value>"]` and
 * draws the orb on the section's `::before` / `::after`. Omitted → no attribute,
 * so the block renders exactly as it did before the axis existed.
 *
 *   `top-right` / `top-left` — an orb in that corner.
 *   `split`                  — a pair of orbs, one each side.
 *   `center`                 — a centred radial glow.
 *   `bottom`                 — an ellipse along the bottom edge.
 *   `depth`                  — a far-cool and a near-warm orb, stacked.
 *   `spotlight`              — a conic spotlight above the section.
 *
 * Which atmosphere draws which value is `ATMOSPHERE_MANIFEST[slug].sectionHooks`
 * (`../../atmospheres/index.ts`); an atmosphere that draws nothing for a value
 * leaves the attribute inert. A section carries at most ONE of `ambient` and
 * `edge`, because both rules draw on the same `::before` / `::after`.
 *
 * Declared here — the framework-agnostic contract both rails share (#2302) — so
 * the axis cannot be added to one rail only. `atmospheres/` cannot import this
 * file, so it restates the union as `AtmosphereAmbient`; a test pins the two equal.
 */
export type BlueprintAmbient =
  | 'top-right'
  | 'top-left'
  | 'split'
  | 'center'
  | 'bottom'
  | 'depth'
  | 'spotlight';

/**
 * Decor axis — where a section's decorative art sits (brik-client-portal#8930).
 *
 *   `edge-start` / `edge-end` — straddles the TOP edge of the section's band at
 *                               the inline start / end side, about half above
 *                               it (a leaf, a mascot peeking over the band).
 *   `spot-start` / `spot-end` — sits inside the BOTTOM inline start / end
 *                               corner, in the section's own padding zone so it
 *                               never covers copy. Hidden below the tablet width.
 *
 * Logical sides, so a right-to-left page mirrors them.
 *
 * Declared here — the framework-agnostic contract both rails share (#2302) — so
 * the axis cannot be added to one rail only.
 */
export type BlueprintDecorPlacement = 'edge-start' | 'edge-end' | 'spot-start' | 'spot-end';

/**
 * One piece of decorative art on a section — the `decor` payload.
 *
 * `src` is an image URL the site already owns (the portal scaffold fills it
 * from the company's accepted illustrations). The art is purely decorative, so
 * the dispatcher renders it with an empty `alt` and `aria-hidden`; there is no
 * alt-text field to fill.
 */
export interface BlueprintSectionDecor {
  readonly src: string;
  readonly placement: BlueprintDecorPlacement;
}

/**
 * Fallback stub payload for `<HeroMediaCard missing>` (brik-bds#2312) —
 * renders the same `data-content-needed` stub `Hero.astro`'s
 * `with-pricing-card` layout renders inline when `priceCard` data is absent.
 * Declared here — rather than only in `HeroMediaCard.astro`'s frontmatter —
 * so a consumer typing a `missing` payload doesn't need the Astro runtime,
 * the same rationale as the `HeroLayout` / `CardGridLayout` unions above.
 * Mirrors the React twin's `HeroMediaCardMissing` (`../react/HeroMediaCard.tsx`).
 */
export interface HeroMediaCardMissing {
  /** Fallback message rendered in place of the card content. */
  readonly label: string;
}

/**
 * Optional CTA button size. Mirrors the `Button` `size` union (inlined so
 * this contract stays framework-agnostic). Omitted → the blueprint's own
 * default is preserved (no visual change for existing consumers).
 * brikdesigns.com #453 passes `md`. (#869)
 */
// Mirrors BDS `ButtonSize` — a Cta renders a `<Button size>`. `tiny` retired to
// `xs` (ADR-033 §3, #1923); an old `size: 'tiny'` in blueprint data is still
// honoured at runtime by Button's `resolveRetiredValue`, then removed next minor.
export type CtaSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

/**
 * A blueprint CTA. Two shapes, both back-compatible with the original
 * `{ label, url }` link form (#941):
 *
 *   - **Link** (`url`): renders an `<a>`. The only form static Astro
 *     blueprints can use — author from serializable content.
 *   - **Action** (`onClick`): renders a `<button>` that fires client
 *     behavior (open a modal/drawer, analytics, scroll-to-anchor). React
 *     blueprints only — a function can't live in serializable Astro data.
 *     Surfaced by brikdesigns#577/#579: the service hero CTA must open the
 *     lead-capture modal, not navigate.
 *
 * The two are mutually exclusive (`url XOR onClick`); use `isActionCta()`
 * to discriminate. A future `actionId` indirection (a serializable handle
 * the consumer maps to a handler) is deliberately deferred — no consumer
 * needs it yet, and static Astro action support is out of scope here.
 */
export type BlueprintCta =
  | { readonly label: string; readonly url: string; readonly size?: CtaSize }
  | { readonly label: string; readonly onClick: () => void; readonly size?: CtaSize };

/** True when the CTA carries a client action (`onClick`) rather than a link. */
export function isActionCta(
  cta: BlueprintCta,
): cta is Extract<BlueprintCta, { onClick: () => void }> {
  return typeof (cta as { onClick?: unknown }).onClick === 'function';
}

/**
 * Resolved section content — what the portal's content generator emits
 * and the dispatcher consumes. Shape matches the typed section output
 * produced by `generate-content-page-worker` in the portal.
 *
 * `body` is nullable by design — stat + testimonial sections omit prose
 * bodies; the scaffold template must render conditionally on null rather
 * than emitting `<p>null</p>` (the bug the Birdwell `NotionPageBody`
 * template shipped). See intel entry #18.
 *
 * The section's primary/secondary text is `title` / `subtitle` (the
 * content-group taxonomy's slot names, brikdesigns#1494). `heading` /
 * `subheading` is the deprecated spelling, still accepted so the portal
 * writer and existing call sites migrate independently. A section carries
 * one spelling or the other, never a mix — same union as `FooterColumn`
 * (#2562). Templates read both through `resolveSectionTitles()`, never the
 * keys directly. (#2563)
 */
export type BlueprintSection = BlueprintSectionContent &
  (
    | {
        /** Section title — the primary text slot (usually the h2). */
        readonly title: string | null;
        /** Section subtitle — the secondary text slot (usually the eyebrow). */
        readonly subtitle: string | null;
        readonly heading?: never;
        readonly subheading?: never;
      }
    | {
        /** @deprecated Renamed to `title` (brikdesigns/brik-bds#2563); removed in the next major. */
        readonly heading: string | null;
        /** @deprecated Renamed to `subtitle` (brikdesigns/brik-bds#2563); removed in the next major. */
        readonly subheading: string | null;
        readonly title?: never;
        readonly subtitle?: never;
      }
  );

/**
 * The single read point for a section's title/subtitle, whichever spelling
 * it arrived in. Every blueprint template reads through this. (#2563)
 */
export function resolveSectionTitles(section: BlueprintSection): {
  readonly title: string | null;
  readonly subtitle: string | null;
} {
  return section.heading !== undefined
    ? { title: section.heading, subtitle: section.subheading ?? null }
    : { title: section.title ?? null, subtitle: section.subtitle ?? null };
}

/** Everything in a `BlueprintSection` except its title/subtitle pair. */
export interface BlueprintSectionContent {
  readonly sectionKey: string;
  readonly sectionType: string;
  readonly body: string | null;
  /**
   * `logo_wall`: short description rendered under the title. Opt-in and separate
   * from `body` (which generated sections fill for every type, and `logo_wall`
   * does not render). Omitted → no description. Additive, optional.
   */
  readonly description?: string;
  readonly items: readonly {
    readonly title: string;
    readonly description: string;
    /**
     * Optional per-item fields used by richer blueprints (e.g.
     * `card_grid`). Additive — existing blueprints that
     * only consume `title` + `description` are unaffected. New
     * blueprints requiring additional structured per-item data should
     * add their fields here as `readonly ...?` rather than introducing
     * a separate items shape.
     */
    readonly href?: string;
    /**
     * `logo_wall`: open `href` in a new tab (`target="_blank"` +
     * `rel="noopener noreferrer"`). Omitted → same tab, as today. Additive, optional.
     */
    readonly external?: boolean;
    readonly imageUrl?: string;
    /**
     * Headline figure for a `bento` stat cell (`features_bento_asymmetric`),
     * e.g. `98%`. An item carrying it renders the figure with `title` as its
     * descriptor and no media. Additive, optional.
     */
    readonly stat?: string;
    /** ServiceLine slug — see `ServiceTag` props in `@brikdesigns/bds`.
     * `back-office` is canonical; `service` is a @deprecated alias. */
    readonly category?: 'brand' | 'marketing' | 'information' | 'product' | 'back-office' | 'service';
    readonly hasOptions?: boolean;
    /**
     * Service-line slug for `data-service-line` scope binding. Re-binds
     * canonical brand tokens (`--brand-primary`, `--bds-background-brand-primary`,
     * `--bds-text-brand-primary`, `--bds-border-brand-primary`) within the rendered
     * card so each card can carry its own service-line color. Used by
     * `feature_grid`. The consumer site MUST define the
     * `[data-service-line='X'] { … }` cascade rules per the BDS scope-binding
     * docs (`docs/theming/client-themes/scope-binding`); BDS ships the pattern, not the
     * service-line-specific values.
     */
    readonly serviceLine?: 'brand' | 'marketing' | 'information' | 'product' | 'back-office' | 'service';
    /**
     * Alt text for `imageUrl`. Defaults to empty (decorative) when omitted;
     * `masonry_gallery` falls back to `title` so a photo never renders unnamed.
     */
    readonly imageAlt?: string;
    /**
     * Short role label for `centered_profile_grid` — e.g. "Host" / "Speaker"
     * (brikdesigns `SpeakerProps.role`). The member's name is `title`, the bio is
     * `description`, the avatar is `imageUrl` + `imageAlt`. Additive, optional.
     */
    readonly role?: string;
    /**
     * Affiliation for `centered_profile_grid` — e.g. "DDSMatch"
     * (brikdesigns `SpeakerProps.org`). Additive, optional.
     */
    readonly organisation?: string;
    /**
     * Included features for `tier_cards` — one string per bullet, rendered in
     * order as a list. Omitted or empty → no list. The tier's name is `title`,
     * its price label is `stat` (authored display text, e.g. `$49 / month`;
     * never computed), its tagline is `description`, its action is `href` +
     * the section CTA label. Additive, optional.
     */
    readonly features?: readonly string[];
    /**
     * FAQ topic heading for `faq_accordion_grouped`. Items sharing a `group` render
     * under one heading, in order of first appearance; items without one render
     * ungrouped. Additive, optional — blueprints that don't read it are unaffected.
     */
    readonly group?: string;
    /**
     * Star rating (1–5) for `testimonials_card_grid`. Stars render only when
     * supplied; omitted → no rating row. Additive, optional.
     */
    readonly rating?: number;
    /**
     * Author photo for `testimonials_card_grid`. Renders only when supplied —
     * there is no generated or third-party fallback avatar. Additive, optional.
     */
    readonly avatarUrl?: string;
    /**
     * Per-item video source for the media axis (`media: 'video'`, ADR-039
     * #2493/#2518). Consumed by `testimonials_featured_large`, which renders a
     * foreground, user-controlled player through the shared `BlockMedia`
     * primitive when the featured item carries it — else the quote-only
     * treatment. Scoped per-item (not `ClientFacts`) because a testimonial video
     * is per-story content, not a site-wide fact. Additive, optional —
     * blueprints that don't read it are unaffected.
     */
    readonly videoUrl?: string;
    /**
     * Poster still for `videoUrl` — the frame shown before playback and with JS
     * off. Falls back to `imageUrl` when absent, so a video always has a still to
     * rest on. Additive, optional.
     */
    readonly videoPoster?: string;
    /**
     * Lottie animation URL for the `contentMotion: animated-svg` axis value
     * (ADR-039 §Decision 2, #2533). When the section sets `animated-svg` and an
     * item carries this, the item's icon animates via the `AnimatedIcon`
     * primitive on the **React rail only**; `imageUrl` is the static poster the
     * Astro rail renders and the by-construction reduced-motion / no-JS state.
     * Additive, optional — blueprints that don't read it are unaffected.
     */
    readonly animationUrl?: string;
  }[];
  readonly cta: BlueprintCta | null;
  /**
   * Optional ordered breadcrumb trail. Used by interior-page hero
   * blueprints (e.g. `hero_split_image_card_overlay`) where the hero
   * carries the trail back to the parent index pages. The last item's
   * `href` is conventionally omitted (current page) but blueprints
   * must render gracefully whether it is or isn't.
   *
   * Additive, optional — existing blueprints that don't render a
   * breadcrumb trail are unaffected.
   */
  readonly breadcrumb?: ReadonlyArray<{
    readonly label: string;
    readonly href?: string;
  }>;
  /**
   * Service-line slug for `data-service-line` scope binding at the SECTION
   * level (cf. `items[].serviceLine`, which scopes per-card). Re-binds
   * canonical brand tokens within the rendered section so the hero,
   * background, and accents pick up the service-line color palette.
   * Used by `hero_split_image_card_overlay`. Consumer site MUST define
   * the `[data-service-line='X'] { … }` cascade rules — BDS ships the
   * pattern, not the service-line-specific values.
   *
   * Additive, optional — blueprints that don't read this are unaffected.
   *
   * `back-office` is canonical; `service` is a @deprecated alias (see #797).
   */
  readonly serviceLine?: 'brand' | 'marketing' | 'information' | 'product' | 'back-office' | 'service';
  /**
   * Optional eyebrow icon URL — manual override for decorative, non-
   * categorical images (campaign artwork, editorial illustrations).
   *
   * **Precedence (brik-bds#546):**
   *   1. If `iconUrl` is set, render a raw `<img>` (this slot's legacy
   *      contract — still respected for non-category eyebrows).
   *   2. Otherwise, if `serviceLine` is set, the
   *      blueprint renders a canonical `<ServiceTag category={serviceLine}
   *      variant="icon">` for the eyebrow — the design-system path. Theme-aware,
   *      no consumer-side URL computation needed.
   *   3. Otherwise no eyebrow renders.
   *
   * Most service-detail pages can stop passing `iconUrl` entirely once
   * `serviceLine` is set. Keep `iconUrl` for cases where the visual is NOT a
   * category indicator (e.g., a holiday campaign hero with a snowflake).
   *
   * Pair with `iconAlt` for an informational alt; default empty (decorative).
   *
   * Additive, optional — blueprints without an eyebrow icon slot ignore it.
   */
  readonly iconUrl?: string;
  readonly iconAlt?: string;
  /**
   * Optional price-card overlay payload for hero blueprints that show
   * an image with a price/CTA card pinned to it (e.g.
   * `hero_split_image_card_overlay`). Top-level slot rather than an
   * `items` entry because the hero's right column is a single
   * composition, not a repeating list.
   *
   * Additive, optional — non-hero blueprints ignore it.
   */
  readonly priceCard?: {
    readonly imageUrl: string;
    readonly imageAlt?: string;
    readonly priceLabel?: string;
    readonly price?: string;
    readonly cta?: BlueprintCta;
  };
  /**
   * Motion axis — block entrance reveal (ADR-039 §Decision 2, #2494). A curated
   * closed union the block renders through the shared `BlockReveal` primitive,
   * reduced-motion-gated by construction. Replaces the free-text
   * `visualNotes.animationSuggestion` that nothing rendered — an agent can drive
   * an enum, not prose. Omitted → `none` (no entrance animation), so the axis is
   * additive and changes no existing rendering.
   *
   * Additive, optional — blueprints that don't read it are unaffected.
   */
  readonly reveal?: BlueprintReveal;
  /**
   * Motion axis — scroll-linked motion on the section's media (ADR-039 § B1,
   * #3501). A curated closed union read by blocks that carry media; the shared
   * `scroll-motion.ts` runtime drives it, reduced-motion-gated by construction.
   * Omitted → `none`, so the axis is additive and changes no existing rendering.
   *
   * Additive, optional — blueprints that don't read it are unaffected.
   */
  readonly scrollMotion?: BlueprintScrollMotion;
  /**
   * Surface axis — the band this section sits on (brik-client-portal#8925). A
   * curated closed union the block stamps as `data-surface` on its root and
   * `../section-shell.css` resolves through declared tokens. Omitted → no
   * attribute, so the axis is additive and changes no existing rendering.
   *
   * Additive, optional — blueprints that don't read it are unaffected.
   */
  readonly surface?: BlueprintSurface;
  /**
   * Ambient axis — the glow or orb the active atmosphere draws behind this
   * section (brik-client-portal#8928). A curated closed union the block stamps as
   * `data-ambient` on its root. Omitted → no attribute, so the axis is additive
   * and changes no existing rendering.
   *
   * Carry at most ONE of `ambient` and `edge`: both atmosphere rules draw on the
   * section's `::before` / `::after` and would collide.
   *
   * Additive, optional — blueprints that don't read it are unaffected.
   */
  readonly ambient?: BlueprintAmbient;
  /**
   * Edge axis — fade this section's top and bottom into the page colour, a
   * "page-turn" between sections (brik-client-portal#8928). `true` stamps a bare
   * `data-edge` on the block's root; omitted or `false` → no attribute, so the axis
   * is additive and changes no existing rendering.
   *
   * Carry at most ONE of `ambient` and `edge` — see `ambient`.
   *
   * Additive, optional — blueprints that don't read it are unaffected.
   */
  readonly edge?: boolean;
  /**
   * Decor axis — one piece of decorative art on this section
   * (brik-client-portal#8930). The dispatcher — not the block — wraps the
   * rendered section in `.bp-section-decor` and adds the image, so every block
   * and the fallback get it from one place on both rails; `../section-shell.css`
   * positions it by `placement`. The art is `alt=""` + `aria-hidden` (purely
   * decorative). Omitted → no decor element, so the axis is additive and
   * changes no existing rendering.
   *
   * Additive, optional — blueprints that don't read it are unaffected.
   */
  readonly decor?: BlueprintSectionDecor;
  /**
   * Motion axis — content-specific motion treatment (ADR-039 §Decision 2, #2494).
   * A curated closed union rendered through the shared `BlockContentMotion`
   * dispatcher: `marquee` (LogoWall, #2531) and `count-up` (StatsBar, #2532)
   * render on both rails; `animated-svg` is reserved until #2533. Omitted →
   * `none`.
   *
   * Additive, optional — blueprints that don't read it are unaffected.
   */
  readonly contentMotion?: BlueprintContentMotion;
  /**
   * Logo scale for `logo_wall` (`sm` = today's strip, `lg` = the carded-strip
   * scale, each logo contained in a 250x150 box). Omitted → `sm`. Additive, optional —
   * blueprints that don't read it are unaffected.
   */
  readonly logoSize?: 'sm' | 'lg';
  /**
   * Structure axis — per-section content placement (ADR-039 §Decision 1).
   * `BlueprintDispatcher` applies it over the registry default; unset keeps
   * the block's own default. Read by blocks that declare an `align` prop.
   */
  readonly align?: BlueprintAlign;
  /**
   * Structure axis — per-section item-grid column count (ADR-039 §Decision 1).
   * Applied over the registry default by `BlueprintDispatcher`; read by
   * blocks that declare a `columns` prop (`Features`, `CardGrid`, `TestimonialsCardGrid`).
   */
  readonly columns?: BlueprintColumns;
  /**
   * Structure axis — media-column side (ADR-039 §Decision 1, #3051). Read by
   * blocks that declare a `mediaPosition` prop (`Hero` split, `Narrative`).
   */
  readonly mediaPosition?: BlueprintMediaPosition;
  /**
   * Structure axis — column stacking direction (ADR-039 §Decision 1, #3051).
   * Read by blocks that declare an `orientation` prop (`Hero` split, `Narrative`).
   */
  readonly orientation?: BlueprintOrientation;
  /**
   * Media axis — per-section media (ADR-039 §Media axis). Same shape as the
   * portal's `planMediaSchemaLoose`: `role` is the `BlueprintMedia` the block's
   * `media` prop takes; `ratio` maps to the block's `imageRatio`; `source`
   * (where the asset comes from) is carried for the consumer and not rendered
   * by the dispatcher.
   */
  readonly media?: BlueprintSectionMedia;
  readonly visualNotes: {
    readonly blueprintKey: KnownBlueprintKey | null;
    readonly moodKeywords: readonly string[];
    readonly layoutBlueprint: string;
    readonly imageOpportunity: string | null;
    readonly illustrationOpportunity: string | null;
  } | null;
}

/**
 * Per-client facts the dispatcher passes to every blueprint. Projected
 * from `company_profile` columns by the scaffold task. Required fields
 * are narrow; blueprints may read optional fields via the index signature
 * (for extensibility without modifying this interface every time a new
 * fact appears).
 *
 * The scaffold task MUST validate that every blueprint's `required_facts`
 * (see `blueprint-library.json`) is populated here before emitting the
 * client repo. See docs/adrs/ADR-053-blueprints-astro-package-spec.md §2.4.
 */
export interface ClientFacts {
  readonly brandName: string;
  readonly tagline: string | null;
  readonly valueProposition: string | null;

  readonly services: readonly {
    readonly slug: string;
    readonly displayName: string;
    readonly description?: string | null;
  }[];

  readonly phone: string | null;
  readonly email: string | null;

  readonly address: {
    readonly street: string | null;
    readonly city: string | null;
    readonly state: string | null;
    readonly zip: string | null;
  } | null;

  readonly hours: readonly {
    readonly day: string;
    readonly open: string | null;
    readonly close: string | null;
    readonly closed: boolean;
  }[];

  readonly heroImageUrl: string | null;
  /**
   * Accessible name for `heroImageUrl`. Omitted/empty keeps the hero image
   * decorative (`alt=""`) — the h1 carries the meaning. Set it only when the
   * image itself informs. Additive, optional.
   */
  readonly heroImageAlt?: string | null;
  /**
   * Hero video source for the media axis (`media: 'video' | 'bg-video'`,
   * #2493). Absent/null when the client ships no hero video — the block falls
   * back to `media: 'image'` (or the `data-content-needed` stub). Consumed by
   * the shared `BlockMedia` primitive via `Hero.astro`'s `split` layout.
   *
   * Optional (not `heroImageUrl`'s required-`| null` shape) because it is
   * additive: existing `ClientFacts` literals across the story fixtures predate
   * the media axis and must keep compiling unchanged.
   */
  readonly heroVideoUrl?: string | null;
  /**
   * Poster frame for `heroVideoUrl` — the still shown before playback, with JS
   * off, and under `prefers-reduced-motion` for `bg-video`. Falls back to
   * `heroImageUrl` when absent, so a video always has a still to rest on.
   */
  readonly heroVideoPoster?: string | null;
  readonly logoUrl: string | null;
  readonly logoVariants: Readonly<Record<string, string>>;

  /**
   * Extension escape hatch for blueprint-specific facts that don't
   * warrant promotion to the canonical interface yet. Keys are snake_case
   * matching `required_facts` entries in `blueprint-library.json`.
   */
  readonly [key: string]: unknown;
}

/**
 * Theme mode — light or dark. Mirrors portal `company_profiles.theme_mode`.
 */
export type ResolvedThemeMode = 'light' | 'dark';

/**
 * Atmosphere slug — one of the 7 locked values in
 * `content-system/vocabularies/atmosphere.ts`. Re-stated here as a union
 * so `@brikdesigns/bds/blueprints-astro` is importable without also
 * importing the vocabularies module (keeps the Astro-package import
 * surface narrow).
 *
 * Source of truth: `content-system/vocabularies/atmosphere.ts :: ATMOSPHERE_VALUES`.
 * Keep in sync; a vocabulary test validates this union matches.
 */
export type ResolvedAtmosphere =
  | 'editorial-luxury'
  | 'cinematic-dramatic'
  | 'minimal-clinical'
  | 'warm-soft'
  | 'clean-bright'
  | 'organic-textured'
  | 'none';

/**
 * Navigation archetype slug. Source of truth:
 * `content-system/vocabularies/nav-archetype.ts :: NAV_ARCHETYPE_VALUES`.
 */
export type ResolvedNavArchetype =
  | 'editorial-transparent'
  | 'utility-first'
  | 'service-centric'
  | 'portfolio-minimal'
  | 'calm-flat'
  | 'floating-bar';

/**
 * Footer archetype slug. v0.1 vocabulary ships 3 values.
 * Source of truth (after PR #3): `content-system/vocabularies/footer-archetype.ts`.
 * Locked vocabulary — extend-only after first production use.
 */
export type ResolvedFooterArchetype =
  | 'four_col_directory'
  | 'cta_focused'
  | 'legal_heavy';

/**
 * Resolved theming decisions — the output of the scaffold task's
 * theming resolver (pack default + client override). Every blueprint
 * receives this and may adapt rendering based on atmosphere or theme
 * mode, but does not re-resolve on its own.
 */
export interface ResolvedTheme {
  readonly themeMode: ResolvedThemeMode;
  readonly atmosphere: ResolvedAtmosphere;
  readonly navigationArchetype: ResolvedNavArchetype;
  readonly footerArchetype: ResolvedFooterArchetype;
  /**
   * Page-level smooth wheel-scroll (ADR-039 § B3, #3506). Default off. The site
   * layout reads it and renders `_SmoothScroll.astro` once; no blueprint
   * component reads it. Reduced motion keeps native scrolling.
   */
  readonly smoothScroll?: boolean;
  /**
   * How `<em>` accent words in blueprint headings are styled (brik-client-portal#8926).
   * `italic` (default) — display-family italic. `color` — brand text colour, upright.
   * `both` — italic and brand colour. Page-level: the site layout stamps
   * `data-heading-accent` on a root via `headingAccentAttribute(theme)` for
   * `color`/`both` only; the default stamps nothing. On inverse and brand
   * bands the colour is dropped and the accent falls back to italic.
   */
  readonly headingAccent?: 'italic' | 'color' | 'both';
}

/**
 * The single prop shape every blueprint Astro component accepts.
 * No blueprint-specific props, ever. If a blueprint needs data the
 * `ClientFacts` surface doesn't expose, add the field to `ClientFacts`
 * (via the index signature if not canonical), or extend `ClientFacts`
 * in a MAJOR bump.
 */
export interface BlueprintProps {
  readonly section: BlueprintSection;
  readonly clientFacts: ClientFacts;
  readonly theme: ResolvedTheme;
}
