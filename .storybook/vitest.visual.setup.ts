/**
 * Visual-regression hook for the `storybook` vitest project (ADR-026 Arm B).
 *
 * Loaded ONLY when VISUAL_GATE=1 (see vitest.config.ts) — the CI `visual` job
 * sets it inside a pinned Playwright container. Local runs never set it:
 * baselines are named per browser + platform, so a Mac-generated baseline is
 * a guaranteed false positive against the `linux` references in git.
 *
 * How it works: @storybook/addon-vitest already renders every story as a test
 * in real Chromium (`composedStory.run()` leaves the story mounted). This
 * afterEach screenshots the mounted result and compares it against the
 * committed reference in tests/visual/__screenshots__/.
 *
 * Baseline updates happen in CI via the `update-visual-baselines` workflow
 * (vitest --update in the same container), never from a dev machine.
 *
 * Also arms the #2119 missing-type gate (see the "Missing-type gate" section
 * below) — a per-story computed-style sweep folded into this SAME afterEach
 * rather than a new CI workflow. Budget: one eval + one widget init at
 * beforeAll (a one-time cost), then one extra `querySelectorAll('*')` DOM
 * walk per already-mounted story before its screenshot compare — no new job,
 * no new trigger.
 */
import { afterEach, beforeAll, expect, vi } from 'vitest';
import { commands, page } from '@vitest/browser/context';
import widgetSource from '../components/ui/BrikDevBar/widgets/inspect-widget.js?raw';

// Every face the gate renders, bundled by Vite instead of fetched from
// fonts.googleapis.com at run time (#1785). The gate used to hard-depend on a
// live network request from inside the CI container for its own determinism —
// the one dependency whose failure is indistinguishable from a real regression,
// because a fallback render diffs exactly like a changed component.
//
// Safe to swap because @fontsource ships the SAME BYTES Google serves. Verified
// per family, latin/400, sha256 of the woff2 from fonts.gstatic.com against the
// file in the package: poppins 7d93459d, open-sans 0e44026a, newsreader
// e6606781, source-sans-3 0f73f35e, ibm-plex-sans 3b646991, hind aca5dec4,
// playfair-display 1fe9ad5d, ibm-plex-mono 08949f72 — all 8 identical. Same
// bytes means same rasterisation, which is why this lands with ZERO baseline
// churn.
//
// These 8 are pinned to EXACT versions in package.json, not carets, and that is
// load-bearing rather than caution. @fontsource republishes when Google updates
// a family, so a caret would let a routine `npm update` swap the font bytes and
// silently shift every text baseline in the suite — arriving as hundreds of
// "regressions" with no code change to explain them. Pinned, a font update is an
// explicit dependency bump that a reviewer can pair with a baseline regen.
import '@fontsource/poppins/300.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/900.css';
import '@fontsource/open-sans/300.css';
import '@fontsource/open-sans/400.css';
import '@fontsource/open-sans/600.css';
import '@fontsource/open-sans/700.css';
import '@fontsource/newsreader/300.css';
import '@fontsource/newsreader/400.css';
import '@fontsource/newsreader/600.css';
import '@fontsource/newsreader/700.css';
import '@fontsource/source-sans-3/300.css';
import '@fontsource/source-sans-3/400.css';
import '@fontsource/source-sans-3/600.css';
import '@fontsource/source-sans-3/700.css';
import '@fontsource/ibm-plex-sans/300.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/700.css';
import '@fontsource/hind/300.css';
import '@fontsource/hind/400.css';
import '@fontsource/hind/500.css';
import '@fontsource/hind/600.css';
import '@fontsource/hind/700.css';
import '@fontsource/playfair-display/400.css';
import '@fontsource/playfair-display/600.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/900.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';

/**
 * Story tags that opt a story out of the visual gate:
 * - `no-visual` — JS-driven animation (e.g. lottie canvases) that never
 *   produces a stable screenshot; the pause CSS below can't freeze it.
 * - `interaction-test` — ADR-026 Decision 2's tag for `InteractionTest…`
 *   stories (wired by #1638); their value is behavioral, and their end
 *   states (open overlays mid-flow) aren't design surfaces.
 */
const SKIP_TAGS = ['no-visual', 'interaction-test'];

