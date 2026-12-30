/**
 * Features — canonical `bds-features` feature-grid section primitive
 * (Phase D, brik-bds#1197). Consolidates the features blueprint family,
 * retiring the legacy `bp-features-branded-dark` class — whose
 * `--branded-dark` descriptor is banned by ADR-008 §3 (`--dark` = theme,
 * `--branded` = appearance) and whose `3col` count belonged in CSS, never
 * the class name.
 *
 * `features` was a single-member family, so the feature grid is the unmodified
 * block (ADR-008 §3 — a modifier needs a sibling layout to contrast against).
 * `layout="alternating-split"` (#3189) is that sibling: rows of text + media
 * under `bds-features--alternating-split`; `layout="bento"` (#3188) is the
 * asymmetric card grid under `bds-features--bento`. Column count is a responsive CSS concern
 * (1 → 2 → 3), not a class token. The dark surface is a themeable default
 * via the `--bds-features-background` Tier-4 hook (fallback `--bds-page-inverse`), not a
 * name — the same "surface is a default, not a class" move ADR-008 applied to
 * `bds-cta`.
 *
 * The spine is an optional section header (eyebrow → `h2` → lead) above a
 * `<ul role="list">` grid of feature cards. Each card is a linked `<Card>`
 * with a media area (image, a `<ServiceTag>` icon fallback, or a blank brand
 * block), an `h3` title, an optional description, and a "Learn more" CTA.
 *
 * ## Service-line scope binding
 *
 * Each card emits `data-service-line={item.serviceLine}` to re-bind
 * `--bds-background-brand-primary` for that subtree. BDS ships the pattern, not
 * the values: the consumer defines the `[data-service-line='X']` cascade rules in
 * its own globals.css. Without them, every card resolves to the global brand
 * color (three identical cards — a missing-cascade bug on the consumer side,
 * not a renderer bug). Storybook demonstrates the pattern via a stories-only
 * cascade block.
 *
 * Slots (all pass `scripts/slot-pattern-check.mjs`):
 *   bds-features, __container, __header, __subtitle, __title, __lead, __grid,
 *   __item, __card, __card-link, __media, __image, __image-fallback,
 *   __content, __description, __cta, __cta-arrow
 *
 * Composed with the shared shell (ADR-021): `bds-blueprint-section` on the root,
 * `bds-blueprint-section__container` on the container.
 *
 * Two ways to drive it, mirroring `../astro/Features.astro` (#2352): **composed**
 * (`title` / `body` / `items`) or **dispatched** (a `section` — the block maps
 * `section.*` itself). `BlueprintDispatcher` sends `feature_grid` here.
 *
 * a11y: section uses `h2` + aria-labelledby; cards are a `<ul role="list">`;
 * card title is an `h3`. Card title uses `--bds-font-weight-bold` + 18px and the
 * description 16px regular to clear AA on saturated brand backgrounds (BDS
 * contrast burndown #40 — full resolution requires brand-color adjustment,
 * tracked separately).
 *
 * @summary Feature grid — optional header above a responsive grid of brand-colored, audience-scoped feature cards on a dark default surface.
 */
