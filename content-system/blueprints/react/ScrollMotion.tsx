/**
 * ScrollMotion — the React rail's twin of the Astro `_ScrollMotion` partial
 * (ADR-039 § B2, #3501). Marks the element it renders the way the Astro block
 * marks its own (`bds-scroll-motion` + `data-bds-scroll-motion`) and starts the
 * one shared runtime (`../astro/scroll-motion.ts`) on it, so both rails run the
 * same code and emit the same markup. `ScrollMotion.css` is the single source of
 * the visual.
 *
 * `none` renders a bare wrapper and never loads the runtime's work. Under
 * `prefers-reduced-motion: reduce` the runtime does not start, so the child sits
 * at rest (ADR-039 § B4) — the same state the server renders.
 *
 * @summary Wrapper that drives the `scrollMotion` axis on the React rail through the shared scroll-motion runtime, reduced-motion-gated by construction.
 */
import { type HTMLAttributes, useEffect, useRef } from 'react';

import { bdsClass } from '../../../components/utils';
import type { BlueprintScrollMotion } from '../astro/types';
import { initScrollMotion } from '../astro/scroll-motion';
import './ScrollMotion.css';

export interface ScrollMotionProps extends HTMLAttributes<HTMLDivElement> {
  /** The `scrollMotion` axis value. `none` (default) is a bare wrapper. */
  value?: BlueprintScrollMotion;
}

export function ScrollMotion({ value = 'none', className, children, ...rest }: ScrollMotionProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value === 'none' || !ref.current) return undefined;
    return initScrollMotion(ref.current);
  }, [value]);

  const active = value !== 'none';
  return (
    <div
      ref={ref}
      className={bdsClass(className ?? '', active && 'bds-scroll-motion')}
      data-bds-scroll-motion={active ? value : undefined}
      {...rest}
    >
      {children}
    </div>
  );
}

export default ScrollMotion;
