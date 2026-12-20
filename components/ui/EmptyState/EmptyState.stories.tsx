import type { Meta, StoryObj } from '@storybook/react-vite';
import { EmptyState } from './EmptyState';
import { Button } from '../Button';
import { Image } from '../Image';
import { FileUploader } from '../FileUploader';

/**
 * Placeholder for screens with no data — title, optional description, and a slot.
 * @summary No-data placeholder with optional action
 */
const meta: Meta<typeof EmptyState> = {
  title: 'Containers/empty-state',
  component: EmptyState,
  tags: ['surface-shared'],
  parameters: { layout: 'centered' },
  argTypes: {
    title: { control: 'text', description: 'Heading text.' },
    description: { control: 'text', description: 'Optional supporting text below the title.' },
    media: { control: false, description: 'Optional illustration node above the text (compose a BDS `<Image>`); presence is the show/hide control.' },
    actions: { control: false, description: 'Action slots — one `primary` and one `secondary`, rendered `sm`. A third action is a type error.' },
    children: { control: false, description: 'Optional custom content below the text (replaces the button).' },
  },
};

export default meta;
type Story = StoryObj<typeof EmptyState>;

/* ─── Default — action/description presence are Controls ─────── */

/** @summary Canonical empty state — title, description, action */
export const Default: Story = {
  args: {
    title: 'No projects yet',
    description: 'Create your first project to get started.',
    actions: { primary: <Button>Create Project</Button> },
  },
};

/* ─── Q4 slot compositions ───────────────────────────────────── */

/** @summary With a composed Image illustration above the text */
export const WithMedia: Story = {
  args: {
    media: (
      <Image
        src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNDAgMTYwIj48cmVjdCB3aWR0aD0iMjQwIiBoZWlnaHQ9IjE2MCIgZmlsbD0iI2RmZTNlOCIvPjwvc3ZnPg=="
        alt=""
        ratio="3-2"
        width={240}
      />
    ),
    title: 'No projects yet',
    description: 'Create your first project to get started.',
    actions: { primary: <Button>Create Project</Button> },
  },
};

/** @summary Inline — transparent, borderless, no min-height */
export const Inline: Story = {
  args: {
    title: 'No results found',
    description: 'Try adjusting your search or filters.',
    inline: true,
  },
};

/** @summary Custom children slot — a composed FileUploader affordance */
export const WithCustomContent: Story = {
  args: {
    title: 'Upload your files',
    description: 'Drag and drop or click to browse.',
    children: <FileUploader aria-label="Upload your files" accept=".pdf,.png,.jpg" />,
  },
};

/** @summary EmptyState with one primary and one secondary action */
export const MaxActions: Story = {
  args: {
    title: 'No projects yet',
    description: 'Create your first project or import an existing one.',
    actions: {
      primary: <Button>Create project</Button>,
      secondary: <Button variant="secondary">Import</Button>,
    },
  },
};
