/**
 * GalleryMasonry — a three-column masonry photo gallery. Astro twin:
 * `../astro/GalleryMasonry.astro`.
 *
 * Section-driven. Each `section.items[]` entry is one photo:
 *   - `imageUrl`    — the photo (an item without one is skipped)
 *   - `imageAlt`    — alt text; falls back to `title`
 *   - `description` — optional caption; empty renders no `<figcaption>`
 *
 * The section renders 3 to 12 photos: `visibleGalleryItems` drops everything past
 * the twelfth and renders nothing for a set under three, on both rails. Columns
 * are CSS multi-column — 1 on mobile, 2 on tablet, 3 on desktop — and each photo
 * keeps its own aspect ratio.
 *
 * required_facts: []. Section-driven.
 *
 * a11y: h2 + `aria-labelledby`; the photos are an unordered list of figures.
 *
 * @summary Three-column masonry photo gallery — 3 to 12 photos, optional captions.
 */
import { bdsClass } from '../../../components/utils';
import type { BlueprintProps, KnownBlueprintKey } from '../astro/types';
import { resolveSectionTitles, visibleGalleryItems } from '../astro/types';
import { HeadingAccent } from './HeadingAccent';
import '../section-shell.css';
import './GalleryMasonry.css';

interface Props extends BlueprintProps {
  /** Rendered as `data-blueprint-key`; supplied by `BlueprintDispatcher`. */
  blueprintKey?: KnownBlueprintKey;
}

export function GalleryMasonry({ section, blueprintKey }: Props) {
  const titles = resolveSectionTitles(section);
  const titleId = `${section.sectionKey}-title`;
  const items = visibleGalleryItems(section.items.filter((item) => item.imageUrl));

  if (items.length === 0) return null;

  return (
    <section
      className={bdsClass('bds-blueprint-section', 'bds-gallery-masonry')}
      aria-labelledby={titleId}
      data-blueprint-key={blueprintKey}
      data-surface={section.surface}
      data-ambient={section.ambient}
      data-edge={section.edge ? '' : undefined}
    >
      <div className="bds-blueprint-section__container">
        <header className="bds-gallery-masonry__header">
          {titles.subtitle && <p className="bds-gallery-masonry__subtitle">{titles.subtitle}</p>}
          <h2 id={titleId} className="bds-gallery-masonry__title">
            <HeadingAccent text={titles.title ?? 'Gallery'} />
          </h2>
          {section.body && <p className="bds-gallery-masonry__description">{section.body}</p>}
        </header>

        <ul className="bds-gallery-masonry__list">
          {items.map((item, i) => (
            <li key={`${item.title}-${i}`} className="bds-gallery-masonry__item">
              <figure className="bds-gallery-masonry__figure">
                <img
                  className="bds-gallery-masonry__image"
                  src={item.imageUrl}
                  alt={item.imageAlt ?? item.title}
                  loading="lazy"
                />
                {item.description && (
                  <figcaption className="bds-gallery-masonry__caption">{item.description}</figcaption>
                )}
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default GalleryMasonry;