/**
 * Every family × weight imported above. Warmed eagerly in beforeAll: relying on
 * `document.fonts.ready` after render is a race (the swap can land between the
 * stability check and the reference compare — caught as a real flake on
 * foundation-navigation-archetypes). Keep in sync with the import block and
 * with preview-head.html. The Geist jsdelivr links are NOT mirrored: they 404
 * (verified 2026-08-02), so Geist deterministically never loads in Storybook
 * either.
 *
 * Droid Sans is deliberately absent, and its removal is a fix rather than a
 * regression in coverage. It has no @fontsource package, and it is retired from
 * Google Fonts — `fonts.google.com/metadata/fonts/Droid Sans` answers 404 and
 * the family is absent from the catalog list (verified 2026-08-12), so there is
 * no published license record to vendor a binary against. The legacy css2 route
 * still serves v19, which is exactly the problem: the gate's own assertion
 * below made a retired font a hard requirement, so the day Google stops serving
 * it every story in the suite fails at once.
 *
 * Nothing in the gate renders it. `spacious` is the only theme that names it
 * (design-tokens/themes/spacious/overrides.json heading + display), and that
 * theme has zero baselines (`ls tests/visual/__screenshots__ | grep -c
 * spacious` → 0). The token still references a retired family — tracked
 * separately, not fixed here.
 */
const FONT_WARMUP: Array<[family: string, weights: number[]]> = [
  ['Poppins', [300, 400, 600, 700, 900]],
  ['Open Sans', [300, 400, 600, 700]],
  ['Newsreader', [300, 400, 600, 700]],
  ['Source Sans 3', [300, 400, 600, 700]],
  ['IBM Plex Sans', [300, 400, 600, 700]],
  ['Hind', [300, 400, 500, 600, 700]],
  ['Playfair Display', [400, 600, 700, 900]],
  // Mono. Load-bearing for determinism, not just for looks — see the pin in
  // beforeAll. A webfont is the ONLY mono the gate can await (#1785).
  ['IBM Plex Mono', [400, 600]],
];

/**
 * Missing-type gate (#2119) — loads the SAME vanilla inspector engine the
 * `?inspect=1` runtime overlay uses (`components/ui/BrikDevBar/widgets/
 * inspect-widget.js`), for its `auditMissingType` computed-value check only.
 * See that file's own "Missing-type gate" doc comment for the detector design
 * (why font-family is the sole `isViolation` signal, why a pure-layout
 * wrapper is never flagged, and how it reuses `auditReady`/`isLintIgnored`
 * rather than a third parallel baseline alongside `lint-tokens.js` /
 * `auditProp`, #2170).
 *
 * The widget is a page-chrome IIFE (toolbar button, DevBar registration,
 * Google Fonts `<link>`, global mouse/keyboard listeners) that this gate does
 * NOT want mounted into a session that screenshots every story: a stray
 * toolbar pill would shift every baseline, and a live Google Fonts fetch from
 * inside the CI container is exactly the flaky live-network dependency #1785
 * removed from this same file. So before evaluating the source, this stubs
 * just enough state to short-circuit those side effects while still reaching
 * the `window.BrikInspect` exposure block:
 *   - `__BRIK_INSPECT_DEVBAR_HOST_MANAGED__` skips the widget's own DevBar
 *     self-registration (mirrors how the real Storybook InspectWidget takes
 *     over the slot).
 *   - A stub `window.BrikDevBar` defeats the widget's "no DevBar found, fall
 *     back to a standalone toolbar" `setTimeout` — `register`/`unregister`
 *     are no-ops, so nothing renders.
 *   - A `<link>` whose `href` already contains "Poppins" satisfies the
 *     widget's own idempotency check (`if
 *     (!document.querySelector('link[href*="Poppins"]'))`) with a
 *     fragment-only href, so no network request ever fires; the real webfont
 *     is already bundled by FONT_WARMUP above.
 * Run ONCE here in beforeAll — a one-time setup cost, not a per-story one.
 */
type MissingTypeAudit = { prop: string; computed: string; isViolation: boolean } | null;
type MissingTypeApi = {
  auditMissingType: (el: Element) => MissingTypeAudit;
  setLintIgnores: (list: Array<{ selector: string; property: string }>) => void;
  setActive?: (next: boolean) => void;
};
let missingTypeApi: MissingTypeApi | undefined;

