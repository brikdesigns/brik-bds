/**
 * Hero — canonical `bds-hero` page-hero section primitive (Phase D,
 * brik-bds#583). Consolidates the hero blueprint family into one block
 * with structural-modifier layouts, retiring the per-blueprint
 * `bp-hero-*` classes. See the #583 architecture decision: one props-based
 * primitive + optional composed media slot (the <CalloutPanel>/<Cta>
 * pattern), NOT a Split-primitive inversion.
 *
 * The shared spine is a content column: (breadcrumb) → (eyebrow icon) →
 * eyebrow text → `h1` → lead → CTA. Layouts (structural modifiers, per
 * ADR-008 §3):
 *   interior-minimal  — `bds-hero--layout-interior-minimal`   content column only, no media
 *   split             — `bds-hero--layout-split`              content column + `media` column
 *   with-pricing-card — `bds-hero--layout-with-pricing-card`  interior split; content trail +
 *                        an `aside` media card (image + optional price overlay)
 *   centered          — `bds-hero--layout-centered`           single centred column, no media
 *   statement         — `bds-hero--layout-statement`          left-aligned short headline + one CTA,
 *                        eyebrow with a rule, optional `decoration` column (no media)
 *
 * `media` is an optional composed slot (the split's / pricing-card's second
 * column). In the dispatched path (below) the `split` layout builds the image
 * node itself — or a `data-content-needed` stub when `clientFacts.heroImageUrl`
 * is missing (CI grep on `dist/` blocks publish on the stub); the
 * `HeroSplitImageCardOverlay` adapter builds the pricing-card aside and passes
 * it here.
 *
 * Two ways to drive it, mirroring `../astro/Hero.astro` (#2352): **composed**
 * (`title` / `lead` / `media` …) or **dispatched** (a `section` + `clientFacts`
 * and a `layout` of `split` or `interior-minimal` — the block maps `section.*`
 * itself). `BlueprintDispatcher` sends `hero_split` → `layout="split"` and
 * `hero_interior_minimal` → `layout="interior-minimal"`, with the key as
 * `blueprintKey`. `with-pricing-card` stays composed (its aside is built by the
 * `HeroSplitImageCardOverlay` adapter).
 *
 * `breadcrumb` and `eyebrow` are optional composed nodes (used by
 * `--with-pricing-card`); they render above the eyebrow text when present and
 * are absent for the simpler layouts. `ctaVariant="inverse"` lets the pricing-card
 * variant render its CTA against the service-line-tinted surface.
 * `data-service-line` (a plain attribute forwarded via `...rest`) drives the
 * service-token cascade in `Hero.css`. `data-inverse-scope="card"` (opt-in, same
 * forwarding) is for a hero whose section is a light band and only the media card
 * paints `-inverse`: in dark mode it skips the `-on-dark` content-text flips (text
 * stays `-on-light`) and pins the card's primary CTA to the `-on-dark` fill +
 * grayscale-950 text. Unset, the default hero contract is unchanged (brik-bds#1028).
 *
 * Hero blueprints own the page's singular `h1`.
 *
 * Slots (all pass `scripts/slot-pattern-check.mjs`):
 *   bds-hero, __container, __content, __breadcrumb, __icon, __icon-slot,
 *   __subtitle, __title, __lead, __decoration, __media, __image, __missing, __missing-label,
 *   __media-card, __image-frame, __price, __price-label, __price-value
 *
 * Composed with the shared shell (ADR-021): `bds-blueprint-section` on the root,
 * `bds-blueprint-section__container` on the container, `bds-blueprint-section__missing` on the stub.
 *
 * Token pairs (paired family ↔ size — never mix):
 *   subtitle    — --bds-font-family-label + --bds-label-lg (uppercase eyebrow)
 *   title (h1)  — --bds-font-family-heading + clamp(--bds-heading-xl … --bds-display-sm)
 *                 (overridable as a pair: --bds-hero-title-font-family / -font-size)
 *   lead        — --bds-font-family-body + --bds-heading-sm
 *
 * a11y: `<section>` with `aria-labelledby` → the h1. Eyebrow is prose, not a
 * heading. CTA is a `Button` with a :focus-visible ring.
 *
 * @summary Page hero — content column with an `--interior-minimal` (no media), `--split` (media column), `--with-pricing-card` (content trail + image/price card), `--centered` (single centred column), or `--statement` (left-aligned short headline + one CTA) layout.
 */
import { type HTMLAttributes, type ReactNode } from 'react';

import { Button } from '../../../components';
import type { ButtonVariant } from '../../../components/ui/Button';
import { bdsClass } from '../../../components/utils';
import type {
  BlueprintAlign,
  BlueprintCta,
  BlueprintMediaPosition,
  BlueprintOrientation,
  BlueprintProps,
  BlueprintReveal,
  HeroLayout,
  KnownBlueprintKey,
} from '../astro/types';
import { isActionCta, resolveSectionTitles } from '../astro/types';
import { HeadingAccent } from './HeadingAccent';
import { BlockMedia } from './BlockMedia';
import { BlockReveal } from './BlockReveal';
import { ScrollMotion } from './ScrollMotion';
import '../section-shell.css';
import './Hero.css';

