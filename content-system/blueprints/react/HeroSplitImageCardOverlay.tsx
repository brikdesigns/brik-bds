/**
 * HeroSplitImageCardOverlay — blueprint-key adapter (supported: ADR-037 §2).
 *
 * After brik-bds#1165 the canonical primitive is `<Hero>` (the `bds-hero`
 * section block, `with-pricing-card` layout). This file remains as an adapter
 * so the legacy `hero_split_image_card_overlay` blueprint key keeps
 * dispatching through `BlueprintDispatcher` with the same section-data
 * contract — and so the two brikdesigns.com consumers
 * (`ServiceHeroModal` / `PlanHeroModal`) that import it via
 * `ComponentProps<typeof HeroSplitImageCardOverlay>` keep working unchanged.
 *
 * It maps `section.*` → `<Hero layout="with-pricing-card">` props, composing:
 *   - the breadcrumb trail   → `<Breadcrumb>` (the `breadcrumb` slot)
 *   - the eyebrow icon       → decorative node / raw <img> / `<ServiceTag>`
 *                              (the `eyebrow` slot, precedence per #849/#546)
 *   - the media column       → the `aside` price card (<Frame> image + optional
 *                              price overlay + price CTA), or a
 *                              `data-content-needed` stub when `priceCard` is
 *                              absent (CI grep on `dist/` blocks publish).
 * `serviceLine` is forwarded to `<Hero>` as `data-service-line` to drive the
 * service-token cascade.
 *
 * New consumers should compose `<Hero layout="with-pricing-card" …>` directly.
 * It is the supported dispatch path for its blueprint key, which three
 * published client sites resolve; it is not deprecated (ADR-037 §2).
 *
 * @summary Key adapter — section + priceCard → `<Hero layout="with-pricing-card">`.
 */
import type { MouseEvent, ReactNode } from 'react';

import { Breadcrumb } from '../../../components/ui/Breadcrumb/Breadcrumb';
import { Button } from '../../../components/ui/Button';
import type { FrameRatio } from '../../../components/ui/Frame/Frame';
import { ServiceTag } from '../../../components/ui/ServiceTag/ServiceTag';
import type { BlueprintProps } from '../astro/types';
import { isActionCta, resolveSectionTitles } from '../astro/types';
import { Hero } from './Hero';
import { HeroMediaCard } from './HeroMediaCard';
import { HeroMediaCardImage } from './HeroMediaCardImage';
import { HeroMediaCardPrice } from './HeroMediaCardPrice';

interface Props extends BlueprintProps {
  imageRatio?: FrameRatio;
  /**
   * When false, suppresses the eyebrow icon slot (raw `iconUrl` image or the
   * service-line-driven `<ServiceTag>`) while keeping `serviceLine` driving
   * the hero's `data-service-line` theming. Default true — the tag still renders when
   * the prop is absent. (brik-bds#871)
   */
  showServiceTag?: boolean;
  /**
   * Decorative eyebrow icon as a rendered node — pass an SVG component or a
   * pre-configured `<Image>`. Takes precedence over `iconUrl` and the
   * `serviceLine` `<ServiceTag>`. Rendered inside an `aria-hidden` wrapper so
   * purely-decorative art carries no `img`/`alt` semantics (brik-bds#849).
   * React-only, like `onPriceCtaClick` — Astro blueprints can't pass a node.
   */
  icon?: ReactNode;
  /**
   * Optional handler for the price-card CTA. When provided, the CTA's click is
   * intercepted (`preventDefault` + handler invoked) so consumers can trigger
   * an in-page action — e.g. open a modal — instead of navigating. The
   * `priceCard.cta.url` stays as the rendered `href`, so it remains a working
   * no-JS / SEO fallback (progressive enhancement). Astro-rendered blueprints
   * never receive this prop and keep their plain-anchor behavior. (brik-bds#843)
   */
  onPriceCtaClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  /**
   * Opt-in atmosphere placement forwarded to the hero `<section>` so an
   * `[data-atmosphere]` stylesheet can paint its per-section effect. Unset by
   * default — nothing changes for consumers that don't pass it. (brik-bds#529)
   */
  'data-ambient'?: string;
}

