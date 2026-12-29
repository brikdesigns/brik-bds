import type { ReactNode } from 'react';
import {
  BLUEPRINT_FIELD_CONTRACTS,
  fieldPaths,
  type BlueprintField,
} from '@brikdesigns/bds/content-system';

/**
 * Server component. Renders one blueprint's Content table from
 * `content-system/blueprints/field-contracts.ts` at build time. The contract
 * owns each field's name, what it renders as and whether it is required, and
 * `npm run verify:astro-stories` fails when it declares a field the block
 * does not read. This page never carries a hand-copied table that can drift.
 */

export interface BlueprintFieldsProps {
  blueprint: keyof typeof BLUEPRINT_FIELD_CONTRACTS;
}

/** Splits `backtick` spans out of contract prose into `<code>` elements. */
function withCode(text: string): ReactNode[] {
  return text
    .split(/(`[^`]+`)/)
    .filter(Boolean)
    .map((part, i) =>
      part.startsWith('`') && part.endsWith('`') ? (
        <code key={i}>{part.slice(1, -1)}</code>
      ) : (
        part
      ),
    );
}

/** A two-path row prints the first path whole and the rest by their last segment. */
function pathLabels(field: BlueprintField): string[] {
  const [first, ...rest] = fieldPaths(field);
  const prefix = first.slice(0, first.lastIndexOf('.') + 1);
  return [first, ...rest.map((path) => (path.startsWith(prefix) ? path.slice(prefix.length) : path))];
}

export function BlueprintFields({ blueprint }: BlueprintFieldsProps) {
  const fields: readonly BlueprintField[] = BLUEPRINT_FIELD_CONTRACTS[blueprint];
  return (
    <table>
      <thead>
        <tr>
          <th>Field</th>
          <th>Renders as</th>
          <th>Required</th>
        </tr>
      </thead>
      <tbody>
        {fields.map((field) => {
          const labels = pathLabels(field);
          return (
            <tr key={labels[0]}>
              <td>
                {labels.map((label, i) => (
                  <span key={label}>
                    {i > 0 && ', '}
                    <code>{label}</code>
                  </span>
                ))}
              </td>
              <td>
                {withCode(field.rendersAs)}
                {field.rails?.length === 1 && field.rails[0] === 'react' && ' (React only)'}
              </td>
              <td>
                {field.required ? 'yes' : 'no'}
                {field.requiredNote && <>, {withCode(field.requiredNote)}</>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
