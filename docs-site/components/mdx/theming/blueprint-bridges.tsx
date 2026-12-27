import {
  INDUSTRY_TAG_TO_SLUG,
  MOOD_TO_PERSONALITY,
  MOOD_TO_VISUAL_STYLE,
} from '@brikdesigns/bds/content-system';

/**
 * Server component. Renders one blueprint bridge as a table, read from
 * `content-system/blueprints/bridges.ts` at build time. The code owns the
 * mapping; this page never carries a hand-copied table that can drift.
 */

export interface BlueprintBridgeProps {
  bridge: 'personality' | 'visual-style' | 'industry';
}

const BRIDGES = {
  personality: {
    from: 'Mood',
    to: 'Personality projection',
    rows: Object.entries(MOOD_TO_PERSONALITY).map(
      ([mood, values]) => [mood, values.join(' · ')] as const,
    ),
  },
  'visual-style': {
    from: 'Mood',
    to: 'Visual Style projection',
    rows: Object.entries(MOOD_TO_VISUAL_STYLE).map(
      ([mood, values]) => [mood, values.join(' · ')] as const,
    ),
  },
  industry: {
    from: 'Industry tag',
    to: 'Pack slug',
    rows: Object.entries(INDUSTRY_TAG_TO_SLUG).map(
      ([tag, slug]) =>
        [tag, slug === 'universal' ? 'sentinel, no pack lookup' : slug] as const,
    ),
  },
} as const;

export function BlueprintBridge({ bridge }: BlueprintBridgeProps) {
  const { from, to, rows } = BRIDGES[bridge];
  return (
    <table>
      <thead>
        <tr>
          <th>{from}</th>
          <th>{to}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([key, value]) => (
          <tr key={key}>
            <td>
              <code>{key}</code>
            </td>
            <td>{value || '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
