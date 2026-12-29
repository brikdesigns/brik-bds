/**
 * Blueprint field contracts — the fields each wired blueprint key reads, how
 * each one renders, and whether it is required (brik-bds#3810).
 *
 * This is the one owner of those facts. Each blueprint page in the docs site
 * renders its `Content` table from here with `<BlueprintFields blueprint="…"/>`,
 * so no page carries a hand-copied list (ADR-052 §2). "Renders as" lives here
 * and only here; a page never restates it.
 *
 * Two checks keep the list honest:
 *
 *   - `satisfies Record<WiredBlueprintKey, …>` (tsc) — every wired key has a
 *     contract, and no contract names an unwired key.
 *   - A render trace — `scripts/render-astro-blueprints.mjs` dispatches every
 *     canonical fixture with its `section` and `clientFacts` wrapped in a
 *     read-recording Proxy, then fails on any declared field the block never
 *     read (`unreadDeclaredFields`). Fields marked `rails: ['react']` are traced
 *     the same way through the React rail in `field-contracts.test.ts`.
 *
 * Only declared-but-unread fails. A field the block reads but the contract
 * omits is not caught: blocks read chrome (`sectionKey`, `surface`, axis
 * props) that is no Content field. "Required" cannot be traced, so it stays
 * declared. A field read only behind a guard (`section.cta?.url`) needs a
 * fixture that supplies it; enrich the fixture, never drop the field.
 */
import type { WiredBlueprintKey } from './astro/types';

export type BlueprintRail = 'astro' | 'react';

export interface BlueprintField {
  /**
   * Dotted path from the block's props: `section.title`, `section.items[].href`,
   * `section.items[0].title` (only the first item is read), `clientFacts.phone`.
   * Two paths share one row when they render as one thing (an image and its alt).
   */
  readonly path: string | readonly [string, ...string[]];
  /** What the field becomes on the page. Backticks mark code. */
  readonly rendersAs: string;
  readonly required: boolean;
  /** Qualifies the Required cell: `as \`required_facts: phone\``. Backticks mark code. */
  readonly requiredNote?: string;
  /** The rails that read the field. Omitted: both. */
  readonly rails?: readonly BlueprintRail[];
  /**
   * `slot` — a named Astro slot the page composes (`<Fragment slot="…">`), not a
   * prop. A slot is never in `section`, so the trace cannot see it; the render
   * script checks the block's source declares the slot instead.
   */
  readonly source?: 'slot';
}

const SUBTITLE: BlueprintField = { path: 'section.subtitle', rendersAs: 'eyebrow above the headline', required: false };
const TITLE_H2: BlueprintField = { path: 'section.title', rendersAs: '`h2` headline', required: true };
const BODY_LEAD: BlueprintField = { path: 'section.body', rendersAs: 'lead paragraph under the headline', required: false };

/** The common header: eyebrow, `h2` headline, lead paragraph. */
const HEADER = [SUBTITLE, TITLE_H2, BODY_LEAD] as const;

