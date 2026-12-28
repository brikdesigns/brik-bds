import { resolveToken, tidy } from '../../../lib/token-css';

interface SemanticTypographyTableProps {
  title?: string;
  /** Semantic token names without the `--` (e.g. `['heading-tiny', 'heading-sm']`). */
  tokens: string[];
}

/**
 * Each named token at its font size, with the value read from `tokens/*.css`
 * at build time (the default mode, resolved to a literal). A pure server
 * function over a plain table, so the Markdown twin carries the rows too
 * (ADR-052 § 3 item 1).
 */
export function SemanticTypographyTable({ title, tokens }: SemanticTypographyTableProps) {
  return (
    <div className="my-6">
      {title && <h3 className="mb-2 text-base font-semibold">{title}</h3>}
      <table>
        <thead>
          <tr>
            <th>Token</th>
            <th>Sample</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          {tokens.map((name) => (
            <tr key={name}>
              <td>
                <code>{`--bds-${name}`}</code>
              </td>
              <td style={{ fontSize: `var(--bds-${name})`, lineHeight: 1.3 }}>The quick brown fox</td>
              <td>
                <code>{tidy(resolveToken(`--bds-${name}`))}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
