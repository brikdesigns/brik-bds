# Releasing `@brikdesigns/bds`

BDS is published to **GitHub Packages** at `https://npm.pkg.github.com/` under
the `@brikdesigns` scope. Consumers (`brik-client-portal`, `renew-pms`,
`brikdesigns`, `freedom-client-portal`) install via the same registry — auth
is handled by each repo's `.npmrc` + a `GITHUB_TOKEN` (or scoped PAT).

## When to release

A release is appropriate when one or more of the following are true since the
last published version:

- A new component (or component prop) has landed and a consumer needs it.
- A token name or value changed in `dist/tokens.css`.
- A bug fix to an existing component is needed by a consumer.

If the change is contained inside Storybook docs or to internal scripts, no
release is needed — Chromatic's separate workflow already keeps the docs site
fresh.

## Flow: label the PR (default, since #3667)

Label the PR that ships the change `release:patch` or `release:minor`. That is
the whole gesture: no version number to pick, no release PR, no tag to push.

1. [`release-bump.yml`](../.github/workflows/release-bump.yml) commits the next
   version onto the PR: one step above the higher of the newest stable `v*` tag
   and `main`'s `package.json`. `release:minor` wins when both labels are on.
   There is no `release:major` while BDS is `0.x` (see the pre-1.0 rule below).
   Pull before your next push: the bot's commit is on your branch.
2. The merge queue's `base-freshness` check refuses a release entry whose version
   another queued release already took. The PR leaves the queue, gets re-bumped
   on `dequeued`, and goes back in on the next arm.
3. When it lands, [`release-on-merge.yml`](../.github/workflows/release-on-merge.yml)
   tags the merged commit `v<version>`, and the tag runs `release.yml` (step 4
   below). The published version, the tag and `package.json` on `main` are the
   same value by construction.

A version changed by a PR with no release label is never tagged by CI; it
needs the hand path below. The label and the version arithmetic live in
[`scripts/lib/release-version.sh`](../scripts/lib/release-version.sh).

## Flow: by hand (fallback)

Kept for a re-cut, a batched release, or if the label path breaks. It is the
only path before #3667 and stays available through at least 2026-12-31.