async function loadMissingTypeGate() {
  const w = window as unknown as {
    __BRIK_INSPECT_DEVBAR_HOST_MANAGED__?: boolean;
    BrikDevBar?: { register: () => void; unregister: () => void };
  };
  const hadDevBar = 'BrikDevBar' in w;
  w.__BRIK_INSPECT_DEVBAR_HOST_MANAGED__ = true;
  w.BrikDevBar = w.BrikDevBar || { register() {}, unregister() {} };
  if (!document.querySelector('link[href*="Poppins"]')) {
    const shim = document.createElement('link');
    shim.rel = 'stylesheet';
    shim.href = '#bds-visual-gate-poppins-shim'; // fragment-only — never fetched
    shim.setAttribute('data-brik-poppins-shim', '');
    document.head.appendChild(shim);
  }
  // Enable via `data-auto-enable="1"` (the widget's AUTO_ENABLE path, read off
  // document.currentScript at inspect-widget.js:60), NOT `?inspect=1`. Both set
  // SHOULD_ENABLE so the widget runs and exposes auditMissingType — but
  // `?inspect=1` ALSO auto-ACTIVATES the overlay on load (inspect-widget.js:1871),
  // and an active inspector's capture-phase click handler (`onClick`, :1817)
  // calls preventDefault/stopPropagation on every click, swallowing the
  // userEvent interactions in every story's play function. That silently broke
  // ~30 interaction-test suites the first time this shipped. AUTO_ENABLE leaves
  // `active` false, so the (always-installed) handlers early-return and the
  // overlay never intercepts. A real <script> element is required, not eval():
  // the widget reads document.currentScript, which is null inside eval().
  const loader = document.createElement('script');
  loader.setAttribute('data-auto-enable', '1');
  loader.textContent = widgetSource;
  document.head.appendChild(loader);
  const exposed = (window as unknown as { BrikInspect?: Partial<MissingTypeApi> }).BrikInspect;
  if (!exposed?.auditMissingType || !exposed.setLintIgnores) {
    throw new Error('Missing-type gate (#2119): widget did not expose the expected hooks.');
  }
  // Belt-and-suspenders: force the overlay inert even if a future change adds
  // an on-load activation path — an active inspector intercepts play-function
  // clicks (see above). No-op when already inactive (the AUTO_ENABLE case).
  exposed.setActive?.(false);
  missingTypeApi = exposed as MissingTypeApi;
  // Shared exception baseline (same setLintIgnores/isLintIgnored primitives as
  // #2170's bds-lint-ignore bridge, not a new mechanism). Empty by design: the
  // two selectors #2119 tracked here — `.bds-collapsible-card__content` (#2178)
  // and `.bds-collapsible__content` (#2118) — now both carry real type tokens,
  // so the gate flags nothing and needs no exception. Add an entry ONLY for a
  // genuinely-tracked, deliberately-unfixed gap, with a comment pointing at its
  // cleanup issue.
  missingTypeApi.setLintIgnores([]);

  // Drop the load-time globals so they do not leak into the DevBar-widget
  // stories, which mount their OWN inspect/DevBar instances. Left set, the
  // host-managed flag makes the InspectWidget story's widget skip its DevBar
  // registration (a missing toolbar button → a real screenshot diff), and the
  // stubbed BrikDevBar defeats the EventsWidget / DevFeedbackWidget "With Dev
  // Bar" stories. The captured auditMissingType closure needs neither flag
  // after load — it reads getComputedStyle + the lint-ignore Set only.
  //
  // Wait past the widget's own 80ms "no DevBar → build standalone toolbar"
  // fallback (inspect-widget.js init) BEFORE removing the stub, so that check
  // still sees a DevBar and never renders a stray toolbar into every baseline.
  await new Promise((r) => setTimeout(r, 150));
  delete w.__BRIK_INSPECT_DEVBAR_HOST_MANAGED__;
  if (!hadDevBar) delete w.BrikDevBar;
  document.querySelector('script[data-auto-enable]')?.remove();
  document.querySelector('link[data-brik-poppins-shim]')?.remove();
}

