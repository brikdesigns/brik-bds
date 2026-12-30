/**
 * StatsBar — React twin of the Astro `stats_bar` blueprint
 * (brik-bds#2012, the deferred half of the #2010 parity reconcile).
 *
 * #2010 de-wired `stats_bar` from the Astro `BLUEPRINT_REGISTRY` to
 * restore Astro↔React parity, because the key had no React twin. The
 * component file and its barrel export stayed on disk, so the blueprint
 * dispatched through neither runtime while remaining `is_active: true` in
 * `blueprint-library.json`. This file is the re-wire half: with a twin in
 * place the key returns to both registries and the parity gate stays green.
 *
 * Horizontal row of proof-point stats on an inverse surface. Intentionally
 * dark-surfaced so the bar reads as a weighty proof moment, visually
 * distinct from the adjacent body of the page.
 *
 * Contract: BlueprintProps.
 *   - section.title (optional) — rendered as a visually-hidden label so the
 *     stats region has an accessible name
 *   - section.items[] — REQUIRED shape, each: { title, description }
 *     title = the number/string, description = the caption underneath
 *
 * required_facts: []. Section-driven.
 *
 * content-motion axis (ADR-039 §Decision 2, #2529): `section.contentMotion:
 * count-up` makes each stat number count up into view via the shared
 * `BlockContentMotion` dispatcher; omitted → `none` (static). The first block to
 * adopt `count-up`, as `LogoWall` was for `marquee`.
 *
 * a11y: semantic list (ul/li). `aria-labelledby` when `section.title` is
 * present, `aria-label` fallback when it is not. The numbers are content,
 * not decoration — screen readers read them (the count-up sweep only transiently
 * changes the text, so the final value is what assistive tech announces).
 *
 * @summary Proof-point stat row on an inverse surface.
 */
import { bdsClass } from '../../../components/utils';
import type { BlueprintProps } from '../astro/types';
import { resolveSectionTitles } from '../astro/types';
import { HeadingAccent } from './HeadingAccent';
import { BlockContentMotion } from './BlockContentMotion';
import '../section-shell.css';
import './StatsBar.css';

interface Props extends BlueprintProps {}

export function StatsBar({ section }: Props) {
  const titles = resolveSectionTitles(section);
  const titleId = `${section.sectionKey}-title`;
  const hasHeading = Boolean(titles.title);
  // The content-motion axis (ADR-039 §Decision 2, #2529). `count-up` is the
  // value this block is built for — each stat number counts up into view via the
  // shared `BlockContentMotion` dispatcher, reduced-motion-gated by construction.
  // Omitted → `none` (static), so the axis is additive and changes no rendering.
  const motion = section.contentMotion ?? 'none';

  return (
    <section
      className={bdsClass('bds-blueprint-section', 'bds-stats-bar')}
      aria-labelledby={hasHeading ? titleId : undefined}
      aria-label={hasHeading ? undefined : 'Key stats'}
      data-blueprint-key="stats_bar"
      data-surface={section.surface}
      data-ambient={section.ambient}
      data-edge={section.edge ? '' : undefined}
    >
      {/* No family `__container` — the shell's centred band (ADR-021) is all
          this bar needs; the Astro twin's `bp-*__container` only re-declared
          the same max-width/inset. */}
      <div className="bds-blueprint-section__container">
        {hasHeading && (
          <h2 id={titleId} className="bds-visually-hidden">
            <HeadingAccent text={titles.title ?? ''} />
          </h2>
        )}

        <ul className="bds-stats-bar__list" role="list">
          {section.items.map((item) => (
            <li key={item.title} className="bds-stats-bar__item">
              <span className="bds-stats-bar__value">
                <BlockContentMotion contentMotion={motion}>{item.title}</BlockContentMotion>
              </span>
              <span className="bds-stats-bar__label">{item.description}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default StatsBar;
