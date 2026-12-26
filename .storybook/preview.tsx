import React, { useLayoutEffect, useState } from 'react';
import type { Preview, Decorator } from '@storybook/react-vite';
import { DocsContainer as DefaultDocsContainer } from '@storybook/addon-docs/blocks';
import { create } from 'storybook/theming';
import type { ViewportMap } from 'storybook/viewport';
import type { ThemeNumber } from '../tokens';
import { storybookThemes } from '../tokens/storybook-themes';
import { ATMOSPHERE_VALUES, DEPRECATED_ATMOSPHERES, type Atmosphere } from '../content-system/vocabularies/atmosphere';
import { atmosphereCssMap } from './atmosphere-css';

// Iconify — register Phosphor icon collection for offline/SSR use
import { addCollection } from '@iconify/react';
import phData from '@iconify-json/ph/icons.json';
addCollection(phData as Parameters<typeof addCollection>[0]);

// Dev widgets — inspector, rendered into the preview iframe
import { InspectWidget } from './InspectWidget';
import isChromatic from 'chromatic/isChromatic';

// Import token CSS in cascade order:
// 1. Figma tokens (SD output — primitives + semantic defaults), light then dark.
//    The generated Brik layer is a delta over Foundations dark, so without the
//    dark file Brik dark renders light text on dark fills (#2920).
// 2. Gap-fills (manual tokens not yet in Figma)
// 2b. Layout tier — device-fluid --bds-page-inset / --bds-section-padding-block
//    (ADR-042). Consumers get it in dist/tokens.css; without it here every
//    shell-band blueprint renders with 0 padding (#2740).
// 3. Brik Brand theme (light + dark) — generated from the Brand Kit (#2910, #2927)
// 4. Font Audit tool (client-sim theme for font-family validation)
// 5. BDS shared keyframe library (bds-spin, bds-pulse, bds-pop, etc.)
// 6. Prefix bridge — old bare names → `--bds-` (ADR-043, #2670). Consumers get
//    it appended to dist/tokens.css; without it here, Storybook renders a token
//    surface no consumer has, and the bare-name DevBar widgets resolve nothing.
// 7. Storybook overrides (Base mode spacing, UI fixes)
import '../tokens/figma-tokens.css';
import '../tokens/figma-tokens-dark.css';
// Expression modes — scoped to [data-mode-*] attributes, so inert until a story sets one (#3722)
import '../tokens/modes-borderradius.css';
import '../tokens/modes-borderwidth.css';
import '../tokens/modes-spacing.css';
import '../tokens/modes-typography.css';
import '../tokens/modes-width.css';
import '../tokens/gap-fills.css';
import '../tokens/layout-fluid.css';
import '../tokens/ratios.css';
import '../tokens/theme-brand-brik.generated.css';
import '../tokens/font-audit.css';
import '../tokens/animations.css';
import '../css/animations.css';
import '../css/premium-effects.css';
import './storybook-overrides.css';

// Hides one React 18 dev warning from lottie-react v3, and only that one.
// Rationale, the no-leak measurement behind it, and the test that keeps it
// honest: tests/suppress-lottie-callback-ref-warning.ts (brik-bds#2029).
import '../tests/suppress-lottie-callback-ref-warning';

/**
 * Build Storybook theme objects for the preview iframe.
 * This makes emotion-styled internal components (Canvas preview,
 * Source blocks, ArgTypes, ActionBar) respect our dark/light themes.
 */
const previewThemes: Record<string, ReturnType<typeof create>> = {};
for (const [themeNum, cfg] of Object.entries(storybookThemes)) {
  previewThemes[themeNum] = create({
    base: cfg.base,
    appContentBg: 'transparent',
    appPreviewBg: 'transparent',
    appBorderColor: cfg.appBorderColor,
    barBg: cfg.barBg,
    barTextColor: cfg.barTextColor,
    barSelectedColor: cfg.barSelectedColor,
    barHoverColor: cfg.barHoverColor,
    textColor: cfg.textColor,
    textMutedColor: cfg.textMutedColor,
    colorPrimary: cfg.colorPrimary,
    colorSecondary: cfg.colorSecondary,
    inputBg: cfg.inputBg,
    inputBorder: cfg.inputBorder,
    inputTextColor: cfg.inputTextColor,
    fontBase: cfg.fontBase,
    fontCode: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
    appBorderRadius: 4,
  });
}

