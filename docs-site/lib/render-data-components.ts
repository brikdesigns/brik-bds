import { isValidElement, type ReactNode } from 'react';
import type { Element as HastElement, ElementContent, Root as HastRoot } from 'hast';
import type { Nodes as MdastNodes } from 'mdast';
import { toMdast } from 'hast-util-to-mdast';
import { gfmToMarkdown } from 'mdast-util-gfm';
import { toMarkdown } from 'mdast-util-to-markdown';
import { remark } from 'remark';
import remarkGfm from 'remark-gfm';
import remarkMdx from 'remark-mdx';

// A data component builds a table or list from BDS data. The processed Markdown
// keeps only its tag, `<BlueprintBridge bridge="personality" />`, so the agent
// surface and brik-rag got the tag and none of the data (brik-llm#5604, #3807).
// This renders each such tag to Markdown in place.
//
// Two kinds are rendered: a page's own components (`export const Settings = …`
// in the MDX) and the shared ones `data-components.ts` marks as data. Every
// other tag (`Callout`, `Cards`, live previews) is left as written.
//
// Props come from the page's compiled content, not from the tag's text. The
// processed text keeps an expression as written (`scale={spaceScale}`) and
// drops the page's imports, so only the compiled page knows its value.

export type DataComponent = (props: Record<string, unknown>) => ReactNode;
type Component = DataComponent;
type Props = Record<string, unknown>;

const FRAGMENT = Symbol.for('react.fragment');

/** The page's exported function components, by name. */
export function pageComponents(exports: Record<string, unknown> | undefined): Map<string, Component> {
  const found = new Map<string, Component>();
  for (const [name, value] of Object.entries(exports ?? {})) {
    if (/^[A-Z]/.test(name) && typeof value === 'function') found.set(name, value as Component);
  }
  return found;
}

/** Walk a React element tree into hast, calling function components on the way. */
function toHast(node: ReactNode): ElementContent[] {
  if (node === null || node === undefined || typeof node === 'boolean') return [];
  if (typeof node === 'string' || typeof node === 'number') {
    return [{ type: 'text', value: String(node) }];
  }
  if (Array.isArray(node)) return node.flatMap(toHast);
  if (!isValidElement(node)) {
    throw new Error(`cannot render ${typeof node} to Markdown`);
  }
  const { children, ...props } = node.props as Record<string, unknown> & { children?: ReactNode };
  if ((node.type as unknown) === FRAGMENT) return toHast(children);
  if (typeof node.type === 'function') {
    return toHast((node.type as Component)(node.props as Record<string, unknown>));
  }
  if (typeof node.type !== 'string') {
    throw new Error('cannot render a non-function component to Markdown');
  }
  const element: HastElement = {
    type: 'element',
    tagName: node.type,
    properties: typeof props.href === 'string' ? { href: props.href } : {},
    children: toHast(children),
  };
  return [element];
}

/** Each element of a data component in `content`, in document order, by name. */
function collectProps(
  node: ReactNode,
  names: ReadonlyMap<unknown, string>,
  found: Map<string, Props[]>,
): void {
  if (Array.isArray(node)) {
    for (const child of node) collectProps(child, names, found);
    return;
  }
  if (!isValidElement(node)) return;
  const props = node.props as Props & { children?: ReactNode };
  const name = names.get(node.type);
  if (name === undefined) {
    collectProps(props.children, names, found);
    return;
  }
  found.set(name, [...(found.get(name) ?? []), props]);
}

/** Each flow tag of a data component in `tree`, in document order, by name. */
function collectTags(
  node: { type: string; name?: string | null; children?: unknown[] },
  components: ReadonlyMap<string, Component>,
  found: Map<string, { start: number; end: number }[]>,
  where: string,
): void {
  if (node.type === 'mdxJsxFlowElement' && node.name && components.has(node.name)) {
    const position = (node as { position?: { start: { offset?: number }; end: { offset?: number } } })
      .position;
    const start = position?.start.offset;
    const end = position?.end.offset;
    if (start === undefined || end === undefined) {
      throw new Error(`${where}: <${node.name}> has no source position, so it cannot be rendered`);
    }
    found.set(node.name, [...(found.get(node.name) ?? []), { start, end }]);
    return;
  }
  for (const child of (node.children ?? []) as (typeof node)[]) {
    collectTags(child, components, found, where);
  }
}

/**
 * Replace each data component tag in `markdown` with its rendered Markdown.
 * Text outside those tags is returned byte for byte.
 *
 * `content` is the page's compiled content (`page.data.body(…)`), which holds
 * each tag's resolved props in the same order as the text. A tag whose props
 * cannot be found there throws, naming `where` and the tag.
 */
export function renderDataComponents(
  markdown: string,
  content: ReactNode,
  components: ReadonlyMap<string, Component>,
  where: string,
): string {
  // Parse only a page that names a data component: some processed pages are
  // not valid MDX (a type such as `<T>` in a table cell), and they carry no tag
  // to render.
  if (![...components.keys()].some((name) => markdown.includes(`<${name}`))) return markdown;

  const tree = remark().use(remarkMdx).use(remarkGfm).parse(markdown);
  const tags = new Map<string, { start: number; end: number }[]>();
  collectTags(tree, components, tags, where);
  if (tags.size === 0) return markdown;

  const names = new Map<unknown, string>();
  for (const [name, component] of components) names.set(component, name);
  const resolved = new Map<string, Props[]>();
  collectProps(content, names, resolved);

  const edits: { start: number; end: number; text: string }[] = [];
  for (const [name, positions] of tags) {
    const props = resolved.get(name) ?? [];
    if (props.length !== positions.length) {
      throw new Error(
        `${where}: <${name}> appears ${positions.length} time(s) in the Markdown but ` +
          `${props.length} time(s) in the compiled page, so its props cannot be resolved`,
      );
    }
    const component = components.get(name) as Component;
    positions.forEach(({ start, end }, index) => {
      const hast: HastRoot = { type: 'root', children: toHast(component(props[index])) };
      const text = toMarkdown(toMdast(hast) as MdastNodes, {
        // No column padding: aligned pipes add hundreds of spaces per row, which
        // an agent reads and brik-rag embeds as noise.
        extensions: [gfmToMarkdown({ tablePipeAlign: false })],
      });
      edits.push({ start, end, text: text.trimEnd() });
    });
  }

  let out = markdown;
  for (const { start, end, text } of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, start) + text + out.slice(end);
  }
  return out;
}
