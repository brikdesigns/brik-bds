---
name: storybook-mdx-recipe
description: Load the BDS storybook-mdx-recipe standard before authoring or editing a Storybook MDX page (`components/ui/**/*.mdx`, `stories/`, `content-system/`). Fires on component docs pages, guidance and foundation pages, page sections, callouts, ADR-007 and `lint-storybook-recipe.js`. The rules live in brik-bds/.claude/standards/storybook-mdx-recipe.md; this skill holds none.
triggers:
  - About to create or modify any `*.mdx` file under `components/ui/`, `stories/`, or `content-system/`
  - About to scaffold a new component documentation page
  - About to add an H2 section to an existing component MDX
  - About to add a callout or code block to a component MDX
  - User asks about MDX page structure, `<ComponentLinks>`, `## Variants` vs `export const Variants`, the recipe lint, or what sections are banned
  - User mentions ADR-007, component MDX, page recipe, `lint-storybook-recipe.js`, or the Storybook ↔ docs-site split
last-verified: 2026-12-28
---

# storybook-mdx-recipe — Load the BDS MDX recipe standard

The canonical rules for `components/ui/**/*.mdx` (and other Storybook MDX) in this repo live in `brik-bds/.claude/standards/storybook-mdx-recipe.md`. Read it before authoring or editing MDX pages so the standard loads into context at edit time.

## When to invoke

Auto-invoke (don't wait for the user) when any of:

- A `*.mdx` file under `components/ui/`, `stories/`, or `content-system/` is in the edit path
- A new component documentation page is being scaffolded
- A user prompt mentions ADR-007, the recipe, `<ComponentLinks>`, banned MDX sections, or callout vocabulary

Skip when:

- The edit is a typo fix or one-word wording tweak in body prose
- You already retrieved on this topic in this session and the chunks are still in context
- The work is in a `*.stories.tsx` (use `storybook-story-shape` instead) or a `docs-site/content/docs/**/*.mdx` (use `fumadocs-content-standard` instead)

## How to invoke

Read the whole standard file. It is in this repo, so a search is never needed here:

```text
.claude/standards/storybook-mdx-recipe.md
```

In a session with no brik-bds checkout, fall back to brik-rag. It returns a few chunks, never the whole standard:

```bash
brik-rag query "storybook mdx recipe standard" \
  --workflow-type storybook-mdx-recipe \
  --top-k 5
```

## Lint is the gate

`scripts/lint-storybook-recipe.js --enforce` runs on `.husky/pre-commit` and `.github/workflows/storybook-recipe-check.yml`. A page that violates the recipe fails the lint and blocks merge. The skill is an *author-time* aid — it surfaces the rule before the lint catches it.

## If you get a conflict between the standard and existing content

The standard + the lint are canon. Existing MDX pages that violate them are legacy — flag the inconsistency in your PR description but do not refactor unrelated files in the same PR (surgical-changes rule). ADR-007's migration is complete: every `components/ui/**/*.mdx` page now conforms (`scripts/lint-storybook-recipe.js --enforce` reports zero violations), so the lint guards against new drift rather than tracking a backlog.

## How to update the standard itself

Edit `brik-bds/.claude/standards/storybook-mdx-recipe.md`, bump `last-verified`, then commit — the pre-commit hook auto-ingests changed standards into brik-rag (brik-bds#744). The skill picks up the new content on the next retrieval; no skill file change needed. **If the change is material** (new required section, change in section order, change to acceptance criteria), also amend ADR-007 and update `scripts/lint-storybook-recipe.js`.