import { type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';

import { Card, ServiceTag, Stack, type ServiceLine } from '../../../components';
import { bdsClass } from '../../../components/utils';
import type {
  BlueprintAlign,
  BlueprintColumns,
  BlueprintContentMotion,
  BlueprintMediaPosition,
  BlueprintProps,
  BlueprintScrollMotion,
  FeaturesLayout,
  KnownBlueprintKey,
} from '../astro/types';
import { resolveSectionTitles } from '../astro/types';
import { HeadingAccent } from './HeadingAccent';
import { BlockContentMotion } from './BlockContentMotion';
import { ScrollMotion } from './ScrollMotion';
import '../section-shell.css';
import './Features.css';

/** A single feature card. */
export interface FeatureItem {
  /** Card title. Rendered as `h3`. */
  title: string;
  /** Optional one-to-two-line card description. */
  description?: string;
  /** CTA link target. Defaults to `#`. */
  href?: string;
  /** CTA affordance label. Defaults to `Learn more`. */
  ctaLabel?: string;
  /** Optional top illustration. Omitted → a `ServiceTag` icon or blank block. */
  imageUrl?: string;
  /** Alt text for `imageUrl`. Empty (decorative) when omitted. */
  imageAlt?: string;
  /** `bento` stat cell headline figure (e.g. `98%`); `title` becomes its descriptor. */
  stat?: string;
  /**
   * Lottie source for the `contentMotion: animated-svg` axis (#2533) — a URL to
   * fetch, or parsed Lottie JSON (mirrors `AnimatedIcon`'s `src`). When the
   * section sets `animated-svg` and this is present, the card's icon animates via
   * `AnimatedIcon` (React rail only); the static `imageUrl`/fallback is the
   * reduced-motion / no-JS / Astro-rail state. The portal-driven section contract
   * (`astro/types.ts`) narrows this to a URL string.
   */
  animationUrl?: string | object;
  /**
   * Service-line slug emitted as `data-service-line` for per-card brand-color
   * scope binding, and used for the `ServiceTag` icon fallback when no `imageUrl`.
   */
  serviceLine?: ServiceLine;
}

export interface FeaturesProps extends HTMLAttributes<HTMLElement> {
  /**
   * Stable section identifier. Drives the `aria-labelledby` id and card keys
   * — keep it stable across renders for a given section.
   */
  sectionKey: string;
  /** Optional section heading. Renders as `<h2>`. */
  title?: string;
  /** Optional uppercase eyebrow above the heading. */
  subtitle?: string;
  /** Optional lead paragraph under the heading. */
  body?: string;
  /** The feature cards. Typically 3; the grid wraps to a second row beyond. */
  items: FeatureItem[];
  /**
   * Section-header placement (structure axis, ADR-039). `center` (default) or
   * `left`; emits the enum-bound `bds-features--align-left` modifier. The card
   * grid is unaffected — this aligns the eyebrow/title/lead header only.
   */
  align?: BlueprintAlign;
  /**
   * Grid column count at the widest breakpoint (structure axis, ADR-039).
   * Omitted → the responsive default ramp (1 → 2 → 3). Set → the enum-bound
   * `bds-features--cols-*` modifier caps the large-screen column count; the
   * mobile/tablet ramp is preserved.
   */
  columns?: BlueprintColumns;
  /**
   * Content-motion axis (ADR-039 §Decision 2, #2533). `animated-svg` upgrades
   * each card's icon to an animated Lottie via `AnimatedIcon` (from
   * `items[].animationUrl`) through the shared `BlockContentMotion` dispatch,
   * reduced-motion-gated by construction. This is the **React rail only** — the
   * Astro twin renders the static `imageUrl` poster. Omitted → `none` (static),
   * so the axis is additive and changes no existing rendering.
   */
  contentMotion?: BlueprintContentMotion;
  /**
   * Structure axis (ADR-039, #3189). `grid` (default) is the card grid;
   * `alternating-split` renders one row per item — text side and media side —
   * with the sides swapped on even rows from the tablet rung up, and emits the
   * enum-bound `bds-features--alternating-split` modifier. Rows read the item's
   * `title`, `description`, `href` (an optional link) and `imageUrl`; an item
   * with no image renders the missing-media placeholder. The Astro twin
   * dispatches this layout as `features_alternating_split`.
   */
  layout?: FeaturesLayout;
  /**
   * `alternating-split` media-side start (structure axis, ADR-039). `end`
   * (default) puts the first row's media after its text; `start` puts it first.
   * Written as `data-media-position`, only for `start`. DOM order never changes.
   * Ignored by the `grid` layout.
   */
  mediaPosition?: BlueprintMediaPosition;
  /**
   * Motion axis (ADR-039 § B1, #8931). `pin-horizontal` on `alternating-split`
   * pins the section and slides its rows sideways as full-viewport panels, from
   * the tablet rung up, through the shared scroll-motion runtime. At rest
   * (reduced motion, no JavaScript, phones) the rows read as the plain split.
   * Every other value, and every other layout, renders unchanged. Twin of the
   * Astro block's `section.scrollMotion`.
   */
  scrollMotion?: BlueprintScrollMotion;
}

/**
 * Dispatched-mode props: a `BlueprintSection` plus the key rendered as the
 * marker. `align` / `columns` / `contentMotion` / `layout` / `mediaPosition` are not read here — the
 * dispatched path never carried them (the Astro rail reads them from the
 * section; the React adapter did not, and this collapse must not change markup).
 */
export interface FeaturesSectionProps extends BlueprintProps {
  /** Rendered as `data-blueprint-key`; defaults to `feature_grid`. */
  blueprintKey?: KnownBlueprintKey;
}

function FeaturesShell({
  sectionKey,
  title,
  subtitle,
  body,
  items,
  align = 'center',
  columns,
  contentMotion = 'none',
  layout = 'grid',
  mediaPosition = 'end',
  scrollMotion = 'none',
  className,
  ...rest
}: FeaturesProps) {
  const titleId = `${sectionKey}-title`;
  const hasHeader = Boolean(title || subtitle || body);
  const isSplit = layout === 'alternating-split';
  const isBento = layout === 'bento';
  // `pin-horizontal` (#8931): the split rows become a pinned sideways track. No
  // wrapper when the pin is off, so every other render keeps its markup.
  const pinOn = isSplit && scrollMotion === 'pin-horizontal';
  const wrapPin = (list: ReactNode) =>
    pinOn ? (
      <ScrollMotion
        value="pin-horizontal"
        className="bds-features__pin"
        style={{ ['--bds-features-pin-count' as string]: items.length } as CSSProperties}
      >
        {list}
      </ScrollMotion>
    ) : (
      list
    );

  return (
    <section
      className={bdsClass(
        'bds-blueprint-section',
        'bds-features',
        align === 'left' && 'bds-features--align-left',
        isSplit && 'bds-features--alternating-split',
        isBento && 'bds-features--bento',
        pinOn && 'bds-features--pin',
        !isSplit && !isBento && columns && `bds-features--cols-${columns}`,
        className,
      )}
      data-blueprint-key={
        isSplit ? 'features_alternating_split' : isBento ? 'features_bento_asymmetric' : 'feature_grid'
      }
      data-media-position={isSplit && mediaPosition !== 'end' ? mediaPosition : undefined}
      aria-labelledby={title ? titleId : undefined}
      {...rest}
    >
      <div className="bds-blueprint-section__container">
        {/* gap="none": the header's three text roles step at two different
            sizes (ADR-023 §3), which a uniform Stack gap cannot express.
            Features.css owns the adjacency margins instead. */}
        {hasHeader && (
          <Stack as="header" gap="none" className="bds-features__header">
            {subtitle && <p className="bds-features__subtitle">{subtitle}</p>}
            {title && (
              <h2 id={titleId} className="bds-features__title">
                <HeadingAccent text={title} />
              </h2>
            )}
            {body && <p className="bds-features__lead">{body}</p>}
          </Stack>
        )}

        {wrapPin(<ul className="bds-features__grid" role="list">
          {items.map((item, idx) => {
            if (isBento) {
              const figure = item.stat;
              const cellClass = bdsClass(
                'bds-features__item',
                idx === 0 && 'bds-features__item--featured',
                Boolean(figure) && 'bds-features__item--stat',
              );
              return (
                <li key={`${sectionKey}-${idx}`} className={cellClass}>
                  {figure ? (
                    <p className="bds-features__stat">{figure}</p>
                  ) : (
                    <div className="bds-features__media">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.imageAlt ?? ''}
                          className="bds-features__image"
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <div
                          className="bds-blueprint-section__missing"
                          data-content-needed="feature_image_url"
                          role="presentation"
                        >
                          <p className="bds-blueprint-section__missing-label">
                            Feature image missing for this client.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="bds-features__content">
                    <h3 className="bds-features__title">{item.title}</h3>
                    {item.description && (
                      <p className="bds-features__description">{item.description}</p>
                    )}
                    {item.href && (
                      <a className="bds-features__cta" href={item.href}>
                        {item.ctaLabel ?? 'Learn more'}
                        <span aria-hidden="true" className="bds-features__cta-arrow">
                          →
                        </span>
                      </a>
                    )}
                  </div>
                </li>
              );
            }
            if (isSplit) {
              return (
                <li
                  key={`${sectionKey}-${idx}`}
                  className="bds-features__item"
                  data-bds-scroll-motion-panel={pinOn ? '' : undefined}
                >
                  <div className="bds-features__content">
                    <h3 className="bds-features__title">{item.title}</h3>
                    {item.description && (
                      <p className="bds-features__description">{item.description}</p>
                    )}
                    {item.href && (
                      <a className="bds-features__cta" href={item.href}>
                        {item.ctaLabel ?? 'Learn more'}
                        <span aria-hidden="true" className="bds-features__cta-arrow">
                          →
                        </span>
                      </a>
                    )}
                  </div>
                  <div className="bds-features__media">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.imageAlt ?? ''}
                        className="bds-features__image"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div
                        className="bds-blueprint-section__missing"
                        data-content-needed="feature_image_url"
                        role="presentation"
                      >
                        <p className="bds-blueprint-section__missing-label">
                          Feature image missing for this client.
                        </p>
                      </div>
                    )}
                  </div>
                </li>
              );
            }
            const serviceLine = item.serviceLine ?? null;
            // The static icon: image → ServiceTag → blank. It is ALSO the
            // `animated-svg` fallback — the reduced-motion / no-src / Astro-rail
            // state (#2533), so it is authored once and reused by the dispatch.
            const staticMedia = item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt={item.imageAlt ?? ''}
                className="bds-features__image"
                loading="lazy"
                decoding="async"
              />
            ) : serviceLine ? (
              <span className="bds-features__image-fallback" aria-hidden="true">
                <ServiceTag
                  category={serviceLine}
                  variant="icon"
                  size="lg"
                  serviceName={item.title}
                />
              </span>
            ) : (
              <span
                className="bds-features__image-fallback bds-features__image-fallback--blank"
                aria-hidden="true"
              />
            );
            return (
              <li key={`${sectionKey}-${idx}`} className="bds-features__item">
                <Card
                  variant="outlined"
                  padding="none"
                  className="bds-features__card"
                  data-service-line={serviceLine ?? undefined}
                >
                  <a
                    className="bds-features__card-link"
                    href={item.href ?? '#'}
                  >
                    <div className="bds-features__media">
                      {/* content-motion axis (#2533): `animated-svg` upgrades the
                          icon to a Lottie via the shared dispatch when the item
                          carries an `animationUrl`; else the static icon renders
                          (also the reduced-motion / no-JS / Astro-rail state). */}
                      {contentMotion === 'animated-svg' ? (
                        <BlockContentMotion
                          contentMotion="animated-svg"
                          animatedIcon={
                            item.animationUrl
                              ? {
                                  src: item.animationUrl,
                                  size: 96,
                                  label: item.imageAlt || item.title,
                                }
                              : undefined
                          }
                        >
                          {staticMedia}
                        </BlockContentMotion>
                      ) : (
                        staticMedia
                      )}
                    </div>

                    <div className="bds-features__content">
                      <h3 className="bds-features__title">{item.title}</h3>
                      {item.description && (
                        <p className="bds-features__description">
                          {item.description}
                        </p>
                      )}
                      <span className="bds-features__cta">
                        {item.ctaLabel ?? 'Learn more'}
                        <span
                          aria-hidden="true"
                          className="bds-features__cta-arrow"
                        >
                          →
                        </span>
                      </span>
                    </div>
                  </a>
                </Card>
              </li>
            );
          })}
        </ul>)}
      </div>
    </section>
  );
}

function FeaturesFromSection({ section, blueprintKey }: FeaturesSectionProps) {
  const titles = resolveSectionTitles(section);
  const items: FeatureItem[] = section.items.map((item) => ({
    title: item.title,
    description: item.description ?? undefined,
    href: item.href ?? undefined,
    imageUrl: item.imageUrl ?? undefined,
    imageAlt: item.imageAlt ?? undefined,
    // here so the card emits one consistent `data-service-line`.
    serviceLine: (item.serviceLine ?? undefined) as ServiceLine | undefined,
  }));

  return (
    <FeaturesShell
      sectionKey={section.sectionKey}
      title={titles.title ?? undefined}
      subtitle={titles.subtitle ?? undefined}
      body={section.body ?? undefined}
      items={items}
      data-blueprint-key={blueprintKey ?? 'feature_grid'}
      data-surface={section.surface}
      data-ambient={section.ambient}
      data-edge={section.edge ? '' : undefined}
    />
  );
}

export function Features(props: FeaturesProps | FeaturesSectionProps) {
  return 'section' in props ? <FeaturesFromSection {...props} /> : <FeaturesShell {...props} />;
}

export default Features;
