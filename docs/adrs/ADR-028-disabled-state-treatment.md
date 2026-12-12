# ADR-028 — Disabled treatment is chosen by whether the control paints its own fill

**Status:** Accepted (2026-08-04) — the **boundary rule** and its consequence that `Button` / `FilterButton` / `FilterToggle` keep today's grey-pill look are ratified by the owner. Supersedes the "pending ratification" framing. The narrower question #1667 posed — "should the 3 adopt the fade?" — is answered **no** by measurement, not by taste (§ Decision pt-1). **Amended 2026-08-06** — § Amendment: the mechanism is gated structurally, not by pixels, driven by [#1697](https://github.com/brikdesigns/brik-bds/issues/1697). **Amended 2026-11-05** — § Amendment §3: sub-part and surface-token faders are measured, and the measurement is gated, driven by [#1742](https://github.com/brikdesigns/brik-bds/issues/1742). **Amended 2026-11-08** — § Amendment §4: each of the eight is decided, swap or stay on the fade, driven by [#3016](https://github.com/brikdesigns/brik-bds/issues/3016).
**Date:** 2026-08-04
**Supersedes:** —
**Superseded by:** pt-2 and Amendments §1–§4 by § Amendment 2026-11-29 (#3338)
**Owner:** Nick Stanerson
**Related:** [#1667](https://github.com/brikdesigns/brik-bds/issues/1667) (this decision); [#1687](https://github.com/brikdesigns/brik-bds/issues/1687) (the fade-cohort follow-up § Consequences pt-2/pt-3 scope); [#1682](https://github.com/brikdesigns/brik-bds/issues/1682) (umbrella); [#1571](https://github.com/brikdesigns/brik-bds/issues/1571) (the invisible disabled Button that started this — added the pairing that gates the token swap); [#1503](https://github.com/brikdesigns/brik-bds/issues/1503) (FilterButton); [#1666](https://github.com/brikdesigns/brik-bds/issues/1666) (FilterToggle coverage); [ADR-015](./ADR-015-brand-primary-aa-large-contrast-policy.md) (brand-primary gated AA-large — the 3.78:1 that leaves the fade no headroom); [ADR-016](./ADR-016-small-primary-button-contrast.md) (the same headroom problem for enabled labels); [Color Pairings](../../docs-site/content/docs/foundation/color-pairings.mdx); `tokens/contrast-pairings.json` (the gate this ADR shows has a blind spot)

## Context

BDS disables a control one of three ways. The inventory below is measured, not remembered — a selector-scoped scan of every `components/ui/**/*.css` rule whose selector survives stripping `:not(…)` groups (so `:hover:not(:disabled)` does not count as a disabled rule):

<!-- lint-mdx-tokens-ignore-start — historical: token names as spelled when this ADR was decided -->

| Mechanism | Components | What it does |
|---|---|---|
| **Token swap** | **3** — `Button`, `FilterButton`, `FilterToggle` | Repaints the control: `background-color: var(--background-disabled)`, `color: var(--text-disabled)` (Button also `border-color: var(--border-disabled)`) |
| **Opacity fade** | **26** — `AddressInput`, `Checkbox`, `Checklist`, `Chip`, `CloseButton`, `CompletionToggle`, `DatePicker`, `FileCard`, `FileUploader`, `InteractiveListItem`, `Menu`, `NumberInput`, `Pagination`, `Radio`, `SegmentedControl`, `Select`, `SelectableMediaTile`, `ServiceTagPicker`, `Slider`, `Stepper`, `TabBar`, `Tag`, `TextArea`, `TextInput`, `TimePicker`, `ToggleSwitch` | Keeps the enabled colours, fades the whole control |
| **Muted-text swap** | **3** — `NavItem`, `DatePicker` (day), `Stepper` | `color: var(--text-muted)`, no fill change. `DatePicker`/`Stepper` also fade; `NavItem` ([`NavItem.css:36`](../../components/ui/NavItem/NavItem.css)) does not |

<!-- lint-mdx-tokens-ignore-end -->

#1667 framed this as two mechanisms and proposed the fade as the safe one, on the grounds that *"the contrast ratio degrades predictably and can never collapse to 1:1, because foreground and background fade together."*

**That premise is true and irrelevant.** Never reaching exactly 1:1 is not the bar; `tokens/contrast-pairings.json` gates the disabled pairing at **AA-large (3:1)** — deliberately, because WCAG 1.4.3 exempts inactive components, so the target is legibility rather than conformance. The fade blows through 3:1 in most cases.

### Measured — what a fade actually produces

`opacity` composites **both** the fill and the label toward whatever is behind the control. If the label was white on a coloured fill and the page behind is white, the label stays white while the fill pales toward white. The ratio does not degrade gracefully; it falls off a cliff.

Reproduce with [`scripts/measure-disabled-contrast.mjs`](../../scripts/measure-disabled-contrast.mjs) (added by this ADR; it assembles the same light/dark cascade `contrast-gate` does, from the same four token files, so its ratios are directly comparable):

```bash
node scripts/measure-disabled-contrast.mjs            # 0.4 and 0.5
node scripts/measure-disabled-contrast.mjs --sweep    # 0.40 → 0.80
```

At `opacity: 0.4` (the value `--state-disabled-opacity` holds), against the AA-large 3:1 floor:

| Control | enabled | faded (light) | faded (dark) |
|---|---|---|---|
| Button primary | 3.78:1 | ✗ **1.68:1** | ✗ 2.19:1 |
| Button secondary | 15.39:1 | ✗ **2.39:1** | ✗ 2.01:1 |
| Button destructive | 3.48:1 | ✗ **1.63:1** | ✗ 2.10:1 |
| FilterButton / FilterToggle active | 3.78:1 | ✗ **1.68:1** | ✗ 2.19:1 |
| Button outline / ghost label (no fill) | 17.22:1 | ✗ 2.49:1 | ✓ 3.39:1 |
| **Token swap — what ships today** | — | **✓ 5.22:1** | **✓ 3.29:1** |

Three things follow:

1. **The fade is worse than the token swap for these three components at every alpha the sweep covers (0.40 → 0.80), and in light mode it never clears 3:1 at all** — `Button primary` peaks at **2.93:1** at 0.80, against 5.22:1 for the swap. A 15.39:1 enabled pair (`Button secondary`) lands at 2.39:1. `Button primary` starts at only 3.78:1 (ADR-015's AA-large brand policy), so there is no headroom to spend. Dark mode does cross 3:1 — but not until **0.65**, where it reads 3.07:1 against the swap's 3.29:1, and where a 65%-opaque control barely registers as faded.
2. **The failure is about fill, not about hierarchy.** Fill-less controls carrying `--text-primary` survive the fade — dark mode from 0.4, light mode from 0.5 up — because their "fill" already *is* the page, so only the label moves. Fill-less controls carrying `--text-muted` do not: they need 0.65 in light and **never clear 3:1 in dark within the sweep** (2.30:1 at 0.80), because `--text-muted` on the dark page is only 3.04:1 to begin with. Alpha cannot rescue that case; it needs a different token.
3. **The token swap is the treatment that was measured, and the fade is the one that never was.** `contrast-pairings.json` scores pairings by token name; it has no `alpha` field, so it cannot see a composited pair. The 26 fading components are unmeasured by construction — which is why the fade *looked* like the safe convention.

### Measured — the fade's own cohort is not passing either

The same script scores the existing fades. `Chip` is the closest precedent to a filled control that fades, and it is the one component already reading the token ([`Chip.css:86`](../../components/ui/Chip/Chip.css)):

| Control | enabled | faded @0.4 light | faded @0.4 dark |
|---|---|---|---|
| Chip primary | 17.22:1 | ✗ 2.49:1 | ✗ **1.00:1** |
| Chip secondary | 15.39:1 | ✗ 2.39:1 | ✗ 2.01:1 |
| TextInput placeholder | 6.90:1 | ✗ 1.88:1 | ✗ 1.35:1 |

So adopting "the majority convention" would have moved three measured-passing components into an unmeasured, mostly-failing cohort.

The `Chip primary` **dark 1.00:1** is a *separate, live* defect this measurement surfaced: `--text-inverse` and `--background-inverse` both resolve to `--color-grayscale-black` in the dark brand block ([`theme-brand-brik.css:92`](../../tokens/theme-brand-brik.css) and [`:125`](../../tokens/theme-brand-brik.css), same `:root[data-theme="dark"] .theme-brand-brik` rule opened at `:83`). It affects `Chip --primary` and `Button --inverse` **enabled**, not only disabled, and it is invisible to the gate because that pairing is absent from `contrast-pairings.json`. Filed separately — it is the #1571 shape in a different pair, and not this ADR's decision.

### Measured — the consumer contract is a re-theme, not a usage

#1667 weighed the change as "visible across 6 consumer repos" and flagged that `--background-disabled` / `--text-disabled` / `--border-disabled` "would have no remaining consumer in BDS, though external consumers may reference them."

A sweep of every repo on this machine — `brikdesigns`, `brik-events`, `brik-templates`, `brik-website-themes`, `product/*`, `web/*`, excluding `node_modules`/`dist`/`.next` — separates two kinds of reference:

- **Consumption** (`var(--background-disabled)` in consumer CSS/TSX): **zero hits.** No consumer paints with these tokens directly; only the three BDS components do.
- **Definition** (`--background-disabled:` in a consumer theme): **`brik-client-portal` overrides all three.** `src/styles/theme-brik-portal.css:249,251,252` re-pins the dark trio, and `public/themes/theme-renew.css:194,206,328,404` does the same for the Renew theme (mirrored in the retired `renew-pms`).

So the tokens **do** carry an external contract, the opposite of #1667's guess about which direction the coupling runs: consumers do not *use* them, they *retune* them. Retiring the names would silently strand those overrides — a portal theme would keep declaring a token nothing reads, and its disabled Buttons would revert to BDS defaults with no error anywhere.

The portal also documents the token swap as its own standard: `CODING-STANDARDS.md:196` lists `opacity: 0.5` for disabled states in the **wrong** column, with "Use `--background-disabled`, `--text-disabled` tokens" as the right answer. Adopting the fade in BDS would put the design system in direct conflict with a consumer's written rule.

Independently, the portal's dark override measures **1.83:1** (`--text-disabled` `#5a5a5a` on `--background-disabled` `#333333`) — the #1571 defect reproduced at the consumer layer, on values BDS does not own and its gate cannot see. Filed separately; it is evidence that pt-1's pairing entry needs a consumer-side equivalent, not a reason to change the mechanism.

None of this forces the grey pill. It is why this remains a decision: the mechanism measures well and is contractually load-bearing, so the only live argument for changing it is design taste.

## Decision

**The disabled treatment is chosen by one structural property: does the control paint its own fill?**

1. **A control that paints its own fill keeps the token swap.** `Button`, `FilterButton`, `FilterToggle` do **not** adopt the fade. Their `--background-disabled` / `--text-disabled` / `--border-disabled` treatment stands, and the `contrast-pairings.json` entry added by #1571 is what keeps it honest — **it must never be removed.** Fading a filled control composites its label and its fill toward the same backdrop; the measurement above shows that ends below the 3:1 floor in every case, including one that started at 15:1.

2. **A control with no fill of its own uses the fade**, standardised on `var(--state-disabled-opacity)` rather than a hardcoded literal. "No fill of its own" means the page or an ancestor surface shows through — inputs, checkboxes, radios, switches, icon buttons, ghost/outline labels.

3. **The two mechanisms are not ranked.** Neither is "the convention"; each is correct for one shape. A new component picks by asking whether it has a fill, not by counting precedents. This ADR is the answer to "which one do I use" — do not re-derive it from `rg -c`.

4. **The muted-text swap is not a third mechanism.** `color: var(--text-muted)` without a fill change is the fade's failure mode written by hand: it darkens the label toward the backdrop while the backdrop stays put. `NavItem`, `DatePicker` (day), and `Stepper` are drift, to be reconciled into pt-2 (follow-up below).

5. **`--background-disabled` / `--text-disabled` / `--border-disabled` stay in the registry.** They have three in-repo consumers under pt-1, they are a published part of `dist/tokens.css`, and `brik-client-portal` overrides all three in two of its theme files — so they are a consumer-theming surface, not a BDS implementation detail.

### The consolidation in pt-2 is not visually neutral — and is deliberately not in this ADR

#1667 notes that consolidating on `--state-disabled-opacity` "is worth doing either way." It is, but it is not free. Across the 26 fading components there are **28 disabled-scoped `opacity` rules**, and exactly **one** reads the token ([`Chip.css:86`](../../components/ui/Chip/Chip.css)). The other 27 hardcode a literal:

| Value | Rules |
|---|---|
| `0.5` | 18 |
| `0.4` | 7 |
| `0.6` | 2 |
| `var(--state-disabled-opacity, 0.4)` | 1 |

The token holds **0.4** ([`gap-fills.css:262`](../../tokens/gap-fills.css)) while the plurality of rules is **0.5**. Consolidating therefore either fades 18 rules' worth of controls further to 0.4 or retunes the token to 0.5 and lightens 7 — and the measurement says neither value clears the floor for every case.

Worse, **no single alpha fixes the cohort.** `--text-muted` fill-less controls never reach 3:1 in dark mode at any alpha the sweep covers (2.30:1 at 0.80), because `--text-muted` is only 3.04:1 against the dark page *enabled*. Those cases need the fade **plus** a foreground that is not `--text-muted`, or they need pt-1's token swap.

Picking that number and that token is a visible change to 26 components with its own baseline churn, so it is scoped out of this ADR rather than smuggled in. This ADR fixes the *rule*; the follow-up fixes the *values*.

## Alternatives considered

**A — The three adopt the fade (what #1667 proposed).** Rejected on measurement, not preference: 1.63–2.39:1 in light mode against a 3:1 floor, worse than the 5.22:1 they ship today, and it would have moved the two components that already caused #1571/#1503 back below the threshold those issues established. It also requires an exception list on day one — [`Button.css:270-276`](../../components/ui/Button/Button.css) already carves ghost/danger-ghost out of the *fill* because "a disabled fill turns them into a solid gray block," which is pt-1/pt-2's boundary discovered the hard way and hardcoded per-variant.

**B — Keep both, no rule.** Status quo. Rejected: it is what produced #1503 and #1571. With no stated boundary, "what do the other components do" is the only available heuristic, and it points at the majority — which is the wrong answer for a filled control.

**C — Per-variant disabled fill tokens** (`--background-disabled-brand`, `-negative`, …), so each filled variant desaturates its own hue instead of collapsing to grey. Rejected on cost and on ADR-015's headroom: a branded disabled fill has to stay ≥3:1 against its own label in both modes, which is the same constraint that already forces `Button primary` to AA-large when *enabled*. Revisit only if the grey pill is rejected on design grounds — it is the design-led answer, and it is a token-registry project, not a component PR.

**D — Fade, but composite against a known surface** (wrap the control so the backdrop is fixed). Rejected: it makes every disabled control's contrast a function of its container, which is exactly the property that makes the fade unmeasurable by a token-pair gate.

## Consequences

1. **`Button`, `FilterButton`, `FilterToggle` are unchanged.** No visual diff, no baseline regeneration, no consumer sync. #1667's "6 consumer repos" risk does not materialise.

2. **The fade cohort is knowingly unmeasured, and this ADR is where that stops being invisible.** Gating it needs an `alpha` field on `contrast-pairings.json` pairings plus compositing in `scripts/validate-themes.js`, and turning that gate on will fail immediately on the numbers in § Context. So the gate and the retune land together, as one follow-up — [#1687](https://github.com/brikdesigns/brik-bds/issues/1687), filed against #1682, carrying the measured floors: **0.5** clears `--text-primary` fill-less controls in both modes, and no alpha clears the `--text-muted` ones in dark, so those need a different foreground or pt-1's swap. Until then `measure-disabled-contrast.mjs` is the only instrument, and it reports rather than gates.

3. **Three components are out of compliance with pt-2 the moment this is ratified** — `NavItem`, `DatePicker` (day), `Stepper` (muted-text swap), plus the **27** rules hardcoding an opacity literal instead of the token. Reconciled by the same follow-up; not fixed here, because the correct literal is the thing the follow-up decides.

4. **`--background-disabled` / `--text-disabled` / `--border-disabled` are now known to be a consumer-theming surface, not BDS-internal.** Any future change to them is a consumer-sync change, because `brik-client-portal` overrides all three in two theme files. That is a new fact about the tokens, established here so the next session does not re-derive it from a `var()` grep — which returns zero and reads as "unused."

5. **Two defects surfaced by this measurement are filed separately, because neither is a disabled-state decision:**
   - `--text-inverse` and `--background-inverse` both resolve to `--color-grayscale-black` in the dark brand block → `Chip --primary` and `Button --inverse` render **1.00:1 enabled**. The second instance of the #1571 shape; the pairing is absent from `contrast-pairings.json`, which is why it was never caught.
   - The portal's own dark `--text-disabled` / `--background-disabled` override measures **1.83:1** — #1571 reproduced at the consumer layer, outside this repo's gate.

6. **`docs-site` interaction-states documentation is now incomplete, not wrong.** [`interaction-states.mdx:58`](../../docs-site/content/docs/foundation/interaction-states.mdx) shows `opacity: var(--state-disabled-opacity)` as *the* disabled pattern with no fill caveat. It gains pt-1's exception in the follow-up that settles the value, so the page changes once rather than twice.

7. **The `three-uses` instinct does not apply to token treatments.** ADR-004 counts usages to decide whether an abstraction is earned. This ADR is the counter-case: the majority treatment was the wrong one, and the count was the reason nobody checked. When a convention is a *rendering* choice, measure it; do not poll it.

## Amendment §1 — the mechanism is gated structurally, not by pixels (2026-08-06)

> Driven by [#1697](https://github.com/brikdesigns/brik-bds/issues/1697), which asked whether disabled states should get pixel coverage in the ADR-026 visual gate. Answers § Consequences pt-2's "knowingly unmeasured" with the measurement that now exists, and names the one that deliberately does not.

**Decision.** A disabled state is gated on two axes, and pixels are not one of them:

| Axis | Gate | What it catches |
|---|---|---|
| **Value** | `npm run contrast-gate` — the `alpha` field on `tokens/contrast-pairings.json` pairings composites the fade (#1687) | `--state-disabled-opacity` retuned below the measured **0.5** floor |
| **Mechanism** | `npm run lint-disabled-fade` — [`scripts/lint-disabled-fade.mjs`](../../scripts/lint-disabled-fade.mjs), wired in [`tokens-gate.yml`](../../.github/workflows/tokens-gate.yml) | a component hardcoding a literal again, dropping the fade, or reintroducing the pt-4 muted-text swap |
| **Pixels** | — none, deliberately | *nothing* — see below |

**Why the two-axis gate was incomplete without the second row.** #1687 pointed all 30 disabled-scoped `opacity` rules at the token and moved it 0.4 → 0.5. Nothing kept them there. `contrast-gate` scores the token's *value*, so it cannot see a component that stops *reading* it; the visual gate cannot see it either (below). Reverting `Checkbox.css:13` to `opacity: 0.4` was verified to leave `contrast-gate`, `lint-tokens`, `lint-theme-divergence`, and `lint-inline-var` all green, with no baseline to move — the new gate is the only thing that exits 1 on it. That is the same green-but-empty shape as the quota-exhausted Chromatic build (#1639) and the pre-`alpha` pairing set (#1687), and it is now the third instance closed rather than described.

**Why not pixels.** The visual gate captures **stories**, and ADR-010 Q2 routes `disabled` to an `argTypes` control rather than a story. So 27 of the 28 disabled states have no baseline: `tests/visual/__screenshots__/` holds **356** references and exactly one matches `disabled` — `components-button-disabled`, which exists only because #1571 needed it, and which belongs to the token-swap component pt-1 leaves untouched. Both routes that would close that gap contradict a ratified standard:

- **A cohort gallery story** is precisely the export shape [ADR-010 § Amendment §4](./ADR-010-storybook-axes-of-information.md) *reversed* on 2026-07-27 (#1489). #1697's write-up cited the axis-only-gallery exception as support for this route; that exception no longer exists, and `axis-gallery-story` hard-gates against its named form.
- **Capturing args-applied variants** makes the baseline set a function of the arg matrix rather than the sidebar. `disabled` is one boolean among many an `argTypes` panel carries (`loading`, `fullWidth`, icon slots), so the rule that admits it admits all of them — a combinatorial baseline count for states the structural gate already covers deterministically.

**What remains uncovered, and where it is written down.** A disabled fade that reads the right token at the right value can still be *positioned* wrongly — a layout regression inside a disabled control is invisible to both gates. That is accepted, and the honest statement of it lives in [`tests/visual/README.md` § What the suite cannot see](../../tests/visual/README.md), alongside the other three blind spots (pseudo-class states, non-default theme/viewport/browser, and #1696's whole-canvas mismatch floor). #1697's load-bearing AC was that this list exist at all, so that the next author cannot read a one-file baseline diff as "no visual impact" — which is exactly how #1687's own review had to be annotated by hand.

**Correction to § Context.** That table's inventory is pre-#1687: the fade cohort is now **27** components across **30** disabled-scoped rules, not 26 across 28. `NavItem` joined it when #1687 retired its muted-text swap (pt-4), and the "27 rules hardcoding a literal" of § Consequences pt-3 are all resolved. `npm run lint-disabled-fade -- --report` prints the live inventory, so the count above does not have to be trusted either.

## Amendment §2 — "paints its own fill" is a same-element, non-surface test (2026-08-07)

> Driven by [#1701](https://github.com/brikdesigns/brik-bds/issues/1701), which asked whether `Chip` and `Tag` should adopt the token swap and whether pt-1's boundary needed sharpening. It needed sharpening: the boundary as written was structurally unenforceable, and § Amendment §1's gate passed the one open violation of the rule it was named for.

**The gap.** §1's gate asserts pt-2 conformance — that a fade reads `var(--state-disabled-opacity)` rather than a literal. It never asserts pt-1, the rule that *picks* the mechanism. So `Chip` and `Tag` printed `✓` while being the two components § Context already flagged as filled-but-fading ("`Chip` is the closest precedent to a filled control that fades", measured at 1.00:1 and 2.01:1 dark). The ADR named its own counterexample, listed it in the fade cohort, and shipped.

**Decision.** pt-1's *"does the control paint its own fill"* resolves to three conjunctive tests, all mechanical:

1. **Same element.** The fill and the disabled state land on the same BEM element. `SegmentedControl`'s track paints `--background-secondary` but only the *item* ever carries `:disabled`, and that item is transparent — it is a correctly-faded fill-less control on a filled parent, not a violation.
2. **Same variant.** A `--modifier` that paints is only compared against a fade on the same modifier. Post-conversion `Tag` has `--solid` / `--muted` on the swap and `--subtle` on the fade, all on `.bds-tag`.
3. **Not a surface token.** A control painting `--surface-*`, `--background-primary`, `--background-input`, or `--text-input-bg` is materialising the surface it sits on. This is pt-2's *"the page or an ancestor surface shows through"* expressed as a token rather than inherited — a `TextInput` reading `--background-input` is the sentence pt-2 already wrote.

**Why test 3 is load-bearing.** A raw "declares a `background-color`" scan returns **20 of the 26** faders — the number #1701 was filed on. Seventeen of those paint a surface token. Gating them would have converted the entire input family against pt-2's explicit text; reporting them as violations while not gating would have been noise. The surface list above is this ADR's, not the gate's: extend it here first.

**What converted.** `Chip` (both variants) and `Tag` `--solid` / `--muted`. Faded, they measured 2.34:1 / 2.06:1 dark and 2.31:1 light against a 3:1 floor; the swap measures **5.22:1 light / 3.29:1 dark**. Only the `Chip --secondary` row was in `contrast-pairings.json` — the other three were invisible to `contrast-gate`, which is the same "unmeasured by construction" shape #1687 closed for the fade cohort.

**The foreground trap, recorded so it is not re-derived.** Moving `Chip --secondary`'s label to `--text-on-color-light` — the fix `Tag` and `SegmentedControl` already applied for this exact fill — improves the *enabled* pair (3.43:1 → 5.46:1) and makes the *faded* pair **worse** (2.34:1 → 2.06:1). Fading composites the label and the fill toward the same backdrop, so a foreground chosen for the enabled state is not evidence about the faded one. The mechanism had to change; the foreground could not save it. `node scripts/measure-disabled-contrast.mjs --alpha 0.5` reproduces all four numbers.

**What this amendment left unmeasured** — tracked in [#1742](https://github.com/brikdesigns/brik-bds/issues/1742), measured and gated by [§ Amendment §3](#amendment-3--the-two-unmeasured-populations-are-measured-and-the-measurement-is-gated-2026-11-05):

- **Sub-part fills** — `Pagination`'s arrow, `Slider`'s track and thumb. A fill inside a faded subtree, where nothing had measured whether the parent's single `opacity` is the same defect or acceptable composition.
- **Surface-token fills** — the components test 3 excludes. Covered by pt-2 in prose, never measured against it.

**Correction to § Amendment §1.** Its table's *Mechanism* row now covers pt-1 as well as pt-2; `lint-disabled-fade` exits 1 on a fill-bearing fader. Verified against the pre-fix tree: `node scripts/lint-disabled-fade.mjs --root <main>/components/ui` reports the four violations above, and 0 after conversion.

## Amendment §3 — the two unmeasured populations are measured, and the measurement is gated (2026-11-05)

> Driven by [#1742](https://github.com/brikdesigns/brik-bds/issues/1742). Amendment §2 ruled on the same-element, non-surface boundary and left sub-part fills and surface-token fills "reported but not gated" because nothing had measured them.

**What the measurement says.** pt-2's prose — "the page or an ancestor surface shows through" — is **not** safe by assumption. At `--state-disabled-opacity` 0.5, eight faded pairings fall below the 3:1 floor in at least one theme (13 of 20 pairing-theme results scored):

<!-- lint-mdx-tokens-ignore-start — historical: token names as spelled when this ADR was decided -->

| Pairing | Components | Light | Dark |
|---|---|---|---|
| `--text-on-color-dark` on `--background-brand-primary` | Pagination arrow, CompletionToggle (checked), TabBar box (selected) | 1.93 | 2.58 |
| `--background-brand-primary` on page | Slider progress + thumb border | 1.93 | 2.06 |
| `--text-muted` on `--background-input` | TextInput, TextArea, NumberInput, AddressInput, DatePicker, TimePicker placeholder | 2.24 | 1.62 |
| `--text-secondary` on `--background-input` / `--surface-primary` / `--background-primary` | Select placeholder, FileUploader hint, TabBar box (unselected) | 2.85 | pass |
| `--border-input` on page | CompletionToggle (unchecked) | 1.80 | 1.52 |
| `--border-secondary` on page | Slider track rail (already 1.32 enabled in light) | 1.14 | 1.52 |

<!-- lint-mdx-tokens-ignore-end -->

The input *value* (`--text-primary` on `--background-input`, 3.32 / 4.43) and the Stepper icon pass, so the assumption holds for the primary foreground and fails for the placeholder tier and for brand-filled sub-parts. The numbers reproduce with `node scripts/measure-disabled-contrast.mjs --alpha 0.5` and were recomputed independently of it. They are the same label-and-fill-toward-one-backdrop defect pt-1 describes, one level down.

**What this amendment does not decide.** Whether the fix is the pt-1 swap for these controls or a different opacity. The swap for the input family contradicts § Amendment §2 test 3; no single opacity fixes all eight (light brand pairs stay under 3:1 up to 0.80, dark muted-on-input never clears); and [ADR-015's 2026-09-12 amendment](./ADR-015-brand-primary-aa-large-contrast-policy.md) forbids darkening or bolding the label on a brand fill. That decision is [#3016](https://github.com/brikdesigns/brik-bds/issues/3016), made in § Amendment §4 below.

**What is gated.** The conversion half is unchanged: a root fill on a non-surface token must be on the swap. The new half is **measurement**. `lint-disabled-fade` exits 1 (`unmeasured-faded-fill`) on any fading component that paints a fill, sub-part or surface-token, and is not named in `components` on a faded (`alpha`) pairing in `tokens/contrast-pairings.json`. Gating the *conversion* of these populations would invent a boundary this ADR has not drawn; gating "nobody measured it" is the same unmeasured-by-construction class #1687 and #1701 closed, and it fails the moment a new fader appears with no faded pair behind it. It does not assert the pair passes — that is `contrast-gate`'s job, and a failing pair carries a tracked `lightException` / `darkException` (below).

**Tracked exceptions.** `contrast-pairings.json` could only track a dark-mode failure (`darkException`); all eight fail in light and five also in dark; light is where the only choices were failing the gate or leaving the pair unscored. `lightException` is its twin — same `{ issue, reason }` shape, an issue number required, applying to its own theme only — and every failing pair above carries one pointing at #3016.

**Correction to § Amendment §2.** `node scripts/measure-disabled-contrast.mjs --alpha 0.5` crashed on the `Tag muted` case, whose `--bds-background-status-neutral` was removed in #2957, so the "reproduces all four numbers" line was unrunnable. The case now measures `Tag subtle neutral` (`--bds-background-neutral-light` + `--bds-text-on-color-light`, 2.76 light / 3.88 dark) — the pair `Tag.css` paints today — so the "reproduces all four numbers" line no longer holds for that case — its historical figure was for the removed `--muted` pair. The script's copy of the cascade parser also lacked the comment-blanking `validate-themes.js` gained in #1965, so tokens declared after a brace in a comment (`--bds-background-neutral-light`) did not resolve; it now blanks comments the same way.

## Amendment §4 — each of the eight faded pairings is decided: swap, or stay on the fade with a stronger foreground (2026-11-08)

> Driven by [#3016](https://github.com/brikdesigns/brik-bds/issues/3016). Amendment §3 measured eight pairings under 3:1 and left the fix open.

**Rule applied.** A foreground or graphic that sits on a fill the control paints, or against the page where no fade can clear 3:1, takes the pt-1 swap, unfaded. A faded text pairing stays on the fade when a stronger existing text token clears the floor on its own. Every ratio below is measured (`node scripts/measure-disabled-contrast.mjs`, "after #3016" case); none is estimated.

<!-- lint-mdx-tokens-ignore-start — historical: token names as spelled when this ADR was decided -->

| Pairing | Components | Choice | Light | Dark |
|---|---|---|---|---|
| Brand label on brand fill | Pagination arrow, CompletionToggle (checked), TabBar box (selected) | Swap: `--text-disabled` on `--background-disabled`, unfaded | 1.93 → 5.22 | 2.58 → 3.29 |
| Brand graphic on page | Slider progress + thumb | Swap: `--text-disabled`, unfaded | 1.93 → 6.90 | 2.06 → 5.46 |
| Rail on page | Slider track rail | Unfaded `--border-secondary` | 1.14 → 1.32 (kept as exception) | 1.52 → 3.04 |
| Boundary on page | CompletionToggle (unchecked) | Unfaded `--border-input` plus `--background-disabled` fill | 1.80 → 3.84 | 1.52 → 3.04 |
| `--text-muted` placeholder on input fill | TextInput, TextArea, NumberInput, AddressInput, DatePicker, TimePicker | Stays on the fade; placeholder painted `--text-primary` | 2.24 → 3.32 | 1.62 → 4.43 |
| `--text-secondary` placeholder | Select | Stays on the fade; `--text-primary` | 2.85 → 3.32 | 3.90 → 4.43 |
| `--text-secondary` hint | FileUploader | Stays on the fade; `--text-primary` | 2.85 → 3.32 | 4.24 → 4.82 |
| `--text-secondary` label | TabBar (unselected, all non-on-color variants) | Stays on the fade; `--text-primary` | 2.85 → 3.32 | 4.24 → 4.82 |

<!-- lint-mdx-tokens-ignore-end -->

**What moves.**
- **§ Amendment §2 test 3 stands for the input family.** Those controls paint `--background-input`, a surface token, and stay on the fade.
- **§ Amendment §2 test 3 moves for exactly one control, CompletionToggle's unchecked box.** It paints `--background-input`, but its faded boundary cannot clear 3:1 (1.80 / 1.52); unfaded `--border-input` over a `--background-disabled` fill does (3.84 / 3.04). The carve-out is this one control's boundary and fill, not the fill rule in general.
- **#1687's 0.5 floor is not moved.** `--state-disabled-opacity` stays 0.5; no component's opacity changes.

**Why not retune the opacity.** 0.55 fixes only the three `--text-secondary` light rows (3.23). At 0.8 the brand label is still 2.93 light, muted on input is 2.54 dark, and `--border-input` is 2.78 / 2.30. A global change touches 28 fade components / 31 rules to fix three rows. After this change: 25 fade components / 28 rules, and 9 swap components.

**Tradeoff stated.** A disabled input's placeholder and value are now the same color (`--text-primary` at the fade). The disabled state no longer distinguishes empty from filled by color; the placeholder text itself still does. This is chosen over the swap because the swap would contradict test 3 for six components to fix a text pairing.

**Slider rail, light, stays a tracked exception.** Unfaded `--border-secondary` on the page measures 1.32 enabled. This is existing debt on the enabled rail, not something the disabled state introduced. No disabled token clears it without equalling the progress color, and `--border-input` (3.84 / 3.04) equals the dark rail color, so rail and fill would be indistinguishable. The dark exception is removed. `lightException` points at [#3056](https://github.com/brikdesigns/brik-bds/issues/3056), which owns the rail token.

**ADR-015 is not reopened.** The brand label stays `--text-on-color-dark`, never darkened or bolded, for the enabled state. The disabled swap replaces the brand fill itself, so no brand-fill label is left to darken.

**Consumer note.** `--background-disabled`, `--text-disabled` and `--border-disabled` keep their values. Slider and CompletionToggle clear 3:1 because `--text-disabled` is #5a5a5a in the Brik theme; a portal theme that overrides `--text-disabled` can break that, and `contrast-gate` scores only the Brik theme.

**Observations, not fixed here.**
- Checklist rows fade once and the CompletionToggle inside is also composited by that fade, so the swapped toggle is still faded in Checklist. Unmeasured.
- The faded selected `--text-brand-primary` label in TabBar tab and text variants measures 1.93 / 2.06 on the page. It is outside the eight and unmeasured.
- Slider's disabled progress is darker than the enabled brand fill. That follows from the 3:1 floor on a graphic.

## Amendment 2026-11-29 — the fade is retired; every disabled control swaps (#3338)

**Decision.** OPERATOR CHOSE 2026-11-29: Disabled → "Swap all to -disabled trio"; Focus ring → "Yes, `--bds-border-focus`" ([#3338](https://github.com/brikdesigns/brik-bds/issues/3338#issuecomment-7260935134)). The operator also said `-state` is not a valid naming segment, so the hand-written `--bds-state-disabled-opacity` and `--bds-state-focus` are deleted from `tokens/gap-fills.css`.

**What this supersedes.** pt-2 (the fade for a control with no fill of its own) and every amendment that tuned or measured it — §1's fade-value row, §2's fill-bearing-fader test, §3's surface-fader measurement, and §4's "stays on the fade" rows. pt-1 is now the only mechanism:

- Label, icon and placeholder take `--text-disabled`.
- Any outline takes `--border-disabled`.
- `--background-disabled` goes only where the control paints a fill of its own when enabled. A transparent control (menu item, tab, ghost label) stays transparent.

pt-4 stands: a `--text-muted` swap is still a violation.

**Gate.** `scripts/lint-disabled-fade.mjs` now fails any disabled-scoped `opacity` below 1, a literal or a token alike, and requires the trio. `opacity: 1` passes because it resets an enabled dim (TabBar's on-color variants). The `faded` pairings in `tokens/contrast-pairings.json` are deleted; the existing `--text-disabled` on `--background-disabled` pairing covers the swap. `scripts/measure-disabled-contrast.mjs` now measures a mechanism nothing ships; it stays as a report.

**Observations above that no longer apply.** Checklist's double fade and TabBar's faded brand label both came from the fade; neither exists now.
