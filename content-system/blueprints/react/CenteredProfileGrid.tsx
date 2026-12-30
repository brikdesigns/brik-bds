/**
 * CenteredProfileGrid — a centred grid of team-member cards. Astro twin:
 * `../astro/CenteredProfileGrid.astro`.
 *
 * Section-driven. Each `section.items[]` entry is one member and maps losslessly
 * from brikdesigns `SpeakerProps` (`src/lib/blocks.ts`):
 *   - `title`        = name                       (SpeakerProps.name)
 *   - `role`         = short role label           (SpeakerProps.role)
 *   - `organisation` = affiliation                (SpeakerProps.org)
 *   - `description`  = short bio, empty hides it  (SpeakerProps.bio)
 *   - `imageUrl` + `imageAlt` = avatar            (SpeakerProps.avatar.url / .alt)
 *
 * Desktop columns follow the `columns` prop (2 | 3 | 4, default 4); tablet is two
 * columns and mobile one. The avatar renders only when supplied — no generated
 * fallback.
 *
 * required_facts: []. Section-driven.
 *
 * a11y: h2 + `aria-labelledby`; the members are an unordered list. The avatar's
 * alt is the item's `imageAlt` (empty when omitted — the name beside it is then
 * the accessible name).
 *
 * @summary Centred grid of team-member cards — avatar, name, role, organisation, bio.
 */
import { bdsClass } from '../../../components/utils';
import type { BlueprintColumns, BlueprintProps, KnownBlueprintKey } from '../astro/types';
import { resolveSectionTitles } from '../astro/types';
import { HeadingAccent } from './HeadingAccent';
import '../section-shell.css';
import './CenteredProfileGrid.css';

interface Props extends BlueprintProps {
  /** Rendered as `data-blueprint-key`; supplied by `BlueprintDispatcher`. */
  blueprintKey?: KnownBlueprintKey;
  /** Structure axis (ADR-039): desktop column count. Default 4. */
  columns?: BlueprintColumns;
}

export function CenteredProfileGrid({ section, blueprintKey, columns = 4 }: Props) {
  const titles = resolveSectionTitles(section);
  const titleId = `${section.sectionKey}-title`;

  return (
    <section
      className={bdsClass('bds-blueprint-section', 'bds-profile-grid', `bds-profile-grid--cols-${columns}`)}
      aria-labelledby={titleId}
      data-blueprint-key={blueprintKey}
      data-surface={section.surface}
      data-ambient={section.ambient}
      data-edge={section.edge ? '' : undefined}
    >
      <div className="bds-blueprint-section__container">
        <header className="bds-profile-grid__header">
          {titles.subtitle && <p className="bds-profile-grid__subtitle">{titles.subtitle}</p>}
          <h2 id={titleId} className="bds-profile-grid__title">
            <HeadingAccent text={titles.title ?? 'Our team'} />
          </h2>
          {section.body && <p className="bds-profile-grid__description">{section.body}</p>}
        </header>

        <ul className="bds-profile-grid__list">
          {section.items.map((item, i) => (
            <li key={`${item.title}-${i}`} className="bds-profile-grid__member">
              {item.imageUrl && (
                <img className="bds-profile-grid__avatar" src={item.imageUrl} alt={item.imageAlt ?? ''} loading="lazy" />
              )}
              <h3 className="bds-profile-grid__name">{item.title}</h3>
              {item.role && <p className="bds-profile-grid__role">{item.role}</p>}
              {item.organisation && <p className="bds-profile-grid__organisation">{item.organisation}</p>}
              {item.description && <p className="bds-profile-grid__bio">{item.description}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default CenteredProfileGrid;