/**
 * Custom DocsContainer — dynamically applies the correct Storybook theme
 * to the preview iframe's emotion-styled components (Canvas preview,
 * Source blocks, ArgTypes, ActionBar) based on the selected BDS theme.
 */
const ThemedDocsContainer: typeof DefaultDocsContainer = (props) => {
  const [themeNum, setThemeNum] = useState('brik');
  const channel = props.context.channel;

  useLayoutEffect(() => {
    const handler = ({ globals }: { globals: Record<string, unknown> }) => {
      const num = globals?.themeNumber as string;
      if (num) setThemeNum(num);
    };
    channel.on('globalsUpdated', handler);
    return () => channel.off('globalsUpdated', handler);
  }, [channel]);

  // Apply theme class to body — pure MDX pages (Color, Typography, etc.)
  // don't embed stories, so the withTheme decorator never fires for them.
  // Without this, CSS vars stay stale when the user switches themes.
  useLayoutEffect(() => {
    const body = document.body;
    const html = document.documentElement;
    body.className = body.className.replace(/\btheme-\S+/g, '');
    if (themeNum === 'brik-dark') {
      body.classList.add('body', 'theme-brand-brik');
      html.setAttribute('data-theme', 'dark');
    } else if (themeNum === 'client-sim') {
      body.classList.add('body', 'theme-brand-brik', 'theme-client-sim');
      html.setAttribute('data-theme', 'light');
    } else if (themeNum === 'brik') {
      body.classList.add('body', 'theme-brand-brik');
      html.setAttribute('data-theme', 'light');
    } else {
      body.classList.add('body', `theme-${themeNum}`);
      html.removeAttribute('data-theme');
    }
    const isDark = storybookThemes[themeNum as ThemeNumber]?.base === 'dark';
    body.setAttribute('data-bds-dark', String(isDark));

    // Force dark overrides on emotion-styled elements (same as withTheme decorator)
    let darkStyle = document.getElementById('bds-theme-overrides') as HTMLStyleElement;
    if (!darkStyle) {
      darkStyle = document.createElement('style');
      darkStyle.id = 'bds-theme-overrides';
      document.head.appendChild(darkStyle);
    }
    if (isDark) {
      darkStyle.textContent = `
        .sbdocs-preview { border-color: var(--bds-border-secondary) !important; background: var(--bds-surface-primary) !important; }
        .docblock-argstable { border-color: var(--bds-border-secondary) !important; }
        .docblock-argstable th, .docblock-argstable td { border-color: var(--bds-border-muted) !important; color: var(--bds-text-primary) !important; }
        .docblock-argstable th { background: var(--bds-surface-primary) !important; }
        [class*="ActionBar"] button { color: var(--bds-text-muted) !important; }
      `;
    } else {
      darkStyle.textContent = '';
    }
  }, [themeNum]);

  const theme = previewThemes[themeNum] || previewThemes['brik'];
  return React.createElement(DefaultDocsContainer, { ...props, theme });
};

/**
 * Theme decorator — applies theme classes to the preview <body>
 * for immersive theming. The body carries .body.theme-X so theme
 * CSS variables cascade to the entire page.
 *
 * - Docs mode: stories render directly on the themed page (no wrapper)
 * - Canvas mode: a centering wrapper provides comfortable padding
 * - Canvas mode + `parameters.canvas: 'section'`: no wrapper, so a blueprint
 *   section spans the full viewport width as it does on a live site (#3715)
 */
