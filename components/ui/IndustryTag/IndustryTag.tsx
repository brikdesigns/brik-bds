import { type ReactNode } from 'react';
import { Icon } from '../Icon';
import { Tag, type TagProps } from '../Tag';

/** The industries a Brik customer story can be filed under. */
export type Industry = 'smb' | 'dental' | 'real-estate';

/** Canonical icon + label for each industry — consumers never pick either. */
export const industryConfig: Record<Industry, { label: string; icon: string }> = {
  smb: { label: 'SMB', icon: 'ph:storefront' },
  dental: { label: 'Dental', icon: 'ph:tooth' },
  'real-estate': { label: 'Real Estate', icon: 'ph:house' },
};

export const INDUSTRIES = Object.keys(industryConfig) as Industry[];

export interface IndustryTagProps extends Omit<TagProps, 'children' | 'icon' | 'trailingIcon'> {
  /** Which industry to name — sets the canonical icon and label. */
  industry: Industry;
}

/**
 * IndustryTag — a `Tag` that names a customer's industry with one canonical
 * icon and label per industry, so every surface renders it the same way.
 *
 * Composed from `Tag`: `size`, `appearance`, `color` and `density` pass
 * straight through. There is no `icon` or `children` prop — the glyph and
 * label belong to the industry, never the caller. At `size="xs"` the Tag is
 * icon-only, so the label moves to an `aria-label`.
 *
 * @example
 * ```tsx
 * <IndustryTag industry="dental" />
 * <IndustryTag industry="real-estate" appearance="subtle" color="blue" />
 * ```
 *
 * @summary Industry label with its canonical icon
 */
export function IndustryTag({ industry, size = 'md', ...props }: IndustryTagProps): ReactNode {
  const { label, icon } = industryConfig[industry];
  const iconOnly = size === 'xs';

  return (
    <Tag
      size={size}
      icon={<Icon icon={icon} aria-hidden />}
      {...(iconOnly ? { role: 'img', 'aria-label': label } : {})}
      {...props}
    >
      {label}
    </Tag>
  );
}

export default IndustryTag;