export const BLUEPRINT_FIELD_CONTRACTS = {
  hero_split: [
    { path: 'section.title', rendersAs: '`h1` headline', required: true },
    SUBTITLE,
    { path: 'section.body', rendersAs: 'lead paragraph', required: false },
    { path: 'section.cta', rendersAs: 'one primary button', required: false },
    { path: 'clientFacts.heroImageUrl', rendersAs: 'the media column', required: true, requiredNote: 'as `required_facts: hero_image_url`' },
  ],
  hero_split_image_card_overlay: [
    { path: 'section.title', rendersAs: '`h1` headline', required: true },
    SUBTITLE,
    { path: 'section.body', rendersAs: 'lead paragraph, one to three lines', required: false },
    { path: 'section.cta', rendersAs: 'one inverse button', required: false },
    { path: 'section.breadcrumb', rendersAs: 'the trail above the eyebrow, last crumb marked current', required: false },
    { path: 'section.serviceLine', rendersAs: 'the service-line slug that tints the hero', required: false },
    { path: 'section.iconUrl', rendersAs: 'an eyebrow icon', required: false },
    { path: 'section.priceCard', rendersAs: 'the right-hand card: image, price label, price and its own button', required: true },
  ],
  hero_interior_minimal: [
    { path: 'section.title', rendersAs: '`h1` headline', required: true },
    SUBTITLE,
    { path: 'section.body', rendersAs: 'one-sentence lead', required: false },
    { path: 'section.cta', rendersAs: 'a primary button', required: false, requiredNote: 'leave it null: the spec calls for no call to action' },
  ],
  hero_centered: [
    { path: 'section.title', rendersAs: '`h1` headline', required: true },
    SUBTITLE,
    { path: 'section.body', rendersAs: 'lead paragraph', required: false },
    { path: 'section.cta', rendersAs: 'one primary button', required: false },
  ],
  hero_statement: [
    { path: 'section.title', rendersAs: '`h1` headline, three to five words', required: true },
    { path: 'section.subtitle', rendersAs: 'eyebrow, preceded by a short rule', required: false },
    { path: 'section.body', rendersAs: 'lead paragraph', required: false },
    { path: 'section.cta', rendersAs: 'one primary button', required: false, requiredNote: 'but the layout is built around it' },
    { path: 'decoration', rendersAs: 'a right column holding one abstract shape', required: false, source: 'slot' },
  ],
  two_column_detail: [
    ...HEADER,
    { path: 'section.items[].title', rendersAs: 'item title, an `h3`', required: true },
    { path: 'section.items[].description', rendersAs: 'item description', required: true },
  ],
  card_grid: [
    ...HEADER,
    { path: 'section.items[].title', rendersAs: 'card title, an `h3`', required: true },
    { path: 'section.items[].description', rendersAs: 'card description', required: false },
    { path: ['section.items[].imageUrl', 'section.items[].imageAlt'], rendersAs: '3:2 image at the top of the card', required: false },
    { path: 'section.items[].category', rendersAs: 'category pill; with no image, also a text placeholder in the image area', required: false },
    { path: 'section.items[].hasOptions', rendersAs: 'a "Has Options" badge on the image area', required: false },
    { path: 'section.items[].href', rendersAs: 'a "Learn more" link at the foot of the card', required: false },
  ],
  callout_split: [
    { path: 'section.title', rendersAs: '`h2` section headline', required: true },
    SUBTITLE,
    BODY_LEAD,
    { path: 'section.items[0].title', rendersAs: '`h3` plan name in the card', required: true },
    { path: 'section.items[0].description', rendersAs: 'plan description in the card', required: false },
    { path: 'section.cta', rendersAs: 'primary button in the card, `md` size', required: false },
  ],
  feature_grid: [
    { path: 'section.subtitle', rendersAs: 'uppercase eyebrow above the headline', required: false },
    TITLE_H2,
    { path: 'section.body', rendersAs: 'one-line lead under the headline', required: false },
    { path: 'section.items[].title', rendersAs: 'card title, an `h3`', required: true },
    { path: 'section.items[].description', rendersAs: 'one-sentence card body', required: false },
    { path: 'section.items[].href', rendersAs: 'target of the whole card; `#` when omitted', required: false },
    { path: 'section.items[].imageUrl', rendersAs: 'image at the top of the card', required: false },
    { path: 'section.items[].imageAlt', rendersAs: "the image's `alt`; empty, so decorative, when omitted", required: false },
    { path: 'section.items[].serviceLine', rendersAs: "service line that re-binds the card's brand colour", required: false },
  ],
  features_alternating_split: [
    ...HEADER,
    { path: 'section.items[].title', rendersAs: 'row heading', required: true },
    { path: 'section.items[].description', rendersAs: 'short row description', required: false },
    { path: 'section.items[].href', rendersAs: "the row's link with an arrow; no link is drawn without it", required: false },
    { path: 'section.items[].imageUrl', rendersAs: 'image in the media side, cropped to 4:3', required: false },
    { path: 'section.items[].imageAlt', rendersAs: "the image's `alt`; empty, so decorative, when omitted", required: false },
  ],
  features_bento_asymmetric: [
    ...HEADER,
    { path: 'section.items[0]', rendersAs: 'the featured cell, spanning two rows from 992px', required: true },
    { path: 'section.items[].title', rendersAs: 'cell heading; the descriptor under the figure in a stat cell', required: true },
    { path: 'section.items[].description', rendersAs: 'short cell description', required: false },
    { path: 'section.items[].href', rendersAs: "the cell's link with an arrow", required: false },
    { path: 'section.items[].imageUrl', rendersAs: 'image in the media box, cropped to 4:3', required: false },
    { path: 'section.items[].imageAlt', rendersAs: "the image's `alt`; empty, so decorative, when omitted", required: false },
    { path: 'section.items[].stat', rendersAs: 'headline figure, such as `98%`; makes the item a stat cell', required: false },
  ],
  story_split: [
    SUBTITLE,
    TITLE_H2,
    { path: 'section.body', rendersAs: 'the narrative, as the lead paragraph', required: true },
    { path: 'section.items[0].description', rendersAs: 'the pull-quote text, in a `blockquote`', required: false },
    { path: 'section.items[0].title', rendersAs: 'the attribution, in a `cite`', required: false },
  ],
  stats_bar: [
    { path: 'section.title', rendersAs: 'visually hidden `h2` that names the region; without it the region is labelled "Key stats"', required: false },
    { path: 'section.items[].title', rendersAs: 'the large number or string, such as `12+` or `98%`', required: true },
    { path: 'section.items[].description', rendersAs: 'the caption under the number', required: true },
  ],
  testimonials_featured_large: [
    { path: 'section.title', rendersAs: 'visually hidden `h2` that names the region; falls back to "Featured testimonial"', required: false },
    { path: 'section.items[0].description', rendersAs: 'the quote, in a `blockquote`', required: true },
    { path: 'section.items[0].title', rendersAs: 'the attribution line in a `cite`, written as `name · role · company`', required: true },
    { path: 'section.items[0].videoUrl', rendersAs: 'a user-controlled video player above the quote', required: false },
    { path: 'section.items[0].videoPoster', rendersAs: 'the poster still for the video; falls back to `imageUrl`', required: false },
  ],
  testimonials_card_grid: [
    ...HEADER,
    { path: 'section.items[].description', rendersAs: 'the quote, in italic', required: true },
    { path: 'section.items[].title', rendersAs: 'attribution, written as `name · role · company`: the first part is the name, the rest the muted role line', required: true },
    { path: 'section.items[].rating', rendersAs: '1 to 5 stars above the quote; announced once as "Rated N out of 5"', required: false },
    { path: 'section.items[].avatarUrl', rendersAs: 'author photo beside the name', required: false },
  ],
  process_steps_numbered: [
    ...HEADER,
    { path: 'section.items[].title', rendersAs: 'step title, an `h3`', required: true },
    { path: 'section.items[].description', rendersAs: 'short step description', required: false },
  ],
  speaker_card_grid: [
    ...HEADER,
    { path: 'section.items[].title', rendersAs: "the speaker's name, an `h3`", required: true },
    { path: 'section.items[].description', rendersAs: 'one muted role-and-affiliation line', required: false },
    { path: 'section.items[].imageUrl', rendersAs: 'round headshot', required: false },
    { path: 'section.items[].href', rendersAs: 'links the name to a profile', required: false },
  ],
  ce_credits_list: [
    ...HEADER,
    { path: 'section.items[].title', rendersAs: 'the session name, an `h3`', required: true },
    { path: 'section.items[].href', rendersAs: 'links the session name', required: false },
    { path: 'section.items[].description', rendersAs: 'muted detail line under the name', required: false },
    { path: 'section.items[].stat', rendersAs: 'the credit amount, such as `1.5 CE`, on the trailing edge', required: false },
  ],
  ticket_card: [
    ...HEADER,
    { path: 'section.cta.label', rendersAs: 'the button label, shared by every card', required: false },
    { path: 'section.cta.url', rendersAs: 'the fallback link for a card with no `href`', required: false },
    { path: 'section.items[].title', rendersAs: 'ticket or tier name, an `h3`', required: true },
    { path: 'section.items[].stat', rendersAs: 'the price, as display text', required: false },
    { path: 'section.items[].description', rendersAs: 'what is included', required: false },
    { path: 'section.items[].href', rendersAs: "this card's purchase link", required: false },
  ],
  ticker_strip: [
    { path: 'section.title', rendersAs: 'the strip\'s accessible label; defaults to "Highlights"', required: false },
    { path: 'section.items[].title', rendersAs: 'one scrolling item', required: true },
    { path: 'section.items[].href', rendersAs: 'links the item', required: false },
  ],
  cta_split_contact: [
    TITLE_H2,
    { path: 'section.body', rendersAs: 'supporting paragraph', required: false },
    { path: 'section.cta', rendersAs: 'primary button, `md` size', required: false },
    { path: 'clientFacts.phone', rendersAs: 'a `tel:` link in the right column', required: true, requiredNote: 'as `required_facts: phone`' },
    { path: 'clientFacts.email', rendersAs: 'a `mailto:` link in the right column', required: true, requiredNote: 'as `required_facts: email`' },
  ],
  cta_centered: [
    TITLE_H2,
    { path: 'section.body', rendersAs: 'supporting paragraph', required: false },
    { path: 'section.cta', rendersAs: 'one large primary button', required: false },
  ],
  logo_wall: [
    { path: 'section.title', rendersAs: '`h2` heading above the strip', required: false },
    { path: 'section.description', rendersAs: 'description under the heading', required: false, rails: ['react'] },
    { path: 'section.items[].imageUrl', rendersAs: 'the logo', required: true },
    { path: 'section.items[].imageAlt', rendersAs: "the logo's alt text; falls back to `title`", required: false },
    { path: 'section.items[].title', rendersAs: 'alt text when `imageAlt` is empty', required: true },
    { path: 'section.items[].href', rendersAs: 'links the logo', required: false },
    { path: 'section.items[].external', rendersAs: 'opens the link in a new tab', required: false, rails: ['react'] },
  ],
  centered_profile_grid: [
    ...HEADER,
    { path: 'section.items[].title', rendersAs: "the member's name, an `h3`", required: true },
    { path: 'section.items[].role', rendersAs: 'muted role line', required: false },
    { path: 'section.items[].organisation', rendersAs: 'muted organisation line', required: false },
    { path: 'section.items[].description', rendersAs: 'short bio', required: false },
    { path: ['section.items[].imageUrl', 'section.items[].imageAlt'], rendersAs: 'round avatar', required: false },
  ],
  masonry_gallery: [
    ...HEADER,
    { path: 'section.items[].imageUrl', rendersAs: 'the photo', required: true },
    { path: 'section.items[].imageAlt', rendersAs: "the photo's alt text; falls back to `title`", required: false },
    { path: 'section.items[].title', rendersAs: 'alt text when `imageAlt` is empty', required: true },
    { path: 'section.items[].description', rendersAs: 'caption under the photo', required: false },
  ],
  tier_cards: [
    ...HEADER,
    { path: 'section.cta.label', rendersAs: 'the button label, shared by every card', required: false },
    { path: 'section.cta.url', rendersAs: 'the fallback link for a card with no `href`', required: false },
    { path: 'section.items[].title', rendersAs: 'tier name, an `h3`', required: true },
    { path: 'section.items[].stat', rendersAs: 'the price label, as display text', required: false },
    { path: 'section.items[].description', rendersAs: 'tagline; empty hides it', required: false },
    { path: 'section.items[].features', rendersAs: 'included features, one string per list item', required: false },
    { path: 'section.items[].href', rendersAs: "this card's action link", required: false },
  ],
  collection_index: [
    ...HEADER,
    { path: 'section.items[].title', rendersAs: 'entry title, an `h3`; a link when `href` is set', required: true },
    { path: 'section.items[].description', rendersAs: 'the excerpt', required: false },
    { path: 'section.items[].href', rendersAs: 'the entry URL', required: false },
    { path: 'section.items[].imageUrl', rendersAs: 'card image at a 3:2 ratio', required: false },
    { path: 'section.items[].imageAlt', rendersAs: "the image's `alt`; empty, so decorative, when omitted", required: false },
    { path: 'section.items[].category', rendersAs: 'service-line label above the title', required: false },
  ],
  collection_entry: [
    { path: 'section.subtitle', rendersAs: 'eyebrow above the title', required: false },
    { path: 'section.title', rendersAs: 'the entry title, an `h2`', required: true },
    { path: 'section.body', rendersAs: 'the article text, parsed as below', required: true },
  ],
  faq_accordion_grouped: [
    ...HEADER,
    { path: 'section.items[].title', rendersAs: 'the question, the summary of a disclosure', required: true },
    { path: 'section.items[].description', rendersAs: 'the answer, one paragraph', required: true },
    { path: 'section.items[].group', rendersAs: 'the topic heading the question sits under', required: false },
  ],
} as const satisfies Record<WiredBlueprintKey, readonly BlueprintField[]>;