// Declared once in the rails' shared contract module so a layout cannot be
// added to one rail only (#2302); re-exported here so the public
// `import type { HeroLayout } from './Hero'` path is unchanged.
export type { HeroLayout };

// `title` is the headline node here, not the native tooltip attribute.
export interface HeroProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /**
   * Stable section identifier. Drives the `aria-labelledby` id — keep it
   * stable across renders for a given section.
   */
  sectionKey: string;
  /**
   * Hero headline. Renders as the page `<h1>`. A `ReactNode` so inline emphasis
   * (e.g. an `<em>`) can sit inside the heading; the `h1` and its token pair
   * stay the block's, and the emphasis inherits them.
   */
  title: ReactNode;
  /** Optional uppercase eyebrow above the headline. */
  subtitle?: string;
  /** Optional lead paragraph under the headline. */
  lead?: string;
  /** Primary CTA — link (`url`) or action (`onClick`). */
  cta?: BlueprintCta;
  /**
   * `split` = content column + `media` column (the flagship 60/40 hero).
   * `interior-minimal` = content column only, narrower, no media.
   * `with-pricing-card` = interior split; content trail + an `aside` image/price card.
   * `centered` = single centred column, no media; re-scale its h1 with the
   * `--bds-hero-title-font-family` / `-font-size` hooks.
   * `statement` = left-aligned short headline (3–5 words) + one CTA under an
   * eyebrow with a short rule, no media; an optional `decoration` fills a right
   * column from the tablet rung up.
   */
  layout?: HeroLayout;
  /**
   * Content-column placement (structure axis, ADR-039). `left` (default) keeps
   * the content flush-start; `center` centres the eyebrow → h1 → lead → CTA
   * stack. The block writes the enum-bound `bds-hero--align-center` modifier;
   * a consumer never sets alignment CSS.
   */
  align?: BlueprintAlign;
  /**
   * `split` media-column side (structure axis, ADR-039, #3051). `end` (default)
   * keeps the media after the content; `start` places it first from the tablet
   * rung up (with `orientation="vertical"`, at every width). Emits
   * `data-media-position="start"`; DOM order is unchanged. Ignored by the other
   * layouts.
   */
  mediaPosition?: BlueprintMediaPosition;
  /**
   * `split` column stacking (structure axis, ADR-039, #3051). `horizontal`
   * (default) sits content and media side by side from the tablet rung up;
   * `vertical` stacks them at every width. Emits `data-orientation="vertical"`.
   * Ignored by the other layouts.
   */
  orientation?: BlueprintOrientation;
  /**
   * Content-column entrance (motion axis, ADR-039 §Decision 2). `none` (default)
   * keeps the current rendering; `fade` / `rise` reveal the content column as a
   * unit; `stagger` reveals its children (eyebrow → h1 → lead → CTA) in turn; `kinetic` enters the headline line by line.
   * Applied via the shared `BlockReveal` primitive — reduced-motion-gated by
   * construction, so a consumer never writes a `@keyframes`.
   */
  reveal?: BlueprintReveal;
  /**
   * The split / pricing-card layout's media column (e.g. an image node, a
   * `data-content-needed` stub, or the composed price-card `aside`). Ignored
   * when `layout` is `interior-minimal`.
   */
  media?: ReactNode;
  /**
   * The `--statement` layout's optional right-hand column — a single abstract
   * shape or minimal illustration. Rendered in an `aria-hidden` wrapper, so it
   * must be decorative; emits `data-decoration="end"` on the root. Absent, the
   * column is not rendered and the content keeps the full measure. Ignored by
   * the other layouts.
   */
  decoration?: ReactNode;
  /**
   * Optional composed breadcrumb trail rendered at the top of the content
   * column (the `--with-pricing-card` interior-page trail). Absent for the
   * simpler layouts. Pass a `<Breadcrumb>` node.
   */
  breadcrumb?: ReactNode;
  /**
   * Optional composed eyebrow icon node rendered above the eyebrow text —
   * e.g. a `<ServiceTag variant="icon">` or a decorative SVG. Used by
   * `--with-pricing-card`. Wrap decorative art in an `aria-hidden` element.
   */
  eyebrow?: ReactNode;
  /**
   * Button style for the primary CTA. Defaults to `primary`; the
   * `--with-pricing-card` variant passes `inverse` to sit on its
   * service-line-tinted surface.
   */
  ctaVariant?: ButtonVariant;
}

/**
 * Dispatched-mode props: a `BlueprintSection` plus the key's own `layout` /
 * `blueprintKey` (what `BlueprintDispatcher` passes). `align` / `reveal` are not
 * read here — the dispatched path never carried them (the Astro rail reads them
 * from the section; the React adapters did not, and this collapse must not
 * change the markup). `section.mediaPosition` / `section.orientation` ARE read
 * (#3051): they are new, so no existing section carries them and reading them
 * changes no current markup.
 */