const withTheme: Decorator = (Story, context) => {
  const themeNumber = (context.globals.themeNumber || 'brik') as ThemeNumber;
  const baseFont = (context.globals.baseFont || '16') as string;
  const animations = (context.globals.animations || 'on') as string;

  // Apply theme classes + toolbar globals to the preview iframe <body>.
  // Manager theming is handled primarily by the channel API in manager.tsx
  // (listens to globalsUpdated). The parent bridge below is a fallback.
  // useLayoutEffect runs synchronously before paint — no flash of old theme.
  useLayoutEffect(() => {
    const body = document.body;
    const html = document.documentElement;
    // Strip any previous theme classes
    body.className = body.className.replace(/\btheme-\S+/g, '');

    // Apply theme classes:
    // - brik + brik-dark: .theme-brand-brik + data-theme attr (light/dark)
    // - client-sim (Font Audit): .theme-brand-brik.theme-client-sim + data-theme="light"
    // - all others: .theme-X (no data-theme attribute)
    if (themeNumber === 'brik-dark') {
      body.classList.add('body', 'theme-brand-brik');
      html.setAttribute('data-theme', 'dark');
    } else if (themeNumber === 'client-sim') {
      body.classList.add('body', 'theme-brand-brik', 'theme-client-sim');
      html.setAttribute('data-theme', 'light');
    } else if (themeNumber === 'brik') {
      body.classList.add('body', 'theme-brand-brik');
      html.setAttribute('data-theme', 'light');
    } else {
      body.classList.add('body', `theme-${themeNumber}`);
      html.removeAttribute('data-theme');
    }

    // Set dark mode data attribute for CSS selectors that need light/dark branching
    const isDark = storybookThemes[themeNumber]?.base === 'dark';
    body.setAttribute('data-bds-dark', String(isDark));

    // Force dark mode overrides on emotion-styled Storybook elements.
    // Emotion injects CSS AFTER our stylesheets, winning specificity battles.
    // This <style> tag at the end of <head> runs after emotion, guaranteed to win.
    let darkStyle = document.getElementById('bds-theme-overrides') as HTMLStyleElement;
    if (!darkStyle) {
      darkStyle = document.createElement('style');
      darkStyle.id = 'bds-theme-overrides';
      document.head.appendChild(darkStyle);
    }
    if (isDark) {
      darkStyle.textContent = `
        .sbdocs-preview { border-color: var(--bds-border-secondary) !important; background: var(--bds-surface-primary) !important; }
        .docblock-argstable { border-color: var(--bds-border-secondary) !important; }
        .docblock-argstable th, .docblock-argstable td { border-color: var(--bds-border-muted) !important; color: var(--bds-text-primary) !important; }
        .docblock-argstable th { background: var(--bds-surface-primary) !important; }
        [class*="ActionBar"] button { color: var(--bds-text-muted) !important; }
      `;
    } else {
      darkStyle.textContent = '';
    }

    // Base font size — scales all rem-based tokens
    body.style.fontSize = `${baseFont}px`;

    // Animations toggle
    if (animations === 'off') {
      body.style.setProperty('--bds-duration-multiplier', '0');
      body.classList.add('bds-no-animations');
    } else {
      body.style.removeProperty('--bds-duration-multiplier');
      body.classList.remove('bds-no-animations');
    }

    // Note: Manager theming is handled by the channel API in manager.tsx
    // (globalsUpdated event). No DOM bridge needed.
  }, [themeNumber, baseFont, animations]);

  // Docs mode: render story directly on the themed page — no wrapper,
  // no extra padding layers. The body bg IS the story bg.
  if (context.viewMode === 'docs') {
    return <Story />;
  }

  // Section canvas: a blueprint section is full-bleed on a live site, so it
  // renders edge to edge here too. Opt-in per story, never keyed on
  // `layout: 'fullscreen'` — that is the global default for every story.
  if (context.parameters.canvas === 'section') {
    return <Story />;
  }

  // Canvas mode: center the story with padding for comfortable viewing.
  // No .body class here — the <body> element handles theme variables.
  return (
    <div
      style={{
        padding: 'var(--bds-padding-md)',
        minHeight: '100vh',
        width: '100%',
        boxSizing: 'border-box' as const,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Story />
    </div>
  );
};

/**
 * Atmosphere toolbar control — loads the chosen atmosphere's CSS into the
 * preview document, the same cascade layer a client site adds on top of its
 * theme. `none` removes the link, so the default renders pure theme tokens and
 * leaves visual baselines untouched. Atmosphere CSS targets `:root`, `body` and
 * `section[data-ambient]`, so a story only shows the effect when it renders a
 * `data-ambient` section (see Foundation/Atmospheres → Toolbar).
 */
const ATMOSPHERE_LINK_ID = 'bds-atmosphere-css';
const withAtmosphere: Decorator = (Story, context) => {
  const atmosphere = (context.globals.atmosphere || 'none') as Atmosphere;

  useLayoutEffect(() => {
    const existing = document.getElementById(ATMOSPHERE_LINK_ID);
    if (atmosphere === 'none') {
      existing?.remove();
      document.documentElement.removeAttribute('data-atmosphere');
      return;
    }
    const link = (existing as HTMLLinkElement | null) ?? document.createElement('link');
    link.id = ATMOSPHERE_LINK_ID;
    link.rel = 'stylesheet';
    link.href = atmosphereCssMap[atmosphere];
    if (!existing) document.head.appendChild(link);
    document.documentElement.setAttribute('data-atmosphere', atmosphere);
  }, [atmosphere]);

  return <Story />;
};

const preview: Preview = {
  globalTypes: {
    themeNumber: {
      name: 'Themes',
      description: 'BDS theme (bundled color, typography, spacing)',
      defaultValue: 'brik',
      toolbar: {
        icon: 'paintbrush',
        items: [
          { value: 'brik', title: 'Brik Brand' },
          { value: 'brik-dark', title: 'Brik Brand (Dark)' },
          { value: 'client-sim', title: 'Font Audit' },
        ],
        dynamicTitle: true,
      },
    },
    atmosphere: {
      name: 'Atmosphere',
      description: 'BDS atmosphere layer (orbs, glows, grain) on top of the theme',
      defaultValue: 'none',
      toolbar: {
        icon: 'starhollow',
        // Deprecated slugs emit zero CSS (two names for `none`) — not offered.
        items: ATMOSPHERE_VALUES.filter((slug) => !(slug in DEPRECATED_ATMOSPHERES)).map((slug) => ({
          value: slug,
          title: slug === 'none' ? 'None' : slug,
        })),
        dynamicTitle: true,
      },
    },
    baseFont: {
      name: 'Base Font',
      description: 'Root font size (scales all rem-based tokens)',
      defaultValue: '16',
      toolbar: {
        icon: 'grow',
        items: [
          { value: '14', title: '14px' },
          { value: '16', title: '16px' },
          { value: '18', title: '18px' },
          { value: '20', title: '20px' },
        ],
        dynamicTitle: true,
      },
    },
    animations: {
      name: 'Animations',
      description: 'Toggle CSS animations and transitions',
      defaultValue: 'on',
      toolbar: {
        icon: 'lightning',
        items: [
          { value: 'on', title: 'On' },
          { value: 'off', title: 'Off' },
        ],
        dynamicTitle: true,
      },
    },
    devWidgets: {
      name: 'Dev Widgets',
      description: 'Show the Brik DevBar + Inspect widget in the preview',
      // Default 'on' so the inspector is available to every visitor without
      // requiring the toolbar toggle. Flip to 'off'
      // via the wrench toolbar when a story needs a clean canvas (e.g. visual
      // regression snapshots).
      defaultValue: 'on',
      toolbar: {
        icon: 'wrench',
        items: [
          { value: 'on', title: 'On' },
          { value: 'off', title: 'Off' },
        ],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    withTheme,
    withAtmosphere,
    // Dev widgets — on by default (devWidgets global) so every visitor to
    // storybook.brikdesigns.com can inspect components. Suppressed under
    // Chromatic AND under the vitest browser runner (behavioral + ADR-026
    // visual gate) so no DevBar/Inspect chrome appears in visual-regression
    // snapshots;
    // toggle off via the wrench toolbar for a clean canvas locally.
    (Story, context) => (
      <>
        <Story />
        {context.globals.devWidgets === 'on' &&
          !isChromatic() &&
          !('__vitest_browser__' in globalThis) && <InspectWidget />}
      </>
    ),
  ],
  parameters: {
    options: {
      storySort: {
        // Curated sections (Overview, Foundation, Motion, Content System) pin
        // their own child order below. Every other category omits its child
        // list so `method: 'alphabetical'` sorts components automatically —
        // no hand-maintained per-section arrays to drift (#1444).
        method: 'alphabetical',
        order: [
          'Overview',
          [
            'Welcome',
            'Theme Switcher',
            'Health',
            ['Health Dashboard', 'Token Coverage', 'Contrast Compliance'],
          ],
          'Foundation',
          [
            'Aspect Ratios',
            'Atmospheres',
            'Navigation Archetypes',
            '*',
          ],
          // Assets promoted from Foundation/Assets to a top-level section
          // (2026-09-12) — the icon family, logo, avatar, image, and pattern
          // art are consumable primitives, not token/theming references, so
          // they read better as their own root section. Icon-family first.
          'Assets',
          [
            'icon',
            'icons',
            'animated-icon',
            'social-icon',
            'contact-icon',
            'logo',
            'avatar',
            'image',
            'texture',
            'brik-blocks',
            '*',
          ],
          'Motion',
          [
            'Overview',
            'Tiers',
            'Effects',
            'Vocabulary',
            '*',
          ],
          'Content System',
          [
            'Overview',
            'Industries',
            'Voices',
            'Vocabularies',
            'Compliance',
            '*',
          ],
          // Flat taxonomy per ADR-006 Part A. Navigation / Blueprints added 2026-07-22 (#1330);
          // Forms added 2026-07-29 (#1565, form family pulled out of Containers).
          // Content added 2026-09-10 (#2371, content-rendering components — prose, content-block,
          // section-header, marquee — grouped by role; distinct from the curated `Content System` BCS docs above).
          // Cards folded back into Containers 2026-09-10 (#2386, overrides the #1330 Cards/ split);
          // the card family + collapsible are bounded holders → Containers.
          // Assets (top-level, 2026-09-12) holds icon-family + logo + avatar + image + pattern art; Displays dissolved into Containers.
          // Component-bearing categories omit child lists — sorted
          // alphabetically by `method` above. `read-mode-page` lives in `Blueprints/`
          // (product page archetypes, ADR-006 amendment 2026-11-12, #2526).
          'Components',
          'Containers',
          // Charts added 2026-12-14 (own top-level, ADR-006 amendment): the data-visualization
          // family. The overview (selection guide) pins first; the charts sort alphabetically.
          'Charts',
          ['overview', '*'],
          'Forms',
          'Content',
          'Layouts',
          'Navigation',
          'Blueprints',
          'Tools',
          '*',
          'Deprecated',
        ],
      },
    },
    controls: {
      // The color matcher is name-based and OVERRIDES a component's own
      // `argTypes.onColor.control`, so it must not claim the boolean
      // surface-context props. `onColor` is established BDS vocabulary for
      // "render on a filled brand/dark surface" (TabBar, ContentBlock,
      // SectionHeader) — matched as a color it renders a colour picker for a
      // boolean and logs `Control of type color only supports string,
      // received "boolean"`. The `(?!on[A-Z])` guard excludes `onColor` /
      // `onBackground` while keeping `color`, `backgroundColor`, `textColor`,
      // `borderColor`; the case-sensitive prefix check is why this one drops
      // the `i` flag (`onlyColor` still matches).
      matchers: {
        color: /^(?!on[A-Z])\w*([Bb]ackground|[Cc]olor)$/,
        date: /Date$/i,
      },
    },
    layout: 'fullscreen',
    backgrounds: {
      disabled: true,
    },
    viewport: {
      options: {
        mobile: { name: 'Mobile', styles: { width: '375px', height: '667px' }, type: 'mobile' },
        tablet: { name: 'Tablet', styles: { width: '768px', height: '1024px' }, type: 'tablet' },
        desktop: { name: 'Desktop', styles: { width: '1280px', height: '800px' }, type: 'desktop' },
      } satisfies ViewportMap,
    },
    docs: {
      toc: true,
      container: ThemedDocsContainer,
      source: {
        type: 'dynamic',
        excludeDecorators: true,
        format: false,
      },
    },
  },
};

export default preview;
