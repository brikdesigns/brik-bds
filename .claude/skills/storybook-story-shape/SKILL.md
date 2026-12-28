---
name: storybook-story-shape
description: Load the BDS storybook-story-shape standard before authoring or editing a `*.stories.tsx` file. Fires on story exports, story file layout, `argTypes`, `render` functions, play functions, sidebar taxonomy, Storybook MCP tags, ADR-006 and ADR-010. The rules live in brik-bds/.claude/standards/storybook-story-shape.md; this skill holds none.
triggers:
  - About to create or modify any `*.stories.tsx` file under `components/ui/`, `stories/`, or `content-system/blueprints/`
  - About to scaffold a new component story file
  - About to add a story export (`export const Foo: Story = ...`) to an existing file
  - About to add a `render` function to a story (load this first to verify the case is irreducible per ADR-010 Q4)
  - User asks about story shape, story file layout, `Variants` vs `Patterns` vs `Tones`, sidebar taxonomy, or story naming
  - User asks how to add a new variant / state / tone to a component
  - User mentions ADR-006, ADR-007, ADR-010, Storybook MCP, `@summary`, surface tags, or `!manifest`
  - User asks "where should this component live in the sidebar"
last-verified: 2026-12-28
---

# storybook-story-shape — Load the BDS story-shape standard

The canonical rules for `*.stories.tsx` files in this repo live in `brik-bds/.claude/standards/storybook-story-shape.md`. Read it before authoring or editing story files so the standard loads into context at edit time.

## When to invoke

Auto-invoke (don't wait for the user) when any of:

- A `*.stories.tsx` file under `components/ui/`, `stories/`, or `content-system/blueprints/` is in the edit path
- A new component story file is being scaffolded
- A user prompt mentions story shape, sidebar taxonomy, MCP discipline, surface tags, ADR-006, ADR-007, or ADR-010

Skip when:

- The edit is a pure label / arg-value tweak that doesn't change file structure
- You already retrieved on this topic in this session and the chunks are still in context
- The work is in a `*.mdx` docs page (use `storybook-mdx-recipe` instead)
- The work is in `.storybook/preview.tsx` / `main.ts` (use `storybook-toolbar-globals` instead)

## How to invoke

Read the whole standard file. It is in this repo, so a search is never needed here:

```text
.claude/standards/storybook-story-shape.md
```

In a session with no brik-bds checkout, fall back to brik-rag. It returns a few chunks, never the whole standard:

```bash
brik-rag query "storybook story shape standard" \
  --workflow-type storybook-story-shape \
  --top-k 5
```

## If you get a conflict between the standard and existing content

The standard is canon. Existing `*.stories.tsx` files that violate it are legacy (73 grandfathered by [ADR-006 §Migration](../../../docs/adrs/ADR-006-storybook-taxonomy-and-story-shape.md)) — flag the inconsistency in your PR description but do not refactor unrelated files in the same PR. Opportunistic migration of a file you're already touching is fine.

## How to update the standard itself

Edit `brik-bds/.claude/standards/storybook-story-shape.md`, bump `last-verified`, then commit — the pre-commit hook auto-ingests changed standards into brik-rag (brik-bds#744). The skill picks up the new content on the next retrieval; no skill file change needed.
