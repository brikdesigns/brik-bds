import { type HTMLAttributes } from 'react';
import { bdsClass } from '../../utils';
import { Badge } from '../Badge';
import './ColorSwatch.css';

/** `card` for a profile or grid; `compact` for sheets and table rows. */
export type ColorSwatchSize = 'card' | 'compact';

export interface ColorSwatchProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The colour, as a CSS hex string (e.g. `#E35335`). Always printed as text. */
  hex: string;
  /** Colour name, e.g. "Poppy". */
  name: string;
  /** Palette tier label (e.g. "Primary"), shown as a `Badge`. */
  tier?: string;
  /** Pantone reference, printed as text (e.g. "PMS 7625 C"). */
  pantone?: string;
  /** Ordered hex steps of the colour's ramp. Drawn as a thin strip in the `card` size only. */
  ramp?: string[];
  /** `card` (default) — fill, ramp strip, name, tier, hex, Pantone. `compact` — one dense row. */
  size?: ColorSwatchSize;
}

/**
 * ColorSwatch — one palette colour with its name and values.
 * The fill and ramp are decorative (`aria-hidden`); the hex is always text, so
 * colour is never the only carrier of the value.
 *
 * @summary One palette colour with name, tier, hex and Pantone
 * @example
 * <ColorSwatch name="Poppy" hex="#E35335" tier="Primary" pantone="PMS 7625 C" ramp={['#F9D5CC', '#E35335', '#8A2A16']} />
 */
export function ColorSwatch({
  hex,
  name,
  tier,
  pantone,
  ramp,
  size = 'card',
  className,
  ...props
}: ColorSwatchProps) {
  const showRamp = size === 'card' && ramp !== undefined && ramp.length > 0;

  return (
    <div className={bdsClass('bds-color-swatch', `bds-color-swatch--size-${size}`, className)} {...props}>
      <div className="bds-color-swatch__fill" style={{ backgroundColor: hex }} aria-hidden="true" />
      {showRamp && (
        <div className="bds-color-swatch__ramp" aria-hidden="true">
          {ramp.map((step, index) => (
            <span
              key={`${step}-${index}`}
              className="bds-color-swatch__ramp-step"
              style={{ backgroundColor: step }}
            />
          ))}
        </div>
      )}
      <div className="bds-color-swatch__details">
        <span className="bds-color-swatch__name">{name}</span>
        {tier && (
          <Badge tone="neutral" appearance="subtle" size="sm">
            {tier}
          </Badge>
        )}
        <span className="bds-color-swatch__hex">{hex}</span>
        {pantone && <span className="bds-color-swatch__pantone">{pantone}</span>}
      </div>
    </div>
  );
}