/** Every path a field declares, as written. */
export function fieldPaths(field: BlueprintField): readonly string[] {
  return typeof field.path === 'string' ? [field.path] : field.path;
}

/** `section.items[0].title` → `section.items[].title`: the trace records any index as `[]`. */
export function normalizeFieldPath(path: string): string {
  return path.replace(/\[\d+\]/g, '[]');
}

/**
 * The declared paths a block never read, for one rail. `traced` holds the
 * normalized paths a render recorded (`section.items[].title`). Slot fields
 * and fields of another rail are skipped: the trace cannot see them.
 */
export function unreadDeclaredFields(
  fields: readonly BlueprintField[],
  traced: ReadonlySet<string>,
  rail: BlueprintRail = 'astro',
): string[] {
  return fields
    .filter((f) => f.source !== 'slot' && (f.rails ?? ['astro', 'react']).includes(rail))
    .flatMap(fieldPaths)
    .filter((p) => !traced.has(normalizeFieldPath(p)));
}

/**
 * Wraps `value` so every property read lands in `seen` as a dotted path from
 * `prefix`. Array indices record as `[]`. Symbol keys and array methods
 * (`map`, `length`) are not fields and are not recorded.
 */
export function traceFieldReads<T>(value: T, prefix: string, seen: Set<string>): T {
  if (value === null || typeof value !== 'object') return value;
  return new Proxy(value as object, {
    get(target, key, receiver) {
      const inner = Reflect.get(target, key, receiver);
      if (typeof key === 'symbol') return inner;
      if (Array.isArray(target)) {
        if (!/^\d+$/.test(key)) return inner;
        seen.add(`${prefix}[]`);
        return traceFieldReads(inner, `${prefix}[]`, seen);
      }
      const path = `${prefix}.${key}`;
      seen.add(path);
      return traceFieldReads(inner, path, seen);
    },
  }) as T;
}
