/**
 * Service glyph key → Phosphor icon (#1888).
 *
 * Every ServiceTag glyph is a `ph:*` icon rendered through BDS `<Icon>`, the
 * same icon set and offline path as every other BDS component. Each literal
 * here sits under `components/`, so `npm run gen:icons` bundles it (and its
 * bold twin) into `components/icons.generated.json`: the glyph paints with no
 * runtime fetch, and `gen:icons:check` fails on a typo'd name.
 *
 * The keys are the glyph keys `resolveServiceIcon` returns and
 * `serviceIconOverrides` points at — unchanged from the retired SVG set, so a
 * consumer reading those keys sees no change. Each key starts with its line's
 * prefix (`SERVICE_LINE_GLYPH_PREFIX`); the convention test enforces it.
 *
 * The previous set was 45 Font Awesome 6.1.1 Pro Regular/Solid and Brands
 * glyphs set as Figma text and flattened (31 of them Pro-only), committed with
 * no source or licence record. Font Awesome's licence lets Pro icons be
 * embedded in a project but not shared as standalone copies, which a published
 * package of inlined SVGs comes close to, so #1888 replaced the set rather
 * than record it.
 * Each is replaced by the Phosphor icon with the same metaphor, except the two
 * platform logos (Google for listings, Facebook for social graphics): canon
 * keeps `ph:*-logo` out of BDS (brand marks are `SocialIcon`'s job), so those
 * read as a map pin and a share network instead.
 *
 * Several keys share one icon on purpose — they shared one Font Awesome glyph
 * too. Adding a glyph: add a `{prefix}-{name}` key here with a `ph:*` value,
 * then run `npm run gen:icons`.
 */
export const SERVICE_GLYPHS: Record<string, string> = {
  // Brand
  'brand-business-card': 'ph:person',
  'brand-business-cards-primary': 'ph:person',
  'brand-design': 'ph:seal',
  'brand-email-signature': 'ph:envelope-simple',
  'brand-guidelines': 'ph:check-circle',
  'brand-listings': 'ph:map-pin',
  'brand-logo': 'ph:crown',
  'brand-stationary': 'ph:pen',
  // Marketing
  'marketing-consulting': 'ph:chats',
  'marketing-design': 'ph:megaphone',
  'marketing-email': 'ph:envelope-simple',
  'marketing-email-signature': 'ph:envelope-simple',
  'marketing-landing-pages': 'ph:squares-four',
  'marketing-patient-experience': 'ph:heart',
  'marketing-social-graphics': 'ph:share-network',
  'marketing-swag': 'ph:t-shirt',
  'marketing-web-design': 'ph:globe',
  'marketing-website-experience': 'ph:tree-structure',
  // Information
  'info-design': 'ph:presentation',
  'info-digital-design': 'ph:globe',
  'info-infographics': 'ph:chart-pie',
  'info-intake-form': 'ph:file-text',
  'info-layout-design': 'ph:layout',
  'info-print-design': 'ph:printer',
  'info-sales-materials': 'ph:chart-bar',
  'info-signage': 'ph:signpost',
  'info-welcome-kit': 'ph:hand-waving',
  // Product
  'product-app-design': 'ph:device-mobile',
  'product-content-design': 'ph:pen',
  'product-design': 'ph:device-mobile',
  'product-design-systems': 'ph:cube',
  'product-enterprise-design': 'ph:package',
  // Back Office
  'back-office-audit': 'ph:magnifying-glass',
  'back-office-automated-workflow': 'ph:gear',
  'back-office-automation-ai': 'ph:robot',
  'back-office-business-solutions': 'ph:buildings',
  'back-office-consulting': 'ph:gear',
  'back-office-crm-data': 'ph:database',
  'back-office-customer-support': 'ph:headset',
  'back-office-design': 'ph:robot',
  'back-office-digital-file-organization': 'ph:archive',
  'back-office-journey-mapping': 'ph:map-trifold',
  'back-office-software-audit': 'ph:magnifying-glass',
  'back-office-sop-creation': 'ph:clipboard-text',
  'back-office-training-setup': 'ph:graduation-cap',
};
