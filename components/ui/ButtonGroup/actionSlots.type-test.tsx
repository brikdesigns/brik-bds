/**
 * Type-level test for the container action slots (brikdesigns/brik-bds#3601).
 *
 * Never executed — `npm run typecheck` (`tsc --noEmit`) compiles it. Each
 * `@ts-expect-error` proves an over-max slot is a type error; if the cap is
 * ever loosened the directive becomes "unused" and typecheck fails. The
 * positive lines prove each allowed shape still compiles.
 */
import { Banner } from '../Banner';
import { Button } from '../Button';
import { Card } from '../Card';
import { Modal } from '../Modal';
import { Sheet } from '../Sheet';
import { EmptyState } from '../EmptyState';
import { DataSection } from '../DataSection';
import { PageHeader } from '../PageHeader';
import { Badge } from '../Badge';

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

      {/* DataSection subtitle — plain text only (#3628) */}
      <DataSection title="ok" subtitle="A one-line description" />
      {/* @ts-expect-error — a status element is not a string subtitle */}
      <DataSection title="bad" subtitle={<Badge>Active</Badge>} />

      {/* PageHeader — max 3 non-destructive (1 primary + 2 secondary) */}
      <PageHeader title="ok" actions={{ primary, secondary: [a, b] }} />
      <PageHeader title="ok" actions={{ primary, secondary: [a, b], destructive }} />
      {/* @ts-expect-error — a fourth non-destructive button is over the page max of 3 */}
      <PageHeader title="bad" actions={{ primary, secondary: [a, b, c] }} />
      {/* @ts-expect-error — a second primary has no slot */}
      <PageHeader title="bad" actions={{ primary: [primary, d] }} />

      {/* Card — max 2 non-destructive (#3618) */}
      <Card layout="stack" title="ok" action={{ primary, secondary: a }} />
      <Card layout="stack" title="ok" action={{ secondary: [a, b] }} />
      <Card layout="stack" title="ok" action={{ primary, destructive }} />
      {/* @ts-expect-error — a third action is over the card max of 2 */}
      <Card layout="stack" title="bad" action={{ secondary: [a, b, c] }} />
      {/* @ts-expect-error — primary + two secondary is over the card max of 2 */}
      <Card layout="stack" title="bad" action={{ primary, secondary: [a, b] }} />
      {/* @ts-expect-error — a bare element is not a slot object */}
      <Card layout="stack" title="bad" action={a} />

      {/* Banner and EmptyState — 1 primary + 1 secondary (#3618) */}
      <Banner title="ok" action={{ primary, secondary: a }} />
      <EmptyState title="ok" actions={{ primary, secondary: a }} />
      {/* @ts-expect-error — a second secondary is over the prompt max of 2 */}
      <Banner title="bad" action={{ primary, secondary: [a, b] }} />
      {/* @ts-expect-error — prompts carry no destructive slot */}
      <EmptyState title="bad" actions={{ primary, destructive }} />

      {/* Sheet and Modal footers — Cancel + 1 primary, destructive uncounted (#3619) */}
      <Sheet isOpen onClose={() => {}} footer={{ primary, secondary: a }} />
      <Sheet isOpen onClose={() => {}} footer={{ primary, secondary: a, destructive }} />
      <Modal isOpen onClose={() => {}} aria-label="x" footer={{ primary, secondary: a, destructive }}>x</Modal>
      {/* @ts-expect-error — a second secondary is a third non-destructive footer action */}
      <Sheet isOpen onClose={() => {}} footer={{ primary, secondary: [a, b] }} />
      {/* @ts-expect-error — a second secondary is a third non-destructive footer action */}
      <Modal isOpen onClose={() => {}} aria-label="x" footer={{ primary, secondary: [a, b] }}>x</Modal>
      {/* @ts-expect-error — a bare element is not a slot object */}
      <Sheet isOpen onClose={() => {}} footer={a} />
    </>
  );
}