beforeAll(async () => {
  // Pin the wall clock so any story that renders "today" is deterministic across
  // run dates (#2260). The DatePicker Default story opens the calendar with no
  // `value`, so DatePicker.tsx defaults `viewDate` to `new Date()` and highlights
  // `isToday` — its baseline was captured in August and reds the required
  // `visual` context on the first PR of every later month, because the day grid
  // for the new month differs. Faking only `Date` (not the timers) keeps
  // setTimeout/waitFor/userEvent in the play functions on the real clock, so
  // only the rendered date is frozen. Left installed for the whole run — every
  // screenshot must see the same "today". Mid-month, mid-week date chosen so no
  // grid renders a partial leading/trailing week edge case.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-06-15T12:00:00'));

  // The vitest browser runner serves its own tester page — Storybook's
  // .storybook/preview-head.html (which loads the brand webfonts) never runs
  // here. The import block at the top of this file replaces it, so the faces
  // arrive over the Vite dev server rather than a Google Fonts request.
  //
  // What that removes: this used to be ONE network fetch from inside the CI
  // container that every face depended on, and it failed silently. `onerror`
  // resolved the same promise as `onload`, and `document.fonts.load()` resolves
  // with an EMPTY array for a family it cannot find rather than rejecting. So a
  // failed or slow fetch produced a complete fallback render with no error
  // anywhere — the story just quietly used different fonts, at different advance
  // widths, and failed the pixel compare as a "regression". A retry-with-verify
  // made that loud, but the dependency was still there; bundling deletes it.
  //
  // The assertion below is KEPT even though the faces are now local. It is cheap,
  // and it still catches the case that actually matters: an import silently
  // dropped from the block above, or a @fontsource layout change that moves the
  // CSS files. Local does not mean guaranteed.

  // Force every face into the font cache BEFORE any story renders, so no
  // screenshot can catch a mid-swap frame.
  await Promise.all(
    FONT_WARMUP.flatMap(([family, weights]) =>
      weights.map((weight) =>
        document.fonts.load(`${weight} 16px "${family}"`),
      ),
    ),
  );

  // Assert rather than assume. `document.fonts.check` is true only once the face
  // is actually available, so this is the difference between "we asked for the
  // fonts" and "the fonts are here". Failing loudly here costs one obvious error;
  // failing silently costs a fake regression on an arbitrary story.
  const missing = FONT_WARMUP.flatMap(([family, weights]) =>
    weights
      .filter((weight) => !document.fonts.check(`${weight} 16px "${family}"`))
      .map((weight) => `${family} ${weight}`),
  );
  if (missing.length > 0) {
    throw new Error(
      `Visual gate: ${missing.length} bundled font face(s) never registered: ` +
        `${missing.join(', ')}. Every screenshot in this run would compare a ` +
        'fallback render against a real-typography baseline and fail as a bogus ' +
        'regression (#1785). These faces are bundled by Vite from @fontsource, not ' +
        'fetched — so this is no longer a network fault. Check that the family and ' +
        'weight have a matching import at the top of this file, and that the ' +
        '@fontsource package still ships per-weight CSS at `<pkg>/<weight>.css`.',
    );
  }

  // Freeze CSS motion so toMatchScreenshot's stable-screenshot detection
  // isn't chasing moving pixels. animation-play-state (not animation: none)
  // keeps animated elements at their current frame instead of unmounting
  // keyframe effects; transition-duration 0 makes interaction end states
  // land instantly; caret-color hides the blinking text cursor in inputs.
  //
  // The mono rule below is NOT what makes code spans deterministic, and it is
  // important not to read it that way — believing it did cost #1785 three fix
  // attempts. `storybook-overrides.css` styles inline code with
  //
  //     code:not([class*="language-"]):not(pre code) { font-family: … !important }
  //
  // which is specificity (0,1,3) against this rule's bare `code` at (0,0,1).
  // Both carry !important, so the stylesheet wins and this declaration has
  // never applied to an inline <code> in the gate's entire history. Measured,
  // not reasoned: a probe reading getComputedStyle on the InspectWidget span
  // reported `declared="ui-monospace, SFMono-Regular, …"` — the override's
  // stack, with no IBM Plex Mono in it — while this rule was present.
  //
  // That is why the real fix is in storybook-overrides.css, where every mono
  // stack now leads with "IBM Plex Mono" and falls back to "Liberation Mono"
  // (installed in the image) before the generic alias. Storybook and the gate
  // then agree on one face by construction instead of racing.
  //
  // This rule is kept only for `kbd, samp, pre, tt`, which the overrides do not
  // cover. `document.fonts.ready` below cannot substitute for any of it — it
  // settles @font-face webfonts, and says nothing about which family the
  // cascade picked.
  //
  // IBM Plex Mono, and the reason it is a WEBFONT is the whole fix. Naming a
  // system face here (the first attempt pinned Liberation Mono) does not work:
  // `document.fonts.load` above can only warm and await an @font-face, so a
  // system font is the one kind of font this gate cannot wait for. That left
  // the declaration racing the fontconfig lookup, and it lost intermittently —
  // the Liberation Mono pin was present in the tree the baselines were
  // regenerated from (ad37e2fd), yet tools-dev-feedback-widget-default matched
  // its PRE-pin baseline during that regen and then failed the gate at 2644 px
  // (run 31615511652). Same declaration, two different faces.
  //
  // IBM Plex Mono is warmed in FONT_WARMUP above like every other brand face,
  // so by the time any story renders it is in the font cache and cannot be
  // resolved to anything else. It also pairs with IBM Plex Sans, which the
  // brand already loads, and it replaces a mono that never actually worked:
  // preview-head.html's Geist Mono link is a jsdelivr 404 (see FONT_WARMUP).
  //
  // Liberation Mono stays as the next fallback — installed in the pinned image,
  // so even a failed webfont fetch lands on something deterministic rather than
  // back on the fontconfig coin flip.
  const style = document.createElement('style');
  style.id = 'bds-visual-freeze';
  style.textContent = `
    *, *::before, *::after {
      animation-play-state: paused !important;
      transition-duration: 0s !important;
      caret-color: transparent !important;
    }
    code, kbd, samp, pre, tt {
      font-family: 'IBM Plex Mono', 'Liberation Mono', ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace !important;
    }
    /* Undo storybook-overrides.css's canvas body font: the #2119 audit flags a
       slot by its computed family matching no token, so a token-font body
       would let every inheriting slot pass. Keeps the baselines' bare canvas. */
    body {
      font-family: initial !important;
    }
  `;
  document.head.appendChild(style);

  // Assert the mono face is USED, not only loaded (#1799). The check above
  // answers "is IBM Plex Mono available?"; it cannot see which family the
  // cascade hands an element, and that gap stayed green through all three
  // #1785 attempts — the face was loaded, and the overrides' inline-code rule
  // never asked for it. So probe each element the mono pin governs and read
  // back its resolved stack.
  //
  // The LEAD family must be IBM Plex Mono, not merely appear in the stack. The
  // browser renders the first available family, and the check above proves
  // this one is available, so lead === IBM Plex Mono means it renders. A face
  // listed after `ui-monospace` would pass a `contains` test and still lose on
  // any platform that resolves the alias.
  //
  // Mono only, by design. It is the one family the gate's own CSS pins, in the
  // freeze rule above and in storybook-overrides.css. The brand faces reach an
  // element only through `--bds-font-family-*` tokens, and the #2119 audit in
  // afterEach already fails a slot whose computed family matches no token.
  // Runs after the freeze <style> lands, since that rule is what covers
  // `kbd, samp, tt`.
  const MONO_FAMILY = 'IBM Plex Mono';
  const MONO_PROBES = ['code', 'pre code', 'pre', 'kbd', 'samp', 'tt'];
  const monoLost = MONO_PROBES.flatMap((path) => {
    const [rootTag, ...childTags] = path.split(' ');
    const root = document.createElement(rootTag);
    let leaf: HTMLElement = root;
    for (const tag of childTags) leaf = leaf.appendChild(document.createElement(tag));
    leaf.textContent = 'x';
    document.body.appendChild(root);
    const resolved = getComputedStyle(leaf).fontFamily;
    root.remove();
    const lead = resolved.split(',')[0].trim().replace(/^["']|["']$/g, '');
    return lead === MONO_FAMILY ? [] : [`<${path}> resolves to ${resolved}`];
  });
  if (monoLost.length > 0) {
    throw new Error(
      `Visual gate: ${monoLost.length} mono element(s) do not lead with ` +
        `"${MONO_FAMILY}", so the cascade never uses the loaded face (#1799):\n` +
        monoLost.map((m) => `  - ${m}`).join('\n') +
        '\nA higher-specificity !important rule is winning — #1785 lost three ' +
        'fixes to storybook-overrides.css doing exactly this. Lead that rule\'s ' +
        `stack with "${MONO_FAMILY}", or the gate falls through to the ` +
        'container\'s fontconfig alias and flakes between runs.',
    );
  }
  // ~30 faces still decode here, now off the Vite dev server rather than the
  // network. Kept generous rather than retuned: the timeout was never the
  // constraint, and lowering it is a separate measurement.

  // #2119 — one-time widget load; see loadMissingTypeGate's own doc comment.
  await loadMissingTypeGate();
}, 120_000);

/**
 * Read a value out of the gate's browser context (#1800), on a passing run.
 * Appends `{ label, value }` to visual-diag.jsonl (see vitest.config.ts); CI
 * uploads it as the `visual-diag-shard-N` artifact. `value` must be JSON.
 */
export async function gateDiag(label: string, value: unknown): Promise<void> {
  await (commands as unknown as Record<string, (...a: unknown[]) => Promise<void>>).gateDiag(label, value);
}

afterEach(async (ctx) => {
  // Only story tests carry storyId (set by @storybook/addon-vitest).
  const storyId = (ctx.task.meta as { storyId?: string }).storyId;
  if (!storyId) return;

  // A behavioral failure is already failing this test — a visual diff on top
  // of a broken render is noise.
  if (ctx.task.result?.errors?.length) return;

  // testStory() exposes the composed story on the test context.
  const story = (ctx as { story?: { tags?: string[] } }).story;
  if (story?.tags?.some((tag) => SKIP_TAGS.includes(tag))) return;

  // Webfonts load lazily per font-face use; don't screenshot mid-swap.
  await document.fonts.ready;

  // #2119 — one extra DOM walk over the already-mounted story before the
  // screenshot compare below. auditMissingType's own isTextLeaf check is the
  // cheap filter (a childNodes scan); the expensive computed-style /
  // rules-index work only runs for the (usually few) elements that pass it,
  // so this stays proportional to the story's real text-leaf count, not its
  // total node count.
  //
  // Scope is the FOUR NAMED BDS text slots the issue enumerates
  // (`__content`/`__body`/`__description`/`__caption`), NOT every element. A
  // BDS text slot owns its own font per the semantic-role rule (every
  // ContentBlock text slot declares `font-family: var(--font-family-*)`), so a
  // named slot that inherits instead is the exact bug class this gate exists
  // for. Walking all elements would instead flag every generic `<p>`/`<span>`/
  // `<a>`/`<button>` that legitimately inherits the ambient body font — which
  // in the vitest browser render is Storybook's own default stack, not Poppins,
  // so an unscoped walk reports the whole story as violations (measured).
  if (missingTypeApi) {
    const SLOT_SUFFIXES = ['content', 'body', 'description', 'caption'];
    const isNamedSlot = (el: Element): boolean => {
      for (const c of el.classList) {
        const m = /^bds-[a-z0-9-]+__([a-z0-9]+(?:-[a-z0-9]+)*)/.exec(c);
        if (m && SLOT_SUFFIXES.includes(m[1])) return true;
      }
      return false;
    };
    const violations: string[] = [];
    for (const el of document.body.querySelectorAll(
      '[class*="__content"],[class*="__body"],[class*="__description"],[class*="__caption"]',
    )) {
      if (!isNamedSlot(el)) continue;
      const audit = missingTypeApi.auditMissingType(el);
      if (audit?.isViolation) {
        const label = (el as HTMLElement).className || el.tagName.toLowerCase();
        violations.push(`${label} — computed font-family: "${audit.computed}"`);
      }
    }
    expect(
      violations,
      `Missing-type gate (#2119): text-holding leaf slot(s) fell through to a ` +
        `non-token font-family (UA default) in story "${storyId}":\n` +
        violations.map((v) => `  - ${v}`).join('\n') +
        `\nApply a body/type token, or mark reviewed-as-intentional with a ` +
        `one-line CSS comment if children own the tokens. If this is a known, ` +
        `tracked gap, add { selector, property: 'font-family' } to the ` +
        `exception list in loadMissingTypeGate() with a comment pointing at ` +
        `its cleanup issue — do not silence it here.`,
    ).toEqual([]);
  }

  await expect
    .element(page.elementLocator(document.body))
    .toMatchScreenshot(storyId);
});
