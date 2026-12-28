---
name: storybook-toolbar-globals
description: Load the BDS storybook-toolbar-globals standard before editing `.storybook/preview.tsx` or `.storybook/main.ts`, adding a `globalTypes` entry or addon, or writing a story that reads `context.globals`. Fires on theme, viewport, density, locale and motion axes and ADR-010 Q1. The rules live in brik-bds/.claude/standards/storybook-toolbar-globals.md; this skill holds none.
triggers:
  - About to edit `.storybook/preview.tsx` or `.storybook/main.ts`
  - About to add a new `globalTypes` entry or register a new Storybook addon
  - About to write a story that reads `context.globals.*`
  - User asks about toolbar globals, theme switching, viewport addon, density / locale / motion axes, or "where should this per-component `Dark` / `Mobile` story go"
  - User mentions ADR-010 Q1, `globalTypes`, `addon-viewport`, or `withTheme` decorator
last-verified: 2026-12-28
---

# storybook-toolbar-globals — Load the BDS toolbar-globals standard

The canonical list of orthogonal environmental axes wired as Storybook toolbar `globalTypes` lives in `brik-bds/.claude/standards/storybook-toolbar-globals.md`. Read it before editing Storybook preview / main configuration or adding a global axis so the standard loads into context at edit time.

## When to invoke

Auto-invoke (don't wait for the user) when any of:

- `.storybook/preview.tsx` or `.storybook/main.ts` is in the edit path
- A new `globalTypes` entry or addon registration is being added
- A story is being written that branches on `context.globals.*`
- A user prompt mentions toolbar globals, viewport addon, theme switching, density / locale / motion, or ADR-010 Q1

Skip when:

- The edit is a comment / formatting tweak in `.storybook/` with no behavior change
- You already retrieved on this topic in this session and the chunks are still in context
- The work is in a `*.stories.tsx` file that doesn't read `context.globals` (use `storybook-story-shape` instead)

## How to invoke

Read the whole standard file. It is in this repo, so a search is never needed here:

```text
.claude/standards/storybook-toolbar-globals.md
```

In a session with no brik-bds checkout, fall back to brik-rag. It returns a few chunks, never the whole standard:

```bash
brik-rag query "storybook toolbar globals" \
  --workflow-type storybook-toolbar-globals \
  --top-k 5
```

## If you get a conflict between the standard and existing content

The standard is canon. If the wired globals in `.storybook/preview.tsx` and the standard disagree, update the standard to reflect the new reality and re-ingest. If a per-component story exists that should have been a toolbar usage, that's grandfathered — don't refactor it in the same PR (surgical-changes rule).

## How to update the standard itself

Edit `brik-bds/.claude/standards/storybook-toolbar-globals.md`, bump `last-verified`, then commit — the pre-commit hook auto-ingests changed standards into brik-rag (brik-bds#744). Add a row to the "Wired today" table when a new axis lands. **Update ADR-010 only if the rule itself changes** — adding a wired axis doesn't require an ADR amendment.
