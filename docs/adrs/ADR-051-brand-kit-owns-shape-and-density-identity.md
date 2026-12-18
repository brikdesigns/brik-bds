# ADR-051 — A Brand Kit can override spacing, radius and border width; responsive variation has two owners

**Status:** **Accepted** 2026-12-18. The brand-override capability (§ 1) and the six-layer stack (§ 2), including section mode over brand (§ 3), are the operator's call. §§ 4–6 are AGENT DECIDED (revisable). Each one's revert is in its section.
**Date:** 2026-12-18
**Supersedes:** —
**Amends:** [ADR-042](./ADR-042-layout-tier-device-clamp.md) D2 (§ 5 below). [figma-library-architecture.mdx](../../docs-site/content/docs/getting-started/figma-library-architecture.mdx) "What each Library owns" and [client-themes.mdx](../../docs-site/content/docs/theming/client-themes.mdx) "Spacing tokens are not theme-controlled" are rewritten in the same PR.
**Superseded by:** —
**Owner:** Nick Stanerson
**Related:** [ADR-042](./ADR-042-layout-tier-device-clamp.md) (device tier), [ADR-048](./ADR-048-visual-style-and-theming-taxonomy.md) (Visual Style presets), [brik-bds#2836](https://github.com/brikdesigns/brik-bds/issues/2836) (`compileClientTheme`), [brik-bds#3581](https://github.com/brikdesigns/brik-bds/pull/3581) (the Figma pull that surfaced the gap), [brik-bds#3586](https://github.com/brikdesigns/brik-bds/issues/3586) (the Project that builds this)

## Context

The 2026-12-18 Figma pull (#3581) brought in Brik Brand Kit sets for `spacing`, `border-radius` and `border-width`. None of them reached `dist/tokens.css`. Three things disagree about whether they should:

| Source | What it says |
|---|---|
| [figma-library-architecture.mdx:22](../../docs-site/content/docs/getting-started/figma-library-architecture.mdx) | A Brand Kit owns colour ramps and colour semantics, and only the `color` modes |
| [client-themes.mdx:158](../../docs-site/content/docs/theming/client-themes.mdx) | "Spacing tokens are not theme-controlled" |
| [theming/index.mdx:21](../../docs-site/content/docs/theming/index.mdx) | The Tokens Dimension overrides "Color, type, spacing values" per client, and the override is required |
| Portal `src/lib/theming/generate-theme-css.ts:296` and `:1522-1525` | Every client theme already overrides radius (its own `RADIUS_SCALES`) and border width (hardcoded 1 / 2 / 4 / 5px, against BDS default 0.5 / 1 / 3 / 4px) |

The code follows the first two lines. `mergeLibraries` (`scripts/lib/tokens-studio-compose.cjs:51`) lets a Brand Kit win only inside a set with the same name. `flattenTokensStudio` (`:267`, set choice at `:293`) picks one mode per collection from `DEFAULT_MODES` (`:92`). A brand `border-radius/value` set is a sibling "mode" that is never picked. Colour works only because both libraries name their modes `light` / `dark`.

Positive control, run 2026-12-18 on `origin/main`: add `border-radius/value` with `md → {radius.0}` to `tokens-studio.json`, flatten, and `border-radius.md` still reads `{border-radius.400}`, the `soft` default. The brand value is dropped without a warning. `sync-figma-mcp.js:505` also files every brand axis set under `unknownSets`.

So the portal works around BDS, and the docs disagree about whether that workaround is allowed.

## Decision

### 1. A Brand Kit can override spacing, radius and border width

> OPERATOR SAID 2026-12-18 (Claude Code chat, ~/.claude/projects/-Users-nickstanerson-Documents-GitHub-brik-brik-bds/401e049b-338b-4de0-b31d-8f35a857e7d7.jsonl:626): "Wait - that canon is wrong. We should have the ability to override spacing, radius, borders, at the client theme level. Why the confusion? Think hard. We need to have flexible design system. is there confusion around our foundations library and client theme libraries and the purpose they serve? foundations provides the base scales and root decisions for our design system. client themes have a custom identify built on top of our root foundations. Deep work."

Foundations owns the scales and the default decisions. A Brand Kit owns a client's identity on top of them, and shape and density are part of that identity, not only colour.

### 2. Six layers per axis

> OPERATOR SAID 2026-12-18 (Claude Code chat, ~/.claude/projects/-Users-nickstanerson-Documents-GitHub-brik-brik-bds/401e049b-338b-4de0-b31d-8f35a857e7d7.jsonl:858): "thanks - approved - let's continue. We also need to be mindful of modes for responsive views as well (primarily with spacing and sizes that can vary on mobile to better adapt to the viewport)."

That turn approved the stack below, which was proposed in reply to the operator's question at line 843 ("before we continue - how would you architect the above logic?"). It applies to `spacing`, `border-radius` and `border-width`. Colour is unchanged.

| # | Layer | Owner | Rule |
|---|---|---|---|
| 1 | Primitive scale | Foundations (`space.*`, `border-radius.*`, `border-width.*`) | Never overridden |
| 2 | Semantic default | Foundations, the `DEFAULT_MODES` set | Same names in every brand |
| 3 | Mode preset | Foundations mode sets, chosen site-wide on `:root` | An authoring seed, not an identity |
| 4 | Brand identity | Brand Kit `{axis}/value` set | Same semantic names as layer 2. Aliases point at layer-1 primitives only. A partial set is allowed; a missing name falls back to layer 2 or 3 |
| 5 | Section mode | `[data-mode-*]` on a subtree | Beats layer 4 inside that subtree |
| 6 | `client-overrides` | The site | Escape hatch |

A website-builder pick (an ADR-048 Visual Style preset) seeds the layer-4 values of a client's Brand Kit. It does not leave a `data-mode-*` attribute on `<html>` as the client's identity.

### 3. Layer 5 beats layer 4 through inheritance, not new CSS

AGENT DECIDED (revisable): no extra section-mode block is emitted into the `client-theme` layer. Evidence: mode blocks match any element (`[data-mode-spacing="compact"]`, `tokens/modes-spacing.css:18`). A brand theme declares on `:root` (`scripts/compile-client-theme.mjs:57`) or on the theme class (`.theme-brand-brik`, `tokens/theme-brand-brik.generated.css:9`). A mode set on a descendant declares on that element, so it wins over the inherited brand value whatever its layer. A mode set on `:root` meets the brand on the same element or above it, so the `client-theme` layer wins, which is layer 4 over layer 3. The one rule this needs: put a section mode on a descendant of the brand element, never on the same element. Revert: emit `[data-mode-*]` copies inside `@layer client-theme` from `compileClientTheme`.

### 4. Responsive variation has two owners

AGENT DECIDED (revisable). Confidence: medium. Evidence: 45 hand-written spacing jumps inside `max-width` media blocks across 3 of 10 client sites in `web/` (brikdesigns, rebel-cfo, tncld; `min-width` blocks not counted). About half sit on page regions (`.page-section`, `.final-cta`, `.site-footer`, grid gaps); about half sit inside a component (`.contact-panel`, `.bds-card-basic`, `.accordion-item-2`). 21 of the jumps read raw `--bds-space-*` primitives, because no semantic token varies there.

| What varies | Owner | Mechanism | Brand override |
|---|---|---|---|
| Space between and around page regions (page inset, section padding, band and grid gaps) | The **layout tier**, ADR-042 | Foundations `layout/{mobile,tablet,desktop}` modes, emitted as one fluid clamp (ADR-042 D3) | A Brand Kit `layout/{mobile,tablet,desktop}` set. `compileClientTheme` already reads it (`scripts/compile-client-theme.mjs:35-86`) |
| Spacing inside a component (padding, gap) | A **device-to-mode map** | A site picks one existing spacing mode per device rung, such as `data-mode-spacing-mobile="compact"`. The build emits that mode's values under `@media (width < tablet)`, using the `breakpoint/default` px read at build time, as ADR-042 D3 does | None. A token the Brand Kit set is invariant at every width. A brand that wants it to vary moves it to the layout tier |
| Display type | The fluid display tier | `tokens/fluid-type.css` | None |
| Body and UI type | The device-to-mode map | The same switch for `typography`, such as `data-mode-typography-mobile="compact"` | Same rule as spacing |
| Control and icon sizes | Nobody | Invariant | A smaller target on a phone is harder to hit |

The layout tier grows by class, not by list. A token joins it when it sets the space between or around page regions. The designer names each new member in the Foundations `layout` collection; code never mints one.

The device map selects among values that already exist. Nothing is authored per device, so density × device never multiplies into a per-token matrix. That is the point of ADR-042 D1, and it still holds.

Revert: drop the device map and keep ADR-042 D2 as written. A component then steps to another fixed token inside its own `@media`, as sites do today.

### 5. ADR-042 D2 is amended

ADR-042 D2 says every spacing token except the layout tier keeps one value at every viewport. It now reads: every spacing token except the layout tier keeps one value at every viewport **unless the site opts into a device-to-mode map (ADR-051 § 4)**, and then it takes the mapped mode's value below the mapped rung. D1 (one axis per token, no per-token device × density values) and D3 (Figma modes hold endpoints, the build emits a clamp) are unchanged.

### 6. Build and authoring rules

AGENT DECIDED (revisable). Revert for each: remove the rule and its lint.

| Where | Rule |
|---|---|
| `mergeLibraries` | Keep a Brand Kit `{axis}/value` set apart from Foundations' mode sets |
| `flattenTokensStudio` | Apply the brand `{axis}/value` set over the selected mode, name by name |
| `sync-figma-mcp.js` | Accept a Brand Kit `{axis}/value` set. Fail when a name is not a Foundations semantic name for that axis, or when a value aliases anything but a layer-1 primitive |
| Portal theme generator | Delete `RADIUS_SCALES` and the hardcoded border widths. The client's Brand Kit values go through `compileClientTheme` |

## Consequences

- Brik's own Brand Kit sets for spacing, radius and border width reach `dist/tokens.css` once the build rules land. The Figma names must match Foundations first. In the 2026-12-18 pull, 4 of 5 brand `border-width` names (`thin`, `thick`, `thicker`, `thickest`) and 4 of 18 brand `spacing` names (`padding/xxl`, `padding/xxxl`, `gap/xxl`, `gap/xxxl`) are not Foundations names.
- Every client theme stops shipping its own radius scale. Portal `sharp` matches BDS `sharp` (2 / 4 / 8px), but portal `soft` is 4 / 8 / 12px where BDS `soft` is 8 / 12 / 16px. Each client's current portal values move into its Brand Kit, so no client site changes its rendered radius when the table goes.
- A client site's raw `border-radius` numbers can move onto the semantic tokens once a brand can set them.
- The 45 hand-written spacing jumps have somewhere to go: page-region jumps to the layout tier, component jumps to the device map.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Keep the Brand Kit colour-only and let the portal own shape | Two generators keep disagreeing with BDS. That is the drift this ADR records |
| Brand Kit picks a Foundations mode instead of values | A brand is then limited to four radius looks. Identity needs values, and the mode stays available as a seed (layer 3) |
| A spacing collection with device modes (the 2026-09-30 proposal quoted in ADR-042) | Multiplies density × device per token, which ADR-042 D1 rejected. The device map gives device variation without the matrix |
| Device values per Brand Kit for component spacing | The same matrix, moved into every client's kit |
