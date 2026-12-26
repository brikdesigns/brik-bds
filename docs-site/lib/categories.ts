import type { Folder, Node, Root } from 'fumadocs-core/page-tree';

/**
 * Docs sidebar categories (#3707): a labelled separator in a section's
 * `meta.json` (`"---Action---"`) becomes a collapsible folder holding the
 * pages listed after it, up to the next labelled separator. Pages before the
 * first one stay at the top of the section.
 *
 * This is how the Content System space looks, where categories are real
 * subfolders. Grouping here instead of moving files into subfolders keeps
 * every URL and file path, for the same reason `lib/spaces.tsx` groups in
 * code. Fumadocs opens a folder that holds the current page, so a category
 * starts closed unless the reader is inside it.
 */
export function withCategories(tree: Root): Root {
  return { ...tree, children: tree.children.map(groupNode) };
}

function groupNode(node: Node): Node {
  if (node.type !== 'folder') return node;
  return { ...node, children: groupChildren(node.children, node.$id ?? String(node.name)) };
}

function groupChildren(children: Node[], parentId: string): Node[] {
  const grouped: Node[] = [];
  let category: Folder | undefined;
  for (const child of children.map(groupNode)) {
    if (child.type === 'separator' && child.name) {
      category = {
        type: 'folder',
        $id: `category:${parentId}:${grouped.length}`,
        name: child.name,
        icon: child.icon,
        collapsible: true,
        defaultOpen: false,
        children: [],
      };
      grouped.push(category);
    } else if (category) {
      category.children.push(child);
    } else {
      grouped.push(child);
    }
  }
  return grouped;
}
