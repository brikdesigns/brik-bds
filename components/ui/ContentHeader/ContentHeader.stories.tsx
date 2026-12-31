import type { Meta, StoryObj } from '@storybook/react-vite';
import { ContentHeader } from './ContentHeader';
import { DataSection } from '../DataSection';
import { Field } from '../Field';
import { FieldGrid } from '../FieldGrid';
import { Button } from '../Button';
import { Page, PageContent } from '../Page';
import type { SectionActions } from '../ButtonGroup';

const meta: Meta<typeof ContentHeader> = {
  title: 'Containers/content-header',
  component: ContentHeader,
  tags: ['surface-product'],
  parameters: { layout: 'padded' },
  argTypes: {
    title: { control: 'text', description: 'Header title — renders as a heading (default `<h2>`).' },
    subtitle: { control: 'text', description: 'Optional secondary line below the title.' },
    actions: {
      control: false,
      description: 'Action slots (`SectionActions`) rendered flush-right of the title row: max 2 (two secondary, or primary + secondary), size sm. A destructive action goes in the ⋯ overflow Menu and is not counted. They apply to every section below the header.',
    },
    titleAs: {
      control: 'select',
      options: ['h2', 'h3'],
      description: 'Heading element for the title. `h3` only when nested under an existing `<h2>`.',
    },
  },
};

export default meta;
type Story = StoryObj<typeof ContentHeader>;

const Frame = ({ children }: { children: React.ReactNode }) => (
  <div style={{ maxWidth: '880px', padding: 'var(--bds-padding-lg)', background: 'var(--bds-surface-primary)' }}>
    {children}
  </div>
);

const previewActions: SectionActions = {
  secondary: [<Button key="preview" size="sm" variant="secondary">Preview Brand Guidelines</Button>],
};

/**
 * Canonical body header: title, subtitle, and an action that applies to
 * every section below it.
 *
 * @summary Page-body header over a run of data sections
 */
export const Default: Story = {
  args: {
    title: 'Branding',
    subtitle: 'Voice, visual identity, and guidelines for this company.',
    titleAs: 'h2',
  },
  render: (args) => (
    <Frame>
      <ContentHeader {...args} actions={previewActions} />
    </Frame>
  ),
};

/**
 * Header directly inside `PageContent`, above two `DataSection`s that take
 * `titleAs="h3"`. The title steps up to `--bds-heading-md`; the first section
 * draws no top rule, the divider only appears between the sections.
 *
 * @summary ContentHeader over two h3 DataSections
 */
export const WithSections: Story = {
  render: () => (
    <Page>
      <PageContent>
        <ContentHeader title="Branding" actions={previewActions} />
        <DataSection title="Brand Health" titleAs="h3">
          <FieldGrid columns={2}>
            <Field label="Logo">Complete</Field>
            <Field label="Palette">Complete</Field>
            <Field label="Typography">Needs review</Field>
            <Field label="Voice">Complete</Field>
          </FieldGrid>
        </DataSection>
        <DataSection title="Brand Voice" titleAs="h3">
          <FieldGrid columns={2}>
            <Field label="Tone">Confident, direct</Field>
            <Field label="Approved CTA">Book a consultation</Field>
          </FieldGrid>
        </DataSection>
      </PageContent>
    </Page>
  ),
};

/**
 * Title only — omit `subtitle` and `actions` and the row collapses to the
 * heading.
 *
 * @summary Title-only header
 */
export const TitleOnly: Story = {
  args: { title: 'Branding' },
  render: (args) => (
    <Frame>
      <ContentHeader {...args} />
    </Frame>
  ),
};
