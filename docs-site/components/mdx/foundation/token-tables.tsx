import { rawToken, resolveToken, tidy } from '../../../lib/token-css';

export type TokenRow = {
  /** Full custom-property name, e.g. `--bds-duration-100`. Must be declared in `tokens/*.css`. */
  name: string;
  /** Author-written cells that follow the value columns (use case, layer, …). */
  cells?: string[];
};

export type TokenMode = { label: string; selectors: string[] };

interface TokenValueTableProps {
  rows: TokenRow[];
  /** Header of the value column when there are no `modes`. Default `Value`. */
  valueHeader?: string;
  /** One value column per mode, each resolved under its own selectors. */
  modes?: TokenMode[];
  /** Headers for the author-written `cells`. */
  extraHeaders?: string[];
  /** `raw` shows the value as declared (`var(--bds-color-poppy-500)` as its name), not resolved to a literal. */
  show?: 'resolved' | 'raw';
}

const mono = (text: string) => <code>{text}</code>;

/**
 * A table of token values read from `tokens/*.css` at build time. The token
 * name and every value come from the owner; only the `cells` are written on
 * the page. A pure server function over a plain table, so the Markdown twin
 * carries the same rows (ADR-052 § 3).
 */
export function TokenValueTable({
  rows,
  valueHeader = 'Value',
  modes,
  extraHeaders = [],
  show = 'resolved',
}: TokenValueTableProps) {
  const columns = modes ?? [{ label: valueHeader, selectors: [':root'] }];
  const value = (name: string, selectors: string[]) =>
    show === 'raw' ? rawToken(name, selectors) : tidy(resolveToken(name, selectors));
  return (
    <table>
      <thead>
        <tr>
          <th>Token</th>
          {columns.map((c) => (
            <th key={c.label}>{c.label}</th>
          ))}
          {extraHeaders.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.name}>
            <td>{mono(row.name)}</td>
            {columns.map((c) => (
              <td key={c.label}>{mono(value(row.name, c.selectors))}</td>
            ))}
            {extraHeaders.map((h, i) => (
              <td key={h}>{row.cells?.[i] ?? ''}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
