import { defineConfig } from 'vitest/config';

// Unit tests for the docs site's build-time libraries (`lib/`). Kept out of the
// root vitest projects, which cover the component library; vitest itself comes
// from the root install, which the docs-gate `docssite` job runs first.
export default defineConfig({
  test: {
    include: ['lib/**/*.test.ts'],
    environment: 'node',
  },
});
