/**
 * TierCards — a row of 2-4 tier cards: name, price label, feature list, one
 * action. Astro twin: `../astro/TierCards.astro`.
 *
 * Section-driven. Each `section.items[]` entry is one tier:
 *   - `title`       = tier name
 *   - `stat`        = price label, as display text (e.g. `$49 / month`); the
 *                     author's string, never computed here
 *   - `description` = short tagline, empty hides it
 *   - `features`    = included features, one string per list item
 *   - `href`        = action link; falls back to `section.cta.url`. A tier with
 *                     neither renders without an action.
 *
 * The action label is the section CTA's, shared by every tier. Tier count is
 * `items.length`, clamped to 2-4 desktop columns; tablet is two columns and
 * mobile one.
 *
 * required_facts: []. Section-driven.
 *
 * a11y: h2 + `aria-labelledby`; tiers and features are unordered lists. The
 * action's accessible name is the shared label plus the tier name (visually
 * hidden), so repeated links stay distinguishable.
 *
 * @summary Row of 2-4 tier cards — name, price label, features, one action.
 */
import { bdsClass } from '../../../components/utils';
import { Button } from '../../../components';
import type { BlueprintProps, KnownBlueprintKey } from '../astro/types';
import { resolveSectionTitles } from '../astro/types';
import { HeadingAccent } from './HeadingAccent';
import '../section-shell.css';
import './TierCards.css';

interface Props extends BlueprintProps {
  /** Rendered as `data-blueprint-key`; supplied by `BlueprintDispatcher`. */
  blueprintKey?: KnownBlueprintKey;
}

export function TierCards({ section, blueprintKey }: Props) {
  const titles = resolveSectionTitles(section);
  const titleId = `${section.sectionKey}-title`;
  const cta = section.cta && 'url' in section.cta ? section.cta : null;
  const columns = Math.min(4, Math.max(2, section.items.length));

  return (
    <section
      className={bdsClass('bds-blueprint-section', 'bds-tier-cards', `bds-tier-cards--cols-${columns}`)}
      aria-labelledby={titleId}
      data-blueprint-key={blueprintKey}
      data-surface={section.surface}
      data-ambient={section.ambient}
      data-edge={section.edge ? '' : undefined}
    >
      <div className="bds-blueprint-section__container">
        <header className="bds-tier-cards__header">
          {titles.subtitle && <p className="bds-tier-cards__subtitle">{titles.subtitle}</p>}
          <h2 id={titleId} className="bds-tier-cards__title">
            <HeadingAccent text={titles.title ?? 'Tiers'} />
          </h2>
          {section.body && <p className="bds-tier-cards__description">{section.body}</p>}
        </header>

        <ul className="bds-tier-cards__list">
          {section.items.map((item, i) => {
            const { stat: price, features = [] } = item;
            const href = item.href ?? cta?.url;
            return (
              <li key={`${item.title}-${i}`} className="bds-tier-cards__card">
                <h3 className="bds-tier-cards__name">{item.title}</h3>
                {price && <p className="bds-tier-cards__price">{price}</p>}
                {item.description && <p className="bds-tier-cards__tagline">{item.description}</p>}
                {features.length > 0 && (
                  <ul className="bds-tier-cards__features">
                    {features.map((feature, j) => (
                      <li key={`${feature}-${j}`} className="bds-tier-cards__feature">
                        {feature}
                      </li>
                    ))}
                  </ul>
                )}
                {href && cta && (
                  <Button href={href} variant="primary" size="md">
                    {cta.label}
                    <span className="bds-visually-hidden">: {item.title}</span>
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export default TierCards;
