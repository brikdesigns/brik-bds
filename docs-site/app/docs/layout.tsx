import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { source } from '@/lib/source';
import { baseOptions } from '@/lib/layout.shared';
import { withSpaces } from '@/lib/spaces';
import { withCategories } from '@/lib/categories';
import type { ReactNode } from 'react';

// Categories first, so a space's extra folders (Components' `patterns/`)
// are not absorbed into the home folder's last category.
const tree = withSpaces(withCategories(source.pageTree));

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <DocsLayout tree={tree} {...baseOptions}>
      {children}
    </DocsLayout>
  );
}
