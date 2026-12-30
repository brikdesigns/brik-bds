/**
 * Brik Content System (BCS) — public surface.
 *
 * The content vocabulary that pairs with the BDS visual vocabulary.
 * Consumed by the portal resolver, brand-strategy workers, and mockup
 * generation pipelines.
 *
 * Organization mirrors BDS:
 *   - vocabularies/ — locked enums (Personality, Voice, Visual Style, Industry)
 *   - schema/       — TypeScript types for pack authoring
 *   - industries/   — industry packs (data + narrative)
 *   - voices/       — voice patterns (rules, examples, pairings)
 *   - blueprints/   — layout + interaction pattern library shape
 */

export * from './vocabularies';
export * from './schema';
export * from './blueprints';
export {
  ATMOSPHERE_MANIFEST,
  getAtmosphereImportPath,
  getAtmosphereSafePairings,
  getSafePairingsForThemeMode,
  type AtmosphereAmbient,
  type AtmosphereManifestEntry,
  type AtmosphereSectionHooks,
  type SafePairing,
  type SurfaceProfile,
} from './atmospheres';
export type {
  IndustryPainPointEntry,
  IndustryKeywordEntry,
  IndustryCtaEntry,
} from './industries';
export {
  industryPacks,
  dental,
  realEstateRvMhc,
  realEstateCommercial,
  smallBusiness,
  getIndustryServices,
  getIndustryServicesCatalog,
  getIndustryPainPoints,
  getIndustryKeywords,
  getIndustryCtaApproved,
  getIndustryCtaRejected,
  getIndustryPaymentTypes,
  getIndustryInsuranceProviders,
  getIndustryConditions,
  getIndustryProcedures,
  getIndustryAmenities,
  getIndustriesForParent,
  getIndustryInsurancePlans,
  getIndustryFinancing,
} from './industries';
export {
  voicePatterns,
  approachable,
  authoritative,
  conversational,
  direct,
  empathetic,
  expert,
  poetic,
  witty,
} from './voices';
export {
  legalTemplates,
  getLegalTemplate,
  noticeOfPrivacyPractices,
  privacyPolicy,
  termsOfService,
  privacyPolicyGeneral,
  termsOfServiceGeneral,
  type LegalTemplate,
  type LegalTemplateField,
  type LegalTemplateKey,
  type LegalTemplateKeyAlias,
  type LegalReviewStatus,
  type LegalRegime,
} from './legal-templates';
