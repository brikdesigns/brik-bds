/**
 * Type-level test for the container action slots (brikdesigns/brik-bds#3601).
 *
 * Never executed — `npm run typecheck` (`tsc --noEmit`) compiles it. Each
 * `@ts-expect-error` proves an over-max slot is a type error; if the cap is
 * ever loosened the directive becomes "unused" and typecheck fails. The
 * positive lines prove each allowed shape still compiles.
 */
import { Button } from '../Button';
import { DataSection } from '../DataSection';
import { PageHeader } from '../PageHeader';

const a = <Button variant="secondary">A</Button>;
const b = <Button variant="secondary">B</Button>;
const c = <Button variant="secondary">C</Button>;
const d = <Button variant="secondary">D</Button>;
const primary = <Button variant="primary">Save</Button>;
const destructive = <Button variant="negative">Delete</Button>;
const many = Math.random() > 0.5;

// Not called — only type-checked.
export function actionSlotsTypeTests() {
  return (
    <>
      {/* DataSection — max 2 non-destructive */}
      <DataSection title="ok" actions={{ secondary: [a, b] }} />
      <DataSection title="ok" actions={{ primary, secondary: a }} />
      <DataSection title="ok" actions={{ secondary: a, destructive }} />
      <DataSection title="ok" actions={{ secondary: many ? [a, b] : a }} />
      {/* @ts-expect-error — a third secondary is over the section max of 2 */}
      <DataSection title="bad" actions={{ secondary: [a, b, c] }} />
      {/* @ts-expect-error — primary + two secondary is over the section max of 2 */}
      <DataSection title="bad" actions={{ primary, secondary: [a, b] }} />
      {/* @ts-expect-error — a bare element is not a slot object */}
      <DataSection title="bad" actions={a} />

      {/* PageHeader — max 3 non-destructive (1 primary + 2 secondary) */}
      <PageHeader title="ok" actions={{ primary, secondary: [a, b] }} />
      <PageHeader title="ok" actions={{ primary, secondary: [a, b], destructive }} />
      {/* @ts-expect-error — a fourth non-destructive button is over the page max of 3 */}
      <PageHeader title="bad" actions={{ primary, secondary: [a, b, c] }} />
      {/* @ts-expect-error — a second primary has no slot */}
      <PageHeader title="bad" actions={{ primary: [primary, d] }} />
    </>
  );
}