export function HeroSplitImageCardOverlay({
  section,
  imageRatio = 'square',
  showServiceTag = true,
  icon,
  onPriceCtaClick,
  'data-ambient': dataAmbient,
}: Props) {
  const titles = resolveSectionTitles(section);
  const { breadcrumb = [], serviceLine, iconUrl, iconAlt, priceCard } = section;

  const breadcrumbNode =
    breadcrumb.length > 0 ? (
      <Breadcrumb
        items={breadcrumb.map((item) => ({ label: item.label, href: item.href }))}
      />
    ) : undefined;

  /*
   * Eyebrow icon precedence:
   *   1. `icon` (a rendered node) → render inside an `aria-hidden` wrapper —
   *      decorative SVG/Image, no img/alt semantics (brik-bds#849). React-only.
   *   2. `iconUrl` → raw `<img>` (legacy / decorative-image escape hatch, #546).
   *   3. `serviceLine` set → canonical `<ServiceTag>` — the
   *      design-system path.
   *   4. none → no eyebrow.
   * `showServiceTag={false}` suppresses the whole slot while leaving
   * `data-service-line` theming intact (brik-bds#871).
   */
  const eyebrowNode = showServiceTag
    ? icon
      ? (
          <span className="bds-hero__icon-slot" aria-hidden="true">
            {icon}
          </span>
        )
      : iconUrl
        ? (
            <img
              src={iconUrl}
              alt={iconAlt ?? ''}
              className="bds-hero__icon"
              loading="eager"
              decoding="async"
            />
          )
        : serviceLine
          ? (
              <ServiceTag
                category={serviceLine}
                variant="icon"
                size="lg"
                className="bds-hero__icon"
              />
            )
          : undefined
    : undefined;

  const media = priceCard ? (
    <HeroMediaCard>
      <HeroMediaCardImage
        src={priceCard.imageUrl}
        alt={priceCard.imageAlt ?? ''}
        ratio={imageRatio}
      />
      <HeroMediaCardPrice label={priceCard.priceLabel} value={priceCard.price}>
        {priceCard.cta &&
          (isActionCta(priceCard.cta) ? (
            // Action CTA (#941): the config carries its own handler, so
            // render a real <button> — no href, no fallback navigation.
            <Button
              onClick={priceCard.cta.onClick}
              variant="primary"
              size={priceCard.cta.size ?? 'sm'}
            >
              {priceCard.cta.label}
            </Button>
          ) : (
            <Button
              href={priceCard.cta.url}
              variant="primary"
              size={priceCard.cta.size ?? 'sm'}
              onClick={
                onPriceCtaClick
                  ? (event) => {
                      // Progressive enhancement: with JS, suppress the
                      // anchor navigation and hand off to the consumer's
                      // handler (e.g. open a modal). Without JS, the
                      // `href` still navigates. (brik-bds#843)
                      event.preventDefault();
                      onPriceCtaClick(event);
                    }
                  : undefined
              }
            >
              {priceCard.cta.label}
            </Button>
          ))}
      </HeroMediaCardPrice>
    </HeroMediaCard>
  ) : (
    <HeroMediaCard
      ratio={imageRatio}
      missing={{ label: 'Hero image card missing for this page.' }}
    />
  );

  return (
    <Hero
      layout="with-pricing-card"
      sectionKey={section.sectionKey}
      title={titles.title ?? ''}
      subtitle={titles.subtitle ?? undefined}
      lead={section.body ?? undefined}
      cta={section.cta ?? undefined}
      ctaVariant="inverse"
      breadcrumb={breadcrumbNode}
      eyebrow={eyebrowNode}
      media={media}
      data-service-line={serviceLine}
      data-blueprint-key="hero_split_image_card_overlay"
      data-surface={section.surface}
      data-ambient={dataAmbient ?? section.ambient}
      data-edge={section.edge ? '' : undefined}
    />
  );
}

export default HeroSplitImageCardOverlay;