export interface HeroSectionProps extends BlueprintProps {
  /** `split` (default) or `interior-minimal`. `with-pricing-card` is composed-only. */
  layout?: Exclude<HeroLayout, 'with-pricing-card'>;
  /** Rendered as `data-blueprint-key` so the scaffold contract can assert on it. */
  blueprintKey?: KnownBlueprintKey;
}

function HeroShell({
  sectionKey,
  title,
  subtitle,
  lead,
  cta,
  layout = 'split',
  align = 'left',
  mediaPosition = 'end',
  orientation = 'horizontal',
  reveal = 'none',
  media,
  decoration,
  breadcrumb,
  eyebrow,
  ctaVariant = 'primary',
  className,
  ...rest
}: HeroProps) {
  const titleId = `${sectionKey}-title`;
  const hasMedia = layout !== 'interior-minimal' && layout !== 'centered' && layout !== 'statement';
  const isSplit = layout === 'split';
  const hasDecoration = layout === 'statement' && decoration != null;

  return (
    <section
      className={bdsClass(
        'bds-blueprint-section',
        'bds-hero',
        `bds-hero--layout-${layout}`,
        align === 'center' && 'bds-hero--align-center',
        className,
      )}
      aria-labelledby={titleId}
      data-decoration={hasDecoration ? 'end' : undefined}
      data-media-position={isSplit && mediaPosition !== 'end' ? mediaPosition : undefined}
      data-orientation={isSplit && orientation !== 'horizontal' ? orientation : undefined}
      {...rest}
    >
      <div className="bds-blueprint-section__container bds-hero__container">
        <BlockReveal reveal={reveal} className="bds-hero__content">
          {breadcrumb && <div className="bds-hero__breadcrumb">{breadcrumb}</div>}
          {eyebrow}
          {subtitle && <p className="bds-hero__subtitle">{subtitle}</p>}
          <h1 id={titleId} className="bds-hero__title">
            {typeof title === 'string' ? <HeadingAccent text={title} /> : title}
          </h1>
          {lead && <p className="bds-hero__lead">{lead}</p>}
          {cta && (
            <Button
              {...(isActionCta(cta) ? { onClick: cta.onClick } : { href: cta.url })}
              variant={ctaVariant}
              size="md"
            >
              {cta.label}
            </Button>
          )}
        </BlockReveal>

        {hasDecoration && (
          <div className="bds-hero__decoration" aria-hidden="true">
            {decoration}
          </div>
        )}

        {hasMedia && media}
      </div>
    </section>
  );
}

function HeroFromSection({ section, clientFacts, layout = 'split', blueprintKey }: HeroSectionProps) {
  const titles = resolveSectionTitles(section);
  const heroImage = clientFacts.heroImageUrl;
  // A stacked (`vertical`) media column spans the full container width, where a
  // portrait 4-5 frame would out-height the viewport; it defaults to 16-9 —
  // same as the Astro rail's `splitMediaRatio`.
  const ratio = section.orientation === 'vertical' ? '16-9' : '4-5';

  // Media axis (ADR-039, #2493): the media column renders through the shared
  // `<BlockMedia>` primitive, class-identical to the Astro rail's `<Media>`.
  // The dispatched path is image-only; `video` / `bg-video` are selected by
  // composing `<Hero media={…}>` directly (the portal generator drives that).
  //
  // Decorative-default alt: the h1 conveys meaning; the hero image is
  // atmospheric. Assistive tech skips it and reads the headline instead.
  // `clientFacts.heroImageAlt` opts in when the image informs.
  const media =
    layout === 'split' ? (
      heroImage ? (
        // `pin-horizontal` and `collage` pin a block's rows or photos, not an image: the hero ignores both, as on the Astro rail.
        <ScrollMotion
          value={section.scrollMotion === 'pin-horizontal' || section.scrollMotion === 'collage' ? 'none' : section.scrollMotion}
          className="bds-hero__media"
        >
          <BlockMedia media="image" src={heroImage} alt={clientFacts.heroImageAlt ?? ''} ratio={ratio} loading="eager" />
        </ScrollMotion>
      ) : (
        <div
          className="bds-blueprint-section__missing bds-hero__missing"
          data-content-needed="hero_image_url"
          role="presentation"
        >
          <p className="bds-blueprint-section__missing-label">Hero image missing for this client.</p>
        </div>
      )
    ) : undefined;

  return (
    <HeroShell
      layout={layout}
      sectionKey={section.sectionKey}
      title={titles.title ?? ''}
      subtitle={titles.subtitle ?? undefined}
      lead={section.body ?? undefined}
      cta={section.cta ?? undefined}
      mediaPosition={section.mediaPosition}
      orientation={section.orientation}
      media={media}
      data-blueprint-key={blueprintKey}
      data-surface={section.surface}
      data-ambient={section.ambient}
      data-edge={section.edge ? '' : undefined}
    />
  );
}

export function Hero(props: HeroProps | HeroSectionProps) {
  return 'section' in props ? <HeroFromSection {...props} /> : <HeroShell {...props} />;
}

export default Hero;
