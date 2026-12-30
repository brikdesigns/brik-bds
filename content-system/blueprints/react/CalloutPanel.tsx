/**
 * CalloutPanel — canonical `bds-callout-panel` section primitive (Phase D,
 * brik-bds#581). A section header (subtitle + title + lead) above a
 * plan-callout `Card`, with an OPTIONAL media region composed alongside
 * the card.
 *
 * Per brik-bds#589, the real consumer content shape is just
 * eyebrow + heading + body + a single plan CTA. So the default shape
 * here is the simple single-column callout; the media slot is optional
 * composition — pass any node (e.g. an `<Image>`) to flip to a
 * two-column split.
 *
 * Two ways to drive it, mirroring `../astro/CalloutPanel.astro` (#2352):
 * **composed** (`title` / `panelTitle` / `cta` …) or **dispatched** (a `section`
 * — the block maps `section.*` itself, taking the first item as the plan
 * callout). `BlueprintDispatcher` sends `callout_split` here.
 *
 * Slots used (all match the slot pattern, build-standards/naming-principles.mdx):
 *   bds-callout-panel, __container, __header, __subtitle, __title,
 *   __description, __columns, __illustration, __main, __cta
 *
 * Composed with the shared shell (ADR-021): `bds-blueprint-section` on the root,
 * `bds-blueprint-section__container` on the container.
 *
 * Token pairs (paired family ↔ size — never mix):
 *   subtitle    — --bds-font-family-label + --bds-label-lg (uppercase eyebrow)
 *   title (h2)  — --bds-font-family-heading + clamp(--bds-heading-lg, …, --bds-heading-huge)
 *   description — --bds-font-family-body + --bds-heading-sm (section lead)
 *
 * a11y: `<section>` with `aria-labelledby` → the h2; the plan title is an
 * h3 nested under the section h2; CTA uses `Button` size="md" — DO NOT
 * downgrade to "sm" (white-on-poppy at 14px fails AA per the BDS contrast
 * burndown).
 *
 * @summary Section header + plan-callout card, with an optional media slot.
 */
import { type HTMLAttributes, type ReactNode } from 'react';

import { Button, Card, Stack } from '../../../components';
import { bdsClass } from '../../../components/utils';
import type { BlueprintCta, BlueprintProps } from '../astro/types';
import { isActionCta, resolveSectionTitles } from '../astro/types';
import { HeadingAccent } from './HeadingAccent';
import '../section-shell.css';
import './CalloutPanel.css';

export interface CalloutPanelProps extends HTMLAttributes<HTMLElement> {
  /**
   * Stable section identifier. Drives the `aria-labelledby` id — keep it
   * stable across renders for a given section.
   */
  sectionKey: string;
  /** Section heading text. Renders as `<h2>`. */
  title: string;
  /** Optional uppercase eyebrow above the title. */
  subtitle?: string;
  /** Optional one-line lead paragraph under the title. */
  description?: string;
  /** Plan callout heading. Renders as `<h3>` inside the card. */
  panelTitle: string;
  /** Plan callout body copy. */
  panelDescription?: string;
  /** Plan CTA — link (`url`) or action (`onClick`). */
  cta?: BlueprintCta;
  /**
   * Optional media region rendered beside the callout card (e.g. an
   * `<Image>`). When present the section becomes a two-column split;
   * when omitted the card centers single-column.
   */
  media?: ReactNode;
}

/** Dispatched-mode props: a `BlueprintSection` (the block hardcodes its own marker). */
export type CalloutPanelSectionProps = BlueprintProps;

function CalloutPanelShell({
  sectionKey,
  title,
  subtitle,
  description,
  panelTitle,
  panelDescription,
  cta,
  media,
  className,
  ...rest
}: CalloutPanelProps) {
  const titleId = `${sectionKey}-title`;
  const hasMedia = media != null;

  return (
    <section
      className={bdsClass('bds-blueprint-section', 'bds-callout-panel', className)}
      data-blueprint-key="callout_split"
      data-has-media={hasMedia ? 'true' : 'false'}
      aria-labelledby={titleId}
      {...rest}
    >
      <div className="bds-blueprint-section__container">
        {/* gap="none": the header's three text roles step at two different
            sizes (ADR-023 §3), which a uniform Stack gap cannot express.
            CalloutPanel.css owns the adjacency margins instead. */}
        {(subtitle || title || description) && (
          <Stack as="header" gap="none" className="bds-callout-panel__header">
            {subtitle && (
              <p className="bds-callout-panel__subtitle">{subtitle}</p>
            )}
            <h2 id={titleId} className="bds-callout-panel__title">
              <HeadingAccent text={title} />
            </h2>
            {description && (
              <p className="bds-callout-panel__description">{description}</p>
            )}
          </Stack>
        )}

        <div className="bds-callout-panel__columns">
          {hasMedia && (
            <div className="bds-callout-panel__illustration">{media}</div>
          )}

          <Card
            variant="outlined"
            padding="none"
            className="bds-callout-panel__main"
          >
            <Stack gap="md" style={{ alignItems: 'flex-start' }}>
              <h3 className="bds-callout-panel__title">{panelTitle}</h3>
              {panelDescription && (
                <p className="bds-callout-panel__description">
                  {panelDescription}
                </p>
              )}
              {cta && (
                <Button
                  {...(isActionCta(cta)
                    ? { onClick: cta.onClick }
                    : { href: cta.url })}
                  variant="primary"
                  size="md"
                  className="bds-callout-panel__cta"
                >
                  {cta.label}
                </Button>
              )}
            </Stack>
          </Card>
        </div>
      </div>
    </section>
  );
}

function CalloutPanelFromSection({ section }: CalloutPanelSectionProps) {
  const titles = resolveSectionTitles(section);
  const plan = section.items?.[0];

  return (
    <CalloutPanelShell
      sectionKey={section.sectionKey}
      title={titles.title ?? ''}
      subtitle={titles.subtitle ?? undefined}
      description={section.body ?? undefined}
      panelTitle={plan?.title ?? ''}
      panelDescription={plan?.description ?? undefined}
      cta={section.cta ?? undefined}
      data-surface={section.surface}
      data-ambient={section.ambient}
      data-edge={section.edge ? '' : undefined}
    />
  );
}

export function CalloutPanel(props: CalloutPanelProps | CalloutPanelSectionProps) {
  return 'section' in props ? (
    <CalloutPanelFromSection {...props} />
  ) : (
    <CalloutPanelShell {...props} />
  );
}

export default CalloutPanel;
