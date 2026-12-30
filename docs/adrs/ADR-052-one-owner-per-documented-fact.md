# ADR-052 — Each documented fact has one owner

**Status:** **Accepted** 2026-12-27 for §§ 1, 2, 4 and 5. § 3 turned Accepted 2026-12-30 when the twin build (#3807) and the loader build (brik-llm#6475) had both shipped. § 4 turned Accepted 2026-12-30 when the recursive glob and the audit scope shipped (brik-llm#6474). § 1 is the operator's call. §§ 2–5 are AGENT DECIDED (revisable). Each one's revert is in its section.
**Date:** 2026-12-27
**Supersedes:** — (no [decisions ledger](./decisions.md) row says where a documented fact lives. The nearest row, "A docs-site section is a table or at most three sentences…" from #3431, limits a section's length, not its owner.)
**Amends:** [`fumadocs-content.md` § Component prop tables](../../.claude/standards/fumadocs-content.md). § 2 below names its "curated summaries" paragraph one of three allowed forms. The standard's own text changes when the twin build ships.
**Superseded by:** —
**Owner:** Nick Stanerson
**Related:** [#3802](https://github.com/brikdesigns/brik-bds/issues/3802) (the plan), [#3797](https://github.com/brikdesigns/brik-bds/issues/3797), [#3801](https://github.com/brikdesigns/brik-bds/pull/3801) (the first fold), [#3107](https://github.com/brikdesigns/brik-bds/issues/3107) (the Markdown twin), [#1362](https://github.com/brikdesigns/brik-bds/issues/1362) (the docs drift checks), [brik-llm#6440](https://github.com/brikdesigns/brik-llm/issues/6440) (doc vs reference), report [`single-source-docs-inventory.html`](../reports/single-source-docs-inventory.html)

## Context

`blueprints/ARCHITECTURE.md` and the Blueprints docs page held the same two tables. PR #3801 folded the file into the page and deleted it. The operator then asked for the same rule across every design system topic, and whether it holds in other repos.

The inventory script counts how far the problem reaches. Run at `bd2e9f7c`:

```bash
python3 scripts/audit/single-source-inventory.py --ref bd2e9f7c
# total: 172 of 640 tables are held in more than one place
#        114 of those 172 are checked copies (a required check compares them to the owner); 58 have no check
python3 scripts/audit/single-source-inventory.py --ref bd2e9f7c --unchecked     # exit 1: lists the 58, each with its owner or partner
python3 scripts/audit/single-source-inventory.py --ref 468b4bb7 --pair-control \
  blueprints/ARCHITECTURE.md docs-site/content/docs/theming/blueprints/index.mdx   # exit 0: the known pair is found
```

Three facts shaped the decision:

- **Most copies are already safe.** 114 of the 172 are component prop tables under a `props-check:` marker. `scripts/lint-component-props.mjs` compares each one to the component's source on every PR, and reports 0 drift today.
- **A shared data component never reaches an agent.** `docs-site/lib/render-data-components.ts` renders only a component the page defines itself. The live twin at `design.brikdesigns.com/docs/theming/blueprints.md` shows the raw tag `<BlueprintBridge bridge="personality" />` where a reader sees a table. Control: `…/docs/content-system/vocabularies/visual-style.md` shows a real table, because that page defines its own component.
- **brik-rag mostly reads the raw file.** In brik-llm, `scripts/rag/corpora/fumadocs.py:305` fetches the rendered twin, but only for a page that defines its own component (`_PAGE_COMPONENT_RE`, `:130`). `canon_theming.py:137`, `canon_build_standards.py:129` and `canon_tokens.py:111` always read the raw MDX file. So for a shared data component brik-rag holds the tag and not the table.

## Decision

### 1. Each fact has one owner

> OPERATOR SAID 2026-12-27 (claude-vscode chat, brik-bds, `f3ca4317-d6bd-4150-94cc-99395f7e21e7.jsonl:992`): "The above proposal is approved. Let's fold "ARCHITECTURE.md" details into our docs and delete. This also reveals a much deeper problem involving scattered logic across our codebase and docs. We'll need to work to surgically update other logic in our design system docs. To avoid added scope, we can handoff a planning session to address this gap across other design system topics to streamline and single source logic (https://design.brikdesigns.com/docs/getting-started). Will the above single-source logic scale to support docs and logic across other repos. This is a critical find so let's use Fable to best determine next steps."

The approved proposal is the rule:

| Kind of fact | Owner |
|---|---|
| Data: a table of values, an enum, a map between two vocabularies, a token value, a prop | Code |
| The model, its terms and its rules | One docs page |
| A procedure someone runs (release, a token PR, a test suite's how-to) | One standalone markdown file or runbook, next to what it drives |

"Its rules" means the design system's own rules: what a consumer of BDS follows. The rules for writing one kind of file inside this repo (a story, a Storybook MDX page, a docs-site page, a component) are a standard and stay in `.claude/standards/`, loaded by the paired skill when that file is edited; a docs page may link to a standard and never restates it. `AGENT DECIDED (revisable)`: this paragraph only, not the table above it — evidence: the docs site is written for BDS consumers (`documentation-system.mdx` § tier table, Published row), the #3802 inventory counts `.claude` standards as their own surface and folds none, and brik-llm `documentation-standards.md` § The six nouns homes a standard in `.claude/standards/` — revert: delete this paragraph ([#3837](https://github.com/brikdesigns/brik-bds/issues/3837)).

A standalone markdown file that repeats a docs page is folded into the page and deleted. A file is kept standalone only when it is a procedure, or when it must ship inside the npm package. A kept file owns its facts, and the docs page links to it without restating them.

### 2. A docs page shows code-owned data in one of three ways

**AGENT DECIDED (revisable).** The approved rule says docs "never hand-copy" data. `scripts/lint-component-props.mjs:11-14` and `fumadocs-content.md` § Component prop tables say the opposite on purpose: a docs-site prop table is a curated summary, kept true by a check. Both stand, because both stop the same failure, which is a copy that drifts without anyone seeing it.

| Way | Use it when | Example |
|---|---|---|
| **Render** it from the code with a data component | The page shows a whole set: every value, every row of a map | `<BlueprintBridge bridge="personality" />` |
| **Checked copy**: a hand-written table that a required check compares to its owner on every PR | The page shows a chosen subset with human notes | A prop table under `{/* props-check: ButtonProps @ … */}` |
| **Link** to the owner by path | The docs site cannot import the owner (§ 5) | A link to a Python registry file |

A hand-written table with no check is a defect. 58 of 640 tables are in that state today. A checked copy may choose which rows to show; it may not hold a value the owner does not.

Evidence: the 139 marked prop tables show 0 drift (the inventory counts 114 of those 139 as held twice); `scripts/lint-mdx-tokens.mjs:8-10` records that pages rendered from live data stayed correct and hand-copied names drifted. Revert: drop the "checked copy" row, then replace each marked prop table with a rendered one.

### 3. The rendered Markdown twin is the one form an agent reads

**AGENT DECIDED (revisable). Accepted 2026-12-30.** This is Gap 1 of #3802. Item 2 shipped in #3807. Item 3 shipped in brik-llm#6475: the gate also selects a page that uses a component this repo's `docs-site/lib/data-components.ts` marks as data, and `canon-tokens`, `canon-theming` and `canon-build-standards` read it through the same path.

1. A **data component** is a pure server function that turns imported code data into a plain HTML table or list. It takes no state and no browser API. A callout, a card, a preview or a live demo is not a data component.
2. `renderDataComponents` renders every registered shared data component into the twin, the same way it renders a page's own. It also resolves a prop that names imported data (`scale={spaceScale}`), which it skips today.
3. Every brik-rag loader that reads a docs-site page reads the rendered twin for any page that uses a data component, through the fetch-with-fallback path `fumadocs.py` already has. Today that path covers only a page that defines its own component; it widens to a page that uses a shared one. A failed fetch still falls back to the raw file.

So a table rendered from code reaches the reader, the twin, `llms-full.txt` and brik-rag from one source, with no second renderer. Revert: point the three canon loaders back at raw MDX and inline each shared component's table by hand.

### 4. A loader finds its pages by recursive glob, and a weekly run removes what moved

**AGENT DECIDED (revisable). Accepted 2026-12-30.** This is Gap 2 of #3802. Items 1 and 2 shipped in brik-llm#6474. A recursive glob is a file search that also looks inside subfolders.

1. A loader lists its section with a recursive glob. A page that moves inside the section, or into a new folder, needs no change in brik-llm. `canon_tokens.py` was the last one to change and now lists recursively.
2. The coverage audit (`scripts/rag/audit-uncovered-canon.py`) has a `bds-docs-site` scope for `docs-site/content/docs/**/*.mdx`, so a page no loader reads shows as undeclared.
3. A deleted or moved page is removed from the index by the weekly re-ingest (`doc-corpus-reingest-cron.sh` stages 3 and 3b). No paired PR is needed. A stale chunk can live for up to seven days, and that is accepted.
4. A standalone file the loader lists by hand (`linked_docs.py`) is removed from that list in the PR that folds it.

Evidence: brik-rag still serves `bds-ARCHITECTURE` (8 chunks) hours after #3801 deleted the file; stage 3b of the weekly run is what removes it. Revert: run the re-ingest daily, or go back to one brik-llm PR per docs move.

### 5. In other repos the ownership half holds everywhere, the rendering half only where the site can import the owner

**AGENT DECIDED (revisable).** Builds on brik-llm `documentation-standards.md` § Doc vs reference, which already gives each topic one home.

| Docs site | Can import and render | Must link instead |
|---|---|---|
| brik-bds `docs-site/` | `@brikdesigns/bds` TypeScript, token files | — |
| brik-client-portal `content/docs/` | The portal's own TypeScript (the docs are in the same app) | The database schema, provider state, another repo's data |
| brik-llm `ops-docs/` | brik-llm JSON and YAML registries | Python and shell, another repo's data |

- § 1 holds in all three, unchanged.
- § 2's "render" row holds only in the "can import" column. Everywhere else the page links to the owner. A copy that must be readable in place is a generated file with a drift check, never a hand-kept one.
- A docs site shows another repo's data only through a published package, as `@brikdesigns/bds/content-system` does. Otherwise it links to that repo's docs page.

Evidence: the same table comparison, run as `single-source-inventory.py --repo <checkout> --ref <branch> --prose-only <folders>`, finds 2 of 415 tables held twice in the portal at `5c4e253d` (one pair: `.claude/references/routes.md:337` and `content/docs/api-routes.mdx:40`) and 0 of 232 in brik-llm at `800d6d4b`. The report gives both commands in full. It compared prose to prose only; neither repo's code was read. Revert: delete this section and let each repo decide alone.

## Consequences

- The work is small and named: 58 tables with no check, 40 blueprint and industry tables that one layout repeats, and six standalone files that share a topic with a docs page (those six were counted by hand; the report's section 6 lists them). The sized issues are filed as sub-issues of #3802 once this record merges.
- Shared data components must render into the twin before any section swaps a hand table for one. Until then a rendered table would vanish from the twin and from brik-rag.
- `fumadocs-content.md` gains the three-way rule and the data-component definition when the twin change ships.
- A reader of a checked prop table gets a subset. The full list stays in Storybook, as today.
- § 3 turns Accepted when the twin build and the loader build have both shipped. § 4 turns Accepted when the recursive glob and the audit scope have shipped. The issue that ships the last build of each section also flips its status here and adds its row to the [decisions ledger](./decisions.md).

## Enforcement

- `scripts/lint-component-props.mjs`, `scripts/bcs-vocab-check.mjs` and `scripts/lint-mdx-tokens.mjs` already hold the "checked copy" row, in the required `docs-gate`.
- `scripts/audit/single-source-inventory.py` is a report, wired into no gate. Each sub-issue reads its count back with `--unchecked <surface>`, which exits 0 only when that section has no unchecked table left.
- No new gate ships with this ADR. One is added only if the count rises after the sections are clean.

## Alternatives considered

- **Render every table, no hand copies at all.** Lost: the 139 marked prop tables are curated subsets that already cannot drift, and replacing them removes the human notes for no gain in accuracy.
- **Let each loader read the code directly** (as `vocabularies.py` does for vocabulary files). Lost as the general path: every data shape would need a second renderer in Python. It stays where it exists.
- **Pair every docs move with a brik-llm PR.** Lost: it is a hand step someone must remember. The theming move needed one (brik-llm#6467).
- **One shared docs site that imports all three repos.** Lost: the portal docs live inside the portal app and read its code; a shared site could import none of it.
