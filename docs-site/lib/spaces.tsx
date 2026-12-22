import type { Folder, Node, Root } from 'fumadocs-core/page-tree';
import { Icon } from '@brikdesigns/bds';

/**
 * Docs spaces (#1455): each space is a Fumadocs root folder, so the sidebar
 * shows only the active space's pages and the sidebar switcher moves between
 * spaces.
 *
 * Spaces are applied to the page tree here rather than by moving folders on
 * disk. Moving `content/docs/<section>/` into a `(space)/` group folder keeps
 * URLs but changes every file path, and those paths are cited from CLAUDE.md,
 * the standards ingested into brik-rag, and the lint scripts. Grouping in code
 * changes neither URLs nor file paths.
 *
 * `folders` are top-level section folders under `content/docs/`, named by URL
 * segment. The first one is the space's home: its index page opens the space
 * and its pages lead the sidebar; the rest follow as collapsible folders.
 *
 * Icons must be in the bundled offline subset (`components/icons.generated.json`)
 * so the sidebar never fetches a glyph from the Iconify CDN.
 */
export interface Space {
  title: string;
  description: string;
  icon: string;
  folders: [string, ...string[]];
}

export const SPACES: Space[] = [
  {
    title: 'Get started',
    description: 'Install BDS, wire the cascade, and learn how the docs are organized.',
    icon: 'ph:rocket',
    folders: ['getting-started'],
  },
  {
    title: 'Foundations',
    description: 'Design tokens: color, typography, spacing, size, border, elevation.',
    icon: 'ph:palette',
    folders: ['foundation'],
  },
  {
    title: 'Motion',
    description: 'Three motion tiers: lightweight CSS, GSAP scroll, premium effects.',
    icon: 'ph:play',
    folders: ['motion'],
  },
  {
    title: 'Components',
    description: 'React building blocks for product apps, the patterns they form, and their hooks.',
    icon: 'ph:plugs-connected',
    folders: ['components', 'patterns', 'react-reference'],
  },
  {
    title: 'Theming',
    description: 'Per-client brand identity: client themes, atmospheres, layout archetypes, blueprints.',
    icon: 'ph:sun',
    folders: ['theming', 'web-elements'],
  },
  {
    title: 'Content system',
    description: 'Industries, voices, brand, compliance, and vocabularies: the content peer to tokens.',
    icon: 'ph:chat',
    folders: ['content-system'],
  },
  {
    title: 'Build standards',
    description: 'Composition layers, page structure, and page archetypes for every Brik page.',
    icon: 'ph:buildings',
    folders: ['build-standards'],
  },
];

/** The URL a space opens on: its home folder's index page. */
export function spaceUrl(space: Space): string {
  return `/docs/${space.folders[0]}`;
}

/** The section a top-level folder holds, read from the first URL inside it. */
function folderSegment(folder: Folder): string | undefined {
  const url = folder.index?.url ?? firstUrl(folder.children);
  return url?.split('/')[2];
}

function firstUrl(nodes: Node[]): string | undefined {
  for (const node of nodes) {
    if (node.type === 'page' && !node.external) return node.url;
    if (node.type === 'folder') {
      const url = node.index?.url ?? firstUrl(node.children);
      if (url) return url;
    }
  }
  return undefined;
}

/**
 * Regroup the top-level section folders of the docs page tree into spaces.
 *
 * Throws at build time when a configured folder is missing or a top-level
 * folder belongs to no space, so a renamed or added section cannot silently
 * drop out of the navigation.
 */
export function withSpaces(tree: Root): Root {
  const folders = new Map<string, Folder>();
  const rest: Node[] = [];
  for (const node of tree.children) {
    const segment = node.type === 'folder' ? folderSegment(node) : undefined;
    if (node.type === 'folder' && segment) folders.set(segment, node);
    else rest.push(node);
  }

  const assigned = new Set(SPACES.flatMap((space) => space.folders));
  const unassigned = [...folders.keys()].filter((segment) => !assigned.has(segment));
  if (unassigned.length > 0) {
    throw new Error(
      `docs spaces: top-level folder(s) ${unassigned.join(', ')} belong to no space — add them to SPACES in lib/spaces.tsx`,
    );
  }

  const spaces = SPACES.map((space): Folder => {
    const [home, ...others] = space.folders.map((segment) => {
      const folder = folders.get(segment);
      if (!folder) {
        throw new Error(`docs spaces: "${space.title}" names folder "${segment}", which has no pages`);
      }
      return folder;
    });
    return {
      ...home,
      $id: `space:${space.folders[0]}`,
      name: space.title,
      description: space.description,
      icon: <Icon icon={space.icon} />,
      root: true,
      children: [...home.children, ...others],
    };
  });

  return { ...tree, children: [...rest, ...spaces] };
}
