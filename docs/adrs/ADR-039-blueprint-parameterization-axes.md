# ADR-039 — Blueprint parameterization: four customization axes + anti-hand-roll guardrails

**Status:** Accepted (2026-09-12); amended 2026-10-12 (§ Amendment — the Style axis names its values); amended 2026-12-11 (§ Amendment — the seven unmapped motion patterns); amended 2026-12-30 (§ Amendment — `pin-horizontal` joins `scrollMotion`); amended 2026-12-30 (§ Amendment — `collage` joins `scrollMotion`)
**Date:** 2026-09-12
**Supersedes:** [ADR-008](./ADR-008-naming-canon-closed-allowlist.md) §3 in part — the clause banning *alignment* from blueprint modifiers/props is narrowed (see § Decision 1). ADR-008 §3's ban on *appearance* and *theme* words (`--dark`, `--branded`, `--inverse`) stands unchanged.
**Superseded by:** —
**Owner:** Nick Stanerson
**Related:** [ADR-037](./ADR-037-astro-is-the-canonical-blueprint-rail.md) (Astro is the canonical blueprint rail; the two-rail delivery model), [ADR-008](./ADR-008-naming-canon-closed-allowlist.md) (naming canon, closed allowlist), [brik-llm ADR-011](https://github.com/brikdesigns/brik-llm) (blueprintKey dispatcher home), [#2309](https://github.com/brikdesigns/brik-bds/issues/2309) (blueprint-rail umbrella), [#2774](https://github.com/brikdesigns/brik-bds/issues/2774) (the 2026-10-12 amendment below), [prop-axes.mdx](../../docs-site/content/docs/build-standards/prop-axes.mdx), [client-themes.mdx](../../docs-site/content/docs/theming/client-themes.mdx) (the four Theming Dimensions), [composition-layers.mdx](../../docs-site/content/docs/build-standards/composition-layers.mdx)

## Context

ADR-037 ratified blueprints as Brik's site-delivery model: the portal generates content + IA, tags each section with a `blueprintKey`, and an Astro `<BlueprintDispatcher>` renders it — key → component, no UI reasoning at render time. The strategic goal that model serves, stated by the operator this session:

> OPERATOR SAID 2026-09-12 (session chat): "We want to eventually build sites entirely in our portal vs having to open up claude sessions for UI fixes."

A session assessment (2026-09-12, four subagent audits) established the ground truth behind that goal:

- **Blueprint-key dispatch is the only agent-free render path.** A dispatcher is lookup + slot-fill; composing primitives (tokens + `Button` + `Card` + `Stack`) requires a reasoner — that reasoner *is* the Claude session the operator wants to eliminate. Every section a blueprint does not cover forces a hand-rolled `.astro` + bespoke `<style>` (measured: `birdwell-mutlak`/`vale-partners` hand-roll 100% of section CSS; `ServicesBento.astro`, `BeforeAfterGallery.astro`, `AudiencePathwaysHScroll.astro` are hand-built because no blueprint covers them).

- **The current blueprints vary style richly but structure barely.** Per-client visual difference today comes almost entirely from the four **Theming Dimensions** (Tokens / Atmospheres / Layout Archetypes / Blueprints; `client-themes.mdx`): a ~10-line `theme-{client}.css` plus one of eight atmospheres recolors and re-textures a *fixed geometry* with no code edit. What it cannot change is placement, column count, ratio, media type, or motion — those are hardcoded CSS. One `Hero` yields unbounded *recolor* of ~3 fixed *shapes* (`HeroLayout = 'split' | 'interior-minimal' | 'with-pricing-card'`, the only structural knob), never "centered for client A, left-aligned for client B".

- **ADR-008 §3 is why.** It deliberately banned alignment from blueprint modifiers — `bds-hero--centered` is disallowed because "these all lie when the layout is themed differently" (ADR-008 §3, line 50). That reasoning is correct for *appearance* words (`--dark`, `--branded`) that a re-theme falsifies. It over-reaches for *placement*: content alignment is a deliberate per-client composition choice, not a value a re-theme changes.

- **The operator's ambition requires structural variance without hand-rolling.**

  > OPERATOR SAID 2026-09-12 (session chat): "We need a highly dynamic and flexible blueprint library to avoid cookie cutter decisions and avoiding client sites looking similar." … "blueprints to be modular and customizable - content placement for instance, may be centered for client a or left-aligned for client b." … "we can't afford to have agents hand-rolling components."

- **The naive fixes both fail.** More blueprints → a larger catalog that still looks the same per shape, and more surface to maintain. Free-form config props → "config-driven hand-rolling": the reasoning burden moves from CSS to props, and the reasoner (Claude session) returns. The audit confirmed no current blueprint is over-parameterized (richest is `Hero` at ~9 props, almost all content slots) — the deficit is on the structure axis, not the prop count.

- **Motion is unaddressed and half-built.** The operator asked:

  > OPERATOR SAID 2026-09-12 (session chat): "do we need an axis for animation to support motion and animation decisions (scroll effects, motion, animated svgs)?"

  The foundation exists — 22 motion tokens (`--duration-*`, `--ease-spring*`; `dist/tokens.css`), motion primitives (`AmbientField`, `Marquee`, `AnimatedIcon`, `SyncedMediaSteps`), and a shared `usePrefersReducedMotion` hook — but section-level motion is *advisory free text*: `visualNotes.animationSuggestion: string | null` (`astro/types.ts:298`) holds prose like `'count-up on scroll into view'` that **nothing renders**. An agent cannot reliably drive a string.

## Decision

**A blueprint is parameterized along four customization axes. Three carry style; structure, media, and motion are curated closed enums an agent selects, never free config and never hand-written CSS.**

> OPERATOR SAID 2026-09-12 (session chat), on adopting curated structural-variant props that revise ADR-008 §3: "yes - making progress. Let's proceed."

### The four axes

| Axis | Varies | Mechanism | Vocabulary home | State |
|---|---|---|---|---|
| **Style** | color, type, surface, background, spacing, elevation, ambient decoration | the four **Theming Dimensions** — client tokens (`theme-{client}.css`) + atmosphere pick + per-block `--bds-{block}-*` hooks | `client-themes.mdx` + `content-system/vocabularies/*-mode.ts` (named by § Amendment 2026-10-12) | ✅ built |
| **Structure / placement** | `layout`, `align`, `columns`, `ratio` | curated closed-union **prop axes** on the blueprint | `prop-axes.mdx` (extended) | build |
| **Media** | `media: image \| video \| bg-video \| none` (+ `Frame` ratio) | curated closed-union **prop axis** | `prop-axes.mdx` (extended) | build |
| **Motion** | `reveal: none \| fade \| rise \| stagger`; `content: count-up \| marquee \| animated-svg` | curated closed-union **prop axis**, backed by `--duration-*`/`--ease-*`, reduced-motion-gated by construction | `prop-axes.mdx` (extended) | wire (foundation exists) |

Style is the existing Theming-Dimensions machinery and is not re-opened. Structure, Media, and Motion are **new prop axes on blueprints**, added to the coverage matrix in `prop-axes.mdx` and enforced the same way component axes already are: TypeScript union is the authoritative gate, values are validated at content-generation time.

### 1. Alignment and placement are curated prop axes, not banned modifiers (narrows ADR-008 §3)

A blueprint may expose placement as a **closed-enum prop** — `align: 'center' | 'left'`, `columns: 2 | 3 | 4`, `ratio: '50-50' | '60-40'`. The rendered modifier class is structural and enum-bound (`bds-hero--align-center`), written by the component, never by a consumer. This does **not** reopen ADR-008 §3's ban on *appearance* (`--dark`, `--branded`) or *theme* (`--inverse`, `--light`) — those remain banned, because a re-theme still falsifies them. Placement is exempted because it is a composition decision the client makes, not a value the theme controls.

The distinction ADR-039 draws that ADR-008 §3 collapsed: **appearance is what a re-theme changes; placement is what a re-theme preserves.** Alignment is placement.

### 2. Motion becomes a rendered enum; `animationSuggestion` is retired

`visualNotes.animationSuggestion: string` is replaced by enum fields on the section contract (`reveal`, `contentMotion`) that the dispatcher renders through shared motion primitives. Prose suggestions are not a contract; an enum is.

### 3. Curation is the anti-cookie-cutter mechanism

Non-cookie-cutter output comes from the **product** of the axes, not from catalog size. One `Hero` at `{3 layout × 2 align × 3 media × 4 reveal}` = 72 structural shapes, each × unbounded Style = a visual space no two clients need share — while every value stays agent-selectable and on-brand. Growing the *catalog* (new section archetypes: pricing, logo-wall, FAQ, comparison, gallery, video-hero — measured against real reference demand) is a separate, additive lever tracked under #2309, not this ADR.

### 4. The axes are agent-selectable by construction

Every axis value is a member of a closed TypeScript union, surfaced in `manifest/component-axes.json` (ADR-009) and validated at generate-time against the same enum gate the portal already applies to `blueprintKey` (`brik-client-portal/src/lib/blueprints/known-keys.ts`). An agent picks a value from a finite set; it never writes a CSS rule, a keyframe, or a raw token value.

## Amendment — 2026-10-12 (the Style axis names its values; "BDS CSS selector values win")

**Trigger:** [#2774](https://github.com/brikdesigns/brik-bds/issues/2774). The table above routed the Style axis to `client-themes.mdx (unchanged)` and left its values unwritten, because Style was the already-built axis. Four portal-side copies filled the gap and drifted from the CSS that renders — measured 2026-10-11 against `rg -o '\[data-mode-[a-z]+="[a-z-]+"\]' tokens/modes-*.css`: the portal's `EXPRESSION_MODE_VALUES` carried `base`, `soft`, `rounded`, `subtle`, `elevated`, `floating`; `visual_identity_spec` carried `tight`, `generous`, `cinematic`, `stillness`, `present`. Not one of those strings matches a selector — a client who picked `rounded` or `elevated` picked something no CSS rule answers — and in the other direction the shipped `lifted` and `dramatic` were absent from every portal list, so they could not be picked at all. BDS itself had a copy too: `tokens/index.ts` declared `BorderMode = 'sharp' | 'rounded' | 'pill'` where the CSS switches on `round`.

> OPERATOR SAID 2026-10-11 (Claude Code session, `e54586cf-bb0a-49f7-8d53-18d40b7596ee.jsonl:451`): "Yes to A + B - above (both); we can file the above effort and hand off to begin phase 0. Let's ensure phase 2 can reach a high confidence assessment before we start. We should be able to learn more in phases 0 + 1. Thoughts? Let's also ensure we're 100% aligned on adopting existing logic and not introducing any risk of drift or tech debt."

— where **A** = "BDS owns every design vocabulary; the portal imports, never copies" and **B** = "design-decision inputs move from the design phase to engagement setup".

### A1. The six Style-axis value lists

Published from `content-system/vocabularies/{spacing,typography,radius,elevation,borderwidth,width}-mode.ts`, one closed `as const` list + `is*` guard per axis, same shape as `animation-tier.ts`:

| Axis | Attribute | Values | Default |
|---|---|---|---|
| spacing | `data-mode-spacing` | `compact` · `comfortable` · `spacious` | `default` |
| typography | `data-mode-typography` | `compact` · `comfortable` · `spacious` · `expressive` | `default` |
| radius | `data-mode-radius` | `sharp` · `round` · `pill` | `soft` |
| ~~elevation~~ | ~~`data-mode-elevation`~~ | ~~`flat` · `lifted` · `dramatic`~~ | ~~`subtle`~~ |
| borderwidth | `data-mode-borderwidth` | `thin` · `thick` | `default` |
| width | `data-mode-width` | `wide` · `full-bleed` | `contained` |

*Width was added as the sixth axis for brik-bds#959 (2026-11-08). It re-points only `--bds-content-width-xl`, the page band of the [ADR-041](./ADR-041-one-content-width-ladder.md) ladder (`wide` 1440px, `full-bleed` 100%). `tokens/modes-width.css` is generated by `build:modes` from the Figma `width` collection (a single STRING variable, `content-width/xl`, because `full-bleed` is the 100% rung no px number can carry; promoted under #894) — and A2 holds unchanged: its selectors are the authority.*

*Elevation was removed as an axis on 2026-11-20 (#3058). OPERATOR CHOSE 2026-11-20: "#3058 says delete the elevation mode axis … What should happen to the axis?" → "Delete it". Figma's `elevation` collection now names six depths that each compose into one `--bds-shadow-{depth}` token; a component picks its depth, and no page-level attribute re-points it. Five axes remain.*

**Each default is the attribute-ABSENT state and is therefore not a vocabulary member.** No `[data-mode-radius="soft"]` selector exists; omitting the attribute is how you get `soft`. A pick-list that offers the default as a value offers a string the CSS will ignore — which is half of how the portal's copies drifted (`base`, `soft`, `subtle`, `none` are all defaults promoted to members).

The typography axis is heading-scale-variant selection, not strictly density ([ADR-013](./ADR-013-token-last-mile-enforce-contract-complete-emission.md) § Amendment 2026-06-21) — `expressive` is a steeper modular ratio, not a fourth density step. It shares three value *names* with spacing and is a different axis; the two lists are separate modules on purpose.

### A2. BDS CSS selector values win

**`tokens/modes-*.css` is the authority for every Style-axis value. Nothing may declare a member the selectors do not carry, and no consumer may define its own list.** The TypeScript vocabulary is a projection of the CSS, not a parallel source — a drift between them is a defect in the TypeScript by definition.

This is the same gate discipline ADR-039 § Decision-4 already applies to the other three axes, pointed at the one axis that was exempt. Enforcement, no new workflow:

1. `content-system/vocabularies/expression-modes.test.ts` parses `tokens/modes-*.css` and asserts set equality per axis, that no axis claims its attribute-absent default, and that the glob reads exactly one file per declared axis — a seventh mode file shipping without a vocabulary fails there. It parses the CSS rather than the `COLLECTIONS` registry in `scripts/generate-modes-css.mjs` because the CSS is what ships. (When this was written `modes-borderwidth.css` was hand-authored and the registry covered four of five axes; since #2601 it covers all five, and border-width's `bold` was renamed to Figma's `thick`. Since #894 `modes-width.css` is emitted from the registry too; the test still reads the CSS because the CSS is what ships.)
2. `manifest/component-axes.json` surfaces the six lists under the reserved `@modes` key (ADR-009), read from the vocabulary modules by `scripts/generate-component-axes.mjs` and gated by the existing `npm run typegen:axes:check`. `@` cannot begin a TS export name, so the key can never collide with a component.
3. `tokens/index.ts` aliases its `SpacingMode` / `BorderMode` to the vocabularies instead of re-declaring them, retiring the `rounded` drift.

The portal imports from `@brikdesigns/bds/content-system` and deletes its copies ([brik-client-portal#4382](https://github.com/brikdesigns/brik-client-portal/issues/4382), [#4973](https://github.com/brikdesigns/brik-client-portal/issues/4973)) — out of scope here, but the reason the lists are published rather than internal.

### A3. Motion maps onto the animation tier; there is no `data-mode-motion`

**No motion mode axis exists and none is added.** `rg 'data-(motion|animation)' tokens/*.css` returns nothing (#2774 measured the built `dist/tokens.css` the same way). Motion is class-based via `tokens/animations.css` + `tokens/motion-classes.css` and is selected through the existing `AnimationTier` vocabulary (`content-system/vocabularies/animation-tier.ts`) — `subtle` · `moderate` · `expressive`, the same three names § Decision-2's `reveal`/`contentMotion` enums render through.

| Expression `motion` pick | Resolves to |
|---|---|
| `subtle` / `moderate` / `expressive` | the `AnimationTier` member of that name |
| `none` | **no motion classes emitted** — the absence of a tier, not a fourth tier |

`none` is deliberately not an `AnimationTier` member, for the same reason the mode defaults are not vocabulary members: it names the absence of the thing. A caller holding `none` emits nothing; a caller holding a tier emits that tier's classes, reduced-motion-gated by construction (§ Enforcement 4).

### A4. Blueprints may declare Style affinity

`Blueprint` gains three **optional** affinity arrays — `atmospheres`, `animation_tiers`, `spacing_modes` — validated against the vocabularies by `validateBlueprint`, and scored by `resolveBlueprintShortlist` with the weights published as `SHORTLIST_WEIGHTS` and documented in `prop-axes.mdx` § Blueprint shortlist weights. Three properties make this safe to add before the portal's decision set exists:

- **Affinity, not requirement.** Every term is additive and none filters, so a blueprint declaring no affinity scores exactly what it scored before, and a profile that has not reached the design-decision step scores exactly as it did before.
- **Omit, don't empty.** An empty array is a schema error — it declares nothing while looking like a declaration.
- **Unpopulated as of #2774.** All 13 library entries pass the schema with the fields absent. Deriving an affinity from an authored mood would be inventing a client-visible ranking input; the arrays get authored once the portal's decision set is real ([brik-client-portal#4973](https://github.com/brikdesigns/brik-client-portal/issues/4973)).
- **Authored in #2824 (operator-approved table, 2026-11-02).** Atmosphere affinity reads each entry's own visual devices (glow, photography, serif, illustration) against each atmosphere's decoration, never its moods. Deprecated atmospheres were re-mapped to `none`, and the resolver scores a deprecated pick as its replacement. The per-entry rationale lives in the #2824 PR body.

**What this amendment does not change.** Style remains the built axis — no new mode axis, no new token, no change to a selector or an emitted value. It writes down the values that already render and names where they live.

## Amendment — 2026-12-11 (the seven unmapped motion patterns get an axis, or a refusal)

**Trigger:** [#3500](https://github.com/brikdesigns/brik-bds/issues/3500), first ticket of [#3499](https://github.com/brikdesigns/brik-bds/issues/3499). The portal's reference capture names 13 motion patterns ([`motion-vocabulary.ts`](https://github.com/brikdesigns/brik-client-portal/blob/main/src/lib/reference-capture/motion-vocabulary.ts)). Seven carry `bds: null`, so a reference site that uses one lands in the inventory's `unmatched[]` list and the generated page drops it. Measured 2026-12-11 at portal `origin/main` b98cc2af3: `git show origin/main:src/lib/reference-capture/motion-vocabulary.ts | rg -c "bds: null"` → `7`.

> OPERATOR SAID 2026-12-11 (Claude Code chat, `f7088521-beb1-40aa-bea6-ba54128395fe.jsonl:125`): "let's continue with next steps - please scope and file"

> OPERATOR SAID 2026-12-11 (Claude Code chat, `f7088521-beb1-40aa-bea6-ba54128395fe.jsonl:326`): "let's continue - what's next?"

The rows below are the agent's call under those two go-aheads; the operator has not reviewed them row by row. `AGENT DECIDED (revisable)`: every row of B1 — evidence: B4 and the cited files — revert: edit the row before its renderer ticket starts.

### B1. One row per pattern

| Portal pattern | Axis | Value | Renders through | Ticket |
|---|---|---|---|---|
| `kinetic-type` | `reveal` (existing) | `kinetic` | `BlockReveal`, as a fifth preset on the section heading | [#3504](https://github.com/brikdesigns/brik-bds/issues/3504) |
| `parallax` | `scrollMotion` (new) | `parallax` | one shared scroll-motion runtime | [#3501](https://github.com/brikdesigns/brik-bds/issues/3501) |
| `scroll-zoom` | `scrollMotion` (new) | `zoom` | the same runtime | [#3502](https://github.com/brikdesigns/brik-bds/issues/3502) |
| `scroll-mask-reveal` | `scrollMotion` (new) | `mask-reveal` | the same runtime | [#3503](https://github.com/brikdesigns/brik-bds/issues/3503) |
| `ambient-loop` | `media` (existing) | `ambient` | `AmbientField`, as the section's background media | [#3505](https://github.com/brikdesigns/brik-bds/issues/3505) |
| `smooth-scroll` | none — page-level | `smoothScroll` on `ResolvedTheme` | the site layout, once per page (B3) | [#3506](https://github.com/brikdesigns/brik-bds/issues/3506) |
| `scroll-linked` | **not rendered** | — | — | — |

Why each lands where it does:

- **`kinetic-type` is an entrance.** It plays once when the heading enters view, which is what `reveal` already means. It joins `none | fade | rise | stagger` rather than opening an axis.
- **`parallax`, `scroll-zoom` and `scroll-mask-reveal` are tied to scroll position.** They run for as long as the section is on screen, so they are not entrances and not content motion. They get one new closed union, `scrollMotion: 'none' | 'parallax' | 'zoom' | 'mask-reveal'`, declared beside `BlueprintReveal` in `content-system/blueprints/astro/types.ts`. A section carries at most one value. One runtime serves all three; #3501 builds it and the other two add a preset.
- **`ambient-loop` is decoration behind content.** The Media axis already holds the nearest neighbour, `bg-video`, which that file documents as "an ambient autoplay/muted/loop video". `ambient` sits beside it and renders `AmbientField`.
- **`smooth-scroll` belongs to the page.** No section can own it, so it is not a section axis (B3).
- **`scroll-linked` is not rendered.** The capture raises it when it finds a scroll or view timeline at all (portal [`structure.ts:732`](https://github.com/brikdesigns/brik-client-portal/blob/main/src/lib/reference-capture/structure.ts#L732)). That names a browser mechanism, not an effect a designer picks. Where the effect is one BDS renders, the capture also raises `parallax`, `scroll-zoom` or `scroll-mask-reveal`, and that name carries it. An open "scroll-linked" value would be § What this ADR refuses' "motion as free text" under an enum's name.

### B2. Rails ([ADR-037](./ADR-037-astro-is-the-canonical-blueprint-rail.md))

ADR-037 § Decision: "Astro is the canonical blueprint rail", and "where the two disagree, Astro's implementation is the reference and React is brought to it."

| Value | Astro rail | React rail |
|---|---|---|
| `reveal: kinetic` | ships first; the reference | brought to it in the same ticket |
| `scrollMotion: parallax` · `zoom` · `mask-reveal` | ships first; the reference | brought to it in the same ticket |
| `media: ambient` | renders the still state only | animates |
| `smoothScroll` | ships | ships |

`media: ambient` is the one split. `AmbientField` is a React component with no Astro twin (`components/ui/AmbientField/AmbientField.tsx`). The Astro rail renders its still state, the same documented divergence `contentMotion: animated-svg` already carries (#2533, `types.ts` § `BlueprintContentMotion`). An Astro twin is a separate ticket and is not owed by #3505.

### B3. `smooth-scroll` is a page-level option on `ResolvedTheme`

`smoothScroll?: boolean` is added to `ResolvedTheme` in `content-system/blueprints/astro/types.ts`, the one contract both rails share that describes the page rather than a section. That file owns it. Default is off. The site layout reads it and starts the scroll runtime once; no blueprint component reads it. The portal sets it from the inventory's `pageMotion`, never from a section.

### B4. Behaviour under `prefers-reduced-motion: reduce`

§ Enforcement 4 applies unchanged: every preset bakes the gate in, so a selected value cannot ship ungated.

| Value | Under reduced motion |
|---|---|
| `reveal: kinetic` | no split, no animation; the whole heading is present and static, as every `BlockReveal` preset already is. The heading keeps one accessible name in both states. |
| `scrollMotion` (all three) | the runtime does not start; the element sits in its resting position, at full size, unclipped |
| `media: ambient` | the still state `AmbientField` already paints (`AmbientField.reduced-motion.browser.test.ts`) |
| `smoothScroll` | the runtime does not start; the browser's native scroll is untouched |

In every row the reduced-motion state is also the no-JavaScript state.

### B5. Observed demand — thin; production counted 2026-12-12

§ What this ADR refuses holds that "a value earns its place by appearing in a shipped or referenced site." The count, by distinct reference site, from the portal's gap reader:

```sh
# in brik-client-portal, with NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY set for the target
npx tsx scripts/reference-bds-gaps.ts --json
```

| Pattern | Staging, detector, 2026-12-11 | Production, detector, 2026-12-12 | Production, legacy `animationInventory`, 2026-12-12 |
|---|---|---|---|
| `kinetic-type` | 0 of 3 sites | not measured (0 of 7 sites carry an inventory) | 0 of 6 sites |
| `parallax` | 0 of 3 sites | not measured | **2 of 6 sites** |
| `scroll-zoom` | 0 of 3 sites | not measured | 1 of 6 sites, ambiguous |
| `scroll-mask-reveal` | 0 of 3 sites | not measured | 0 of 6 sites |
| `scroll-linked` | 0 of 3 sites | not measured | 0 of 6 sites |
| `ambient-loop` | 0 of 3 sites | not measured | 0 of 6 sites |
| `smooth-scroll` | 0 of 3 sites | not measured | 0 of 6 sites |

- **Staging** (`lmhzpzobdkstzpvsqest`): 3 of 3 stored reference sites carry an inventory. The reader works: on the same run it returned five non-motion gaps (`other:single-column` on 3 sites, `bento-grid` on 1). No motion gap appears on any of the 3.
- **Production, detector** (`rnspxmrkpoukccahggli`): 0 of 7 stored reference sites carry an inventory, across 9 `discovery_reference_builds` task rows. The newest site was stored 2026-09-24, and the detector that writes `inventory` shipped in brik-client-portal#6575 (closed 2026-11-09). So every production site predates it: this column is unmeasured, not zero. It was read with the reader's own query and its own `siteInventorySchema` + `aggregateBdsGaps`, logged in as the read-only role `fleet_login_prod_read_ro` through the portal's `scripts/lib/prod-pooler.ts`. That role is agent-tier, so this read needs no Touch ID.
- **Production, legacy field.** Before the detector, each site stored `animationInventory.techniques[]`, free-text names written by the model that read the site, not a closed vocabulary. Six of the 7 sites are reference sites; the seventh is a Paper design file, so it is left out. `parallax` is named with a scroll trigger on 2 of 6: "parallax on scroll" (sagemontre.com) and "parallax image movement" (zafron.framer.website). The Paper file names it as well, and the client notes on that engagement ask for "Parallax, stagger, and fade-up". `scroll-zoom` maps loosely to 1 of 6, "arch/shape morph or scale on scroll" (centreup.ca): this could be a zoom, a morph or a mask, so it is not counted. No other technique on any of the 6 maps to the seven. Hover-only, load-time and route-transition techniques are outside this amendment's scope.
- **One committed capture** shows two of the seven: the portal fixture [`accrue-structure.json`](https://github.com/brikdesigns/brik-client-portal/blob/main/src/lib/reference-capture/__tests__/fixtures/accrue-structure.json) records `ambient-loop` and `smooth-scroll` once each, and none of the other five.

So one of the seven, `parallax`, has observed production sites behind it today. B1 fixes where each of the others would live; it does not by itself earn any of them a build.

**Build gate.** `AGENT DECIDED (revisable)`: a renderer ticket (#3501–#3506) starts only when production shows its pattern on at least 1 site. Until production sites carry a detector inventory, the legacy `animationInventory` column counts, but only when a technique names the pattern outright with a scroll trigger. The gate passes `parallax` ([#3501](https://github.com/brikdesigns/brik-bds/issues/3501)) on 2 of 6 sites. Every other ticket waits for a detector count. Evidence: the table above. Revert: delete this paragraph. A pattern still at 0 stays unbuilt, and its row in B1 stays a reservation.

**Gate lifted for `scroll-zoom`.** OPERATOR SAID 2026-12-22 (Claude Code, brik-bds, `78f30b13-1b0d-4d91-8373-c3574702e105.jsonl:276`): "lift the gate for scroll-zoom". [#3502](https://github.com/brikdesigns/brik-bds/issues/3502) ships without a production count; the renderer was already built. The gate still holds #3503–#3506.

**What this amendment does not change.** No type, component, token or CSS rule changes here. `BlueprintReveal`, `BlueprintMedia` and `ResolvedTheme` gain their members in the tickets B1 names, each with its renderer, because a value the dispatcher cannot reach cannot ship (#2012).

**Gate lifted for `smooth-scroll`.** OPERATOR SAID 2026-12-22 (Claude Code, brik-bds, `ddf32b0c-7096-49ec-a1a8-5f112d489593.jsonl:786`): "lift the gate for smooth-scroll". [#3506](https://github.com/brikdesigns/brik-bds/issues/3506) shipped in #3683 without a production count. Every other gated ticket is unchanged.

**Gate lifted for `scroll-mask-reveal`.** OPERATOR SAID 2026-12-22 (Claude Code, brik-bds, `78f30b13-1b0d-4d91-8373-c3574702e105.jsonl:1023`): "lift the gate for scroll-mask-reveal". [#3503](https://github.com/brikdesigns/brik-bds/issues/3503) ships without a production count, as the `mask-reveal` preset on the shared scroll-motion runtime. The gate still holds #3504 and #3505. Superseded for both by the entry below.

**Gate lifted for `kinetic-type` entrance.** OPERATOR SAID 2026-12-22 (Claude Code, brik-bds, `ddf32b0c-7096-49ec-a1a8-5f112d489593.jsonl:1100`): "Let's lift both". [#3504](https://github.com/brikdesigns/brik-bds/issues/3504) ships without a production count, as `reveal: 'kinetic'` through `BlockReveal`; the same answer lifted the gate for [#3505](https://github.com/brikdesigns/brik-bds/issues/3505).

**Gate lifted for `ambient-loop`.** OPERATOR SAID 2026-12-22 (Claude Code, brik-bds, `ddf32b0c-7096-49ec-a1a8-5f112d489593.jsonl:1100`): "Let's lift both" (answering the open call on #3504 and #3505: lift the ADR-039 build gate for ambient-loop). [#3505](https://github.com/brikdesigns/brik-bds/issues/3505) ships without a production count, as `media: 'ambient'` through `BlockMedia` / `_Media.astro`, rendering the existing `AmbientField`.

## Amendment — 2026-12-30 (`pin-horizontal` joins `scrollMotion`)

**Trigger:** [brik-client-portal#8931](https://github.com/brikdesigns/brik-client-portal/issues/8931), AC 1: "A `pin-horizontal` scroll motion and a scroll-collage gallery exist as BDS blueprint options, each with a Storybook story." The issue is filed, so the value is approved. Its demand is one shipped site: vale-partners hand-builds the pattern as `src/components/sections/AudiencePathwaysHScroll.astro`, on its home and services pages. That meets § What this ADR refuses: "a value earns its place by appearing in a shipped or referenced site."

`AGENT DECIDED (revisable)`: the rows below — evidence: the vale-partners section above and the browser tests in `scroll-motion.browser.test.ts` — revert: delete this section and the `pin-horizontal` member of `BlueprintScrollMotion`.

| Row | Decision |
|---|---|
| B1 | `scrollMotion` gains `pin-horizontal`: `'none' \| 'parallax' \| 'zoom' \| 'mask-reveal' \| 'pin-horizontal'`. It is a fourth preset on the same runtime, `scroll-motion.ts`, never a second runtime. The preset measures pin progress: 0 when the section's top meets the viewport top, 1 when its bottom meets the viewport bottom. It writes `--bds-scroll-motion-x`, the 0–1 share of the track's sideways travel. |
| Reader | Features `alternating-split` only. The section grows to one viewport per row, the rows sit side by side in a sticky track, and scrolling slides them sideways, first to last. Hero ignores the value; it has no rows to pin. |
| B2 | Astro ships first and is the reference; React is brought to it in the same ticket. Both rails carry the same pin CSS in the Features stylesheet. |
| B4 | Under `prefers-reduced-motion: reduce` and with no JavaScript the runtime does not start; below the tablet rung the pin CSS does not apply. In all three the rows stay stacked, as plain `alternating-split`. |
| Keyboard | Focus that lands in an off-screen row scrolls the page to that row's point in the pin, so a keyboard user never tabs into a panel they cannot see. |

## Amendment — 2026-12-30 (`collage` joins `scrollMotion`)

**Trigger:** [brik-client-portal#9092](https://github.com/brikdesigns/brik-client-portal/issues/9092), the scroll-collage half of [brik-client-portal#8931](https://github.com/brikdesigns/brik-client-portal/issues/8931) AC 1: "A `pin-horizontal` scroll motion and a scroll-collage gallery exist as BDS blueprint options, each with a Storybook story." The issue is filed, so the value is approved. Its demand is one referenced site: treehouse-pediatric-dentistry hand-builds the pattern as the CTA "scroll collage" in `src/pages/index.html` (lines 165–226): a 300vh track, a sticky stage, centred copy and photos that scrub out around it. That meets § What this ADR refuses.

`AGENT DECIDED (revisable)`: the rows below — evidence: the treehouse section above and the browser tests in `scroll-motion.browser.test.ts` — revert: delete this section and the `collage` member of `BlueprintScrollMotion`.

| Row | Decision |
|---|---|
| B1 | `scrollMotion` gains `collage`: `'none' \| 'parallax' \| 'zoom' \| 'mask-reveal' \| 'pin-horizontal' \| 'collage'`. It is a fifth preset on the same runtime, `scroll-motion.ts`, never a second runtime. It measures pin progress like `pin-horizontal` and writes `--bds-scroll-motion-reveal`: 0 at the start of the pin, eased (cubic out) to 1 at `COLLAGE_REVEAL_AT` (0.62), then held, so the finished collage rests on screen before the pin lets go. |
| Reader | Cta `default` only, from `section.items[].imageUrl` (up to six photos). The section grows to three viewports, the message sits in a sticky stage, and the photos fly out from its centre to fixed spots around it. Cta `split` and Hero ignore the value. It is built on Cta, not `GalleryMasonry`: the treehouse source is a CTA with its buttons in the centre, and the Cta block already owns that message. |
| B2 | Astro ships first and is the reference; React is brought to it in the same ticket. Both rails carry the same collage CSS in the Cta stylesheet. |
| B4 | Under `prefers-reduced-motion: reduce` and with no JavaScript the runtime does not start; below the tablet rung the collage CSS does not apply. In all three the photos sit in a static grid under the message, and the CTA works as plain `default`. |
| A11y | The photos are decorative: the photo group is `aria-hidden` and each image has empty `alt`. The message keeps its heading, copy and button in reading order. |

## Enforcement — the anti-hand-roll guardrails

The operator's constraint — "we can't afford to have agents hand-rolling components" — is enforced by four gates, each extending machinery that already runs. Hand-rolling is defined as: a generated site section containing a bespoke `<style>` block, `@keyframes`, an inline transition, a raw hex/px/duration literal, or a class/prop value outside the declared enums.

1. **Enum validation at generate-time.** Extend the `blueprintKey` enum gate (`known-keys.ts`) to `align` / `media` / `reveal` / `contentMotion`. An out-of-enum value fails the content generation, not the browser. **Budget:** new members in an existing schema; no new script.
2. **No-hand-roll lint.** Extend the existing token-guard / naming lints to fail any *generated* site section that carries a `<style>` block, `@keyframes`, an inline `transition:`/`animation:`, or a non-token hex/px/duration. **Budget:** rules added to lints already in pre-commit + CI; no new workflow.
3. **Coverage gate.** `BlueprintFallback` already emits a CI-greppable `data-blueprint-unknown-key`; promote it from a warning to a build failure so a missing blueprint blocks a deploy rather than silently degrading it. **Budget:** flip an existing grep from warn to fail.
4. **Reduced-motion by construction.** Every motion preset bakes the `prefers-reduced-motion` gate (via the existing `usePrefersReducedMotion` hook / CSS media query). An agent selecting a motion value cannot ship un-gated motion. **Budget:** internal to the motion primitives; no consumer surface.

Each gate names its budget per the session-contract rule; none adds a CI job.

## Consequences

- **`prop-axes.mdx` gains a blueprint-axis section** — `layout` / `align` / `media` / `motion` join `size` / `status` / `variant` / `appearance` as system axes, with a blueprint coverage matrix. This is the doc-update the operator flagged and is tracked as its own issue under #2309.
- **The section contract changes** (`astro/types.ts`): new enum fields, `animationSuggestion` removed. Both rails and the portal generator schema move together (ADR-037's one-block-two-rails discipline).
- **The portal generator learns the new axes** — its per-section pick widens from `blueprintKey` alone to `blueprintKey` + placement/media/motion enums. This is the assembly half ADR-037 left open and is what lets a generated page stand on its own instead of fail-closing to a hand-built mockup (`brik-client-portal` `dev-scaffold-site-worker.ts` reproduce-mode gate).
- **ADR-008 §3 is amended, not overturned** — the appearance/theme ban is its load-bearing half and stands; only the alignment clause is narrowed.
- **#2352 is unaffected in intent** — the React-rail adapter cleanup remains a naming-canon chore; whether the React rail survives at all is the separate ADR-037-revisit question, out of scope here.

## What this ADR refuses

- **Free-form style/config props.** No `className` pass-through on blueprints, no arbitrary `style` object, no open `layoutConfig`. Openness is hand-rolling wearing a prop's clothes.
- **A prop per pixel.** Axes are curated to the smallest set that spans real client demand; a value earns its place by appearing in a shipped or referenced site, not by being conceivable.
- **Motion as free text.** `animationSuggestion`-style prose is not a contract and is removed, not extended.
- **Catalog growth as the flexibility answer.** More blueprints is an additive lever (#2309), not a substitute for parameterizing the ones that exist.

## Alternatives considered

- **Keep ADR-008 §3 intact; deliver variance through tokens only.** Rejected: tokens recolor a fixed shape. It cannot produce "centered for A, left for B", which the operator named as a requirement.
- **Open config props (`align`, `columns` as free values, `className` escape hatch).** Rejected: reintroduces the reasoner. The whole point is an agent picking from a finite set, not composing.
- **More blueprints instead of more axes.** Rejected: N rigid blueprints look like N rigid blueprints; the combinatorial product of a few curated axes is what defeats cookie-cutter, at a fraction of the maintenance.