1. **Land the change on `main`.** Normal PR flow — review, merge, squash.
2. **Bump `package.json` `version`** on `main`. Either as part of the change
   PR (preferred for one-PR-one-release) or in a follow-up PR (acceptable for
   batched releases). Use semver:
   - **patch** (0.45.0 → 0.45.1) — bug fix, no API change
   - **minor** (0.45.0 → 0.46.0) — new component or new prop on existing component
   - **major** (0.45.0 → 1.0.0) — breaking change to a component API or token name

   **Pre-1.0 exception (current policy).** While the version is `0.x`, breaking
   changes ride the **minor** slot (e.g. 0.130.1 → 0.131.0), not a `1.0.0` bump.
   npm 0.x caret ranges (`^0.130.0` resolves `>=0.130.0 <0.131.0`) don't
   auto-upgrade across a 0.x minor, so existing consumers stay pinned until they
   explicitly bump — a breaking change is safe in the minor slot. Reserve `1.0.0`
   for an explicit GA/API-stability decision, not a routine breaking change. Mark
   breaking commits `type(scope)!:`. Precedent: v0.131.0 (NavBar → TopNavigation
   rename, [#1335](https://github.com/brikdesigns/brik-bds/issues/1335)).
3. **Tag and push.** From the tip of `main`:
   ```bash
   git pull --ff-only
   git tag -a v0.46.0 -m 'v0.46.0'   # -a required: tag.gpgSign is on globally,
                                     # so a lightweight tag aborts with
                                     # "fatal: no tag message?"
   git push origin v0.46.0
   ```
   Or, in a single step before PR:
   ```bash
   npm version minor -m 'chore(release): %s'   # bumps + commits + tags
   git push && git push --tags
   ```
4. **Watch the workflow.** The `Release` workflow at
   `.github/workflows/release.yml` runs on the tag push:
   - Validates that `package.json` version matches the tag.
   - Runs `lint-tokens --errors-only`, `lint-jsdoc`, `validate:blueprints`, `typecheck`.
   - Runs `npm publish` (which triggers `prepublishOnly` → `rm -rf dist && npm run build:lib`).
   - Creates a [GitHub Release](https://github.com/brikdesigns/brik-bds/releases) for
     the tag with auto-generated notes (PRs/commits since the previous tag) plus the
     consumer install command. No manual note-cutting — the tag push is the record
     gesture. Idempotent: re-runs skip an already-created Release.

**Canary build for a portal deploy preview.** Label a same-repo BDS PR
`release:canary`; [`canary.yml`](../.github/workflows/canary.yml) publishes
`<version>-canary.pr<N>.<run>` under the `canary` dist-tag, leaves `latest`
alone, and comments the install command on the PR. A portal deploy preview
may pin it; a portal PR to `staging` that pins one is refused. Fork PRs
never publish.

5. **Bump consumers: propagate opens the PRs; never hand-bump.**
   [`scripts/propagate.sh`](../scripts/propagate.sh) opens one bump PR per
   consumer in `NPM_CONSUMERS` (less `FROZEN_CONSUMERS`), plus the brik-llm
   submodule pointer. It runs daily at 09:00 on brik-mini
   (`com.brikdesigns.bds-propagate` in brik-llm) and closes the older bump PRs
   each new one supersedes. Need a release live sooner? Run
   `./scripts/propagate.sh --only <consumer>`.

   **A breaking minor's issue owns its consumer bumps.** Keep the BDS issue
   that shipped the breaking change open until every consumer's bump PR is
   green: link the release PR with `Part of #N`, not a closing keyword. A red
   bump PR is that issue's work. Fix the consumer code on the bump PR's
   branch; never open a fresh hand-bump PR (brik-llm#5388, gap 2).

## Class-hook gate

`dist/class-hooks.json` lists every `.bds-*` / `.bp-*` class BDS ships CSS for
or a component renders
([#1186](https://github.com/brikdesigns/brik-bds/issues/1186)). `prepublishOnly`
runs `node scripts/class-hooks-gate.mjs release`: it packs the last published
version, and fails the publish when a hook in that manifest is gone from this
build with no row in `CHANGELOG.md` whose **first** cell names it (the
`Old class hook | New class hook` table, dot optional). A previous version with
no `class-hooks.json` has no baseline, so the gate skips.

**Consumers** run the same script against the BDS they installed, in CI after
`npm ci`:

```bash
npx class-hooks-gate consumer src            # brikdesigns, brik-client-portal: pass the dirs holding CSS
```

It exits 1 and prints `file:line .class` for each CSS reference to a BDS class
the installed version does not ship. Look the name up in the CHANGELOG tables.
Wire it beside `canonical-class-check`.

## Re-running a failed publish

If the workflow fails after `npm publish` ran (e.g. validate passed but a
network blip dropped the publish step), you can either:

- Re-tag with `-1`, `-2` suffix (e.g. `v0.46.0-rerun.1`) — wasteful, avoid.
- Re-run via `Actions → Release → Run workflow → enter version` — this hits
  the tag-already-published guard from npm itself, which is the safe failure
  mode (publish is idempotent on the registry side).

Most recoverable failures show up in the release workflow's own Validate step
and abort before any publish — fix the underlying issue, push a new commit, re-tag.

## What got automated when

- **Before 2026-04-28:** publish was a manual `npm publish` from a maintainer's
  laptop. Two recent releases (0.43.0, 0.45.0) were initially missed because
  the maintainer assumed merging the PR also published.
- **2026-04-28:** introduced this workflow (`task/infra-release-workflow`).
  The tag is now the explicit publish gesture — no-tag means no-publish.
- **2026-06-29:** the workflow now also creates a GitHub Release on tag push
  (#919). The Releases page had nothing newer than v0.68.1 while v0.97.x shipped
  with only a git tag; the tag is now the record gesture too, not just publish.
