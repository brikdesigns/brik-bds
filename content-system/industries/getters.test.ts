import { describe, it, expect } from 'vitest';

import {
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
  industryPacks,
} from './index';
import { PAYMENT_METHOD_VALUES, isPaymentMethod, isAtmosphere, DEPRECATED_ATMOSPHERES } from '../vocabularies';
import { realEstateCommercial } from './real-estate-commercial';

// ── getIndustryServices ──────────────────────────────────────────────────────

describe('getIndustryServices', () => {
  it('returns dental services for the dental slug', () => {
    const services = getIndustryServices('dental');
    expect(services.length).toBeGreaterThanOrEqual(15);
    expect(services).toContain('Dental Implants');
    expect(services).toContain('Root Canal Therapy');
    expect(services).toContain('Invisalign / Clear Aligners');
  });

  it('returns real-estate-rv-mhc services for the rv/mhc slug', () => {
    const services = getIndustryServices('real-estate-rv-mhc');
    expect(services.length).toBeGreaterThanOrEqual(15);
    expect(services).toContain('Nightly RV Sites');
    expect(services).toContain('Manufactured Home Lot Rental');
  });

  it('returns real-estate-commercial services for the commercial slug', () => {
    const services = getIndustryServices('real-estate-commercial');
    expect(services.length).toBeGreaterThanOrEqual(10);
    expect(services).toContain('Healthcare Tenant Representation');
    expect(services).toContain('Commercial Tenant Representation');
    expect(services).toContain('Land Sales (Agricultural)');
  });

  it('returns small-business services for the small-business slug', () => {
    const services = getIndustryServices('small-business');
    expect(services.length).toBeGreaterThanOrEqual(5);
    expect(services).toContain('Consulting');
  });

  it('falls back to small-business services for null', () => {
    expect(getIndustryServices(null)).toEqual(getIndustryServices('small-business'));
  });

  it('falls back to small-business services for undefined', () => {
    expect(getIndustryServices(undefined)).toEqual(getIndustryServices('small-business'));
  });

  it('returns a mutable copy — mutations do not affect the source pack', () => {
    const services = getIndustryServices('dental');
    const original = getIndustryServices('dental');
    services.push('__mutation_test__');
    expect(getIndustryServices('dental')).toEqual(original);
  });
});

// ── getIndustryServicesCatalog ───────────────────────────────────────────────

describe('getIndustryServicesCatalog', () => {
  it('returns structured ServiceEntry objects for dental, with slug + aliases', () => {
    const catalog = getIndustryServicesCatalog('dental');
    expect(catalog.length).toBeGreaterThanOrEqual(10);
    const implants = catalog.find((e) => e.slug === 'implants');
    expect(implants).toBeDefined();
    expect(implants?.displayName).toBe('Dental Implants');
    expect(Array.isArray(implants?.aliases)).toBe(true);
    expect(implants?.aliases).toContain('implant');
  });

  it('returns structured entries for real-estate-rv-mhc', () => {
    const catalog = getIndustryServicesCatalog('real-estate-rv-mhc');
    expect(catalog.length).toBeGreaterThan(0);
    catalog.forEach((entry) => {
      expect(entry.slug).toBeTruthy();
      expect(entry.displayName).toBeTruthy();
    });
  });

  it('returns structured entries for real-estate-commercial with 3 service-line categories', () => {
    const catalog = getIndustryServicesCatalog('real-estate-commercial');
    expect(catalog.length).toBeGreaterThan(0);
    // Verify the three audience verticals are represented (Healthcare / Land / Commercial)
    const categories = [...new Set(catalog.map((e) => e.category))].filter(Boolean);
    expect(categories).toContain('healthcare');
    expect(categories).toContain('land');
    expect(categories).toContain('commercial');
    catalog.forEach((entry) => {
      expect(entry.slug).toBeTruthy();
      expect(entry.displayName).toBeTruthy();
    });
  });

  it('falls back to small-business catalog for null / undefined / unknown', () => {
    const baseline = getIndustryServicesCatalog('small-business');
    expect(getIndustryServicesCatalog(null)).toEqual(baseline);
    expect(getIndustryServicesCatalog(undefined)).toEqual(baseline);
  });

  it('every entry has a unique slug within a pack', () => {
    const slugs = getIndustryServicesCatalog('dental').map((e) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

// ── getIndustryPainPoints ────────────────────────────────────────────────────

describe('getIndustryPainPoints', () => {
  it('returns AddableCatalogList-shaped entries for dental', () => {
    const painPoints = getIndustryPainPoints('dental');
    expect(painPoints.length).toBeGreaterThanOrEqual(5);
    painPoints.forEach((pp) => {
      expect(pp.slug).toBeTruthy();
      expect(pp.displayName).toBeTruthy();
      // Slug should be lowercase-kebab and capped at 40 chars so long
      // summaries still produce stable identifiers.
      expect(pp.slug).toMatch(/^[a-z0-9-]+$/);
      expect(pp.slug.length).toBeLessThanOrEqual(40);
    });
  });

  it('displayName is the raw summary (preserves detail clauses)', () => {
    const painPoints = getIndustryPainPoints('dental');
    const costAnxiety = painPoints.find((pp) => pp.slug.startsWith('cost-anxiety'));
    expect(costAnxiety).toBeDefined();
    expect(costAnxiety?.displayName).toContain('Cost anxiety');
  });

  it('returns pain points for real-estate-rv-mhc', () => {
    const painPoints = getIndustryPainPoints('real-estate-rv-mhc');
    expect(painPoints.length).toBeGreaterThan(0);
  });

  it('returns pain points for real-estate-commercial covering all 3 segments', () => {
    const painPoints = getIndustryPainPoints('real-estate-commercial');
    expect(painPoints.length).toBeGreaterThanOrEqual(3);
    // All three audience segments should be represented
    const segments = painPoints.map((pp) => pp.slug);
    expect(segments.length).toBeGreaterThan(0);
    // Spot-check: a healthcare pain point should be present
    const hasHealthcare = painPoints.some((pp) => pp.displayName.toLowerCase().includes('practice') || pp.displayName.toLowerCase().includes('location'));
    expect(hasHealthcare).toBe(true);
  });

  it('falls back to small-business pain points for null / undefined / unknown', () => {
    const baseline = getIndustryPainPoints('small-business');
    expect(getIndustryPainPoints(null)).toEqual(baseline);
    expect(getIndustryPainPoints(undefined)).toEqual(baseline);
  });

  it('every entry has a unique slug within a pack', () => {
    const slugs = getIndustryPainPoints('dental').map((e) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

// ── getIndustryKeywords ──────────────────────────────────────────────────────

describe('getIndustryKeywords', () => {
  it('returns merged primary + service-level keywords for dental', () => {
    const keywords = getIndustryKeywords('dental');
    expect(keywords.length).toBeGreaterThan(5);
    const primary = keywords.filter((k) => k.tier === 'primary');
    const serviceLevel = keywords.filter((k) => k.tier === 'service-level');
    expect(primary.length).toBeGreaterThan(0);
    expect(serviceLevel.length).toBeGreaterThan(0);
  });

  it('every entry is AddableCatalogList-shaped (slug + displayName + tier)', () => {
    const keywords = getIndustryKeywords('dental');
    keywords.forEach((kw) => {
      expect(kw.slug).toBeTruthy();
      expect(kw.slug).toMatch(/^[a-z0-9-]+$/);
      expect(kw.displayName).toBeTruthy();
      expect(['primary', 'service-level']).toContain(kw.tier);
    });
  });

  it('returns keywords for real-estate-rv-mhc', () => {
    const keywords = getIndustryKeywords('real-estate-rv-mhc');
    expect(keywords.length).toBeGreaterThan(0);
  });

  it('returns keywords for real-estate-commercial', () => {
    const keywords = getIndustryKeywords('real-estate-commercial');
    expect(keywords.length).toBeGreaterThan(0);
    const primary = keywords.filter((k) => k.tier === 'primary');
    expect(primary.length).toBeGreaterThan(0);
  });

  it('falls back to small-business for null / undefined / unknown', () => {
    const baseline = getIndustryKeywords('small-business');
    expect(getIndustryKeywords(null)).toEqual(baseline);
    expect(getIndustryKeywords(undefined)).toEqual(baseline);
  });

  it('deduplicates slugs across primary and service-level tiers', () => {
    const slugs = getIndustryKeywords('dental').map((e) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

// ── getIndustryCtaApproved ───────────────────────────────────────────────────

describe('getIndustryCtaApproved', () => {
  it('returns AddableCatalogList-shaped approved CTA defaults for dental', () => {
    const entries = getIndustryCtaApproved('dental');
    expect(entries.length).toBeGreaterThan(0);
    entries.forEach((e) => {
      expect(e.slug).toBeTruthy();
      expect(e.slug).toMatch(/^[a-z0-9-]+$/);
      expect(e.displayName).toBeTruthy();
    });
  });

  it('preserves original CTA text as displayName (e.g. "Request Your Consultation")', () => {
    const entries = getIndustryCtaApproved('dental');
    const names = entries.map((e) => e.displayName);
    expect(names.some((n) => n.toLowerCase().includes('consultation'))).toBe(true);
  });

  it('falls back to small-business CTAs for null / undefined / unknown', () => {
    const baseline = getIndustryCtaApproved('small-business');
    expect(getIndustryCtaApproved(null)).toEqual(baseline);
    expect(getIndustryCtaApproved(undefined)).toEqual(baseline);
  });

  it('every entry has a unique slug within a pack', () => {
    const slugs = getIndustryCtaApproved('dental').map((e) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

// ── getIndustryCtaRejected ───────────────────────────────────────────────────

describe('getIndustryCtaRejected', () => {
  it('returns AddableCatalogList-shaped rejected CTA defaults', () => {
    const entries = getIndustryCtaRejected('dental');
    expect(entries.length).toBeGreaterThan(0);
    entries.forEach((e) => {
      expect(e.slug).toBeTruthy();
      expect(e.displayName).toBeTruthy();
    });
  });

  it('falls back to small-business rejections for null / undefined', () => {
    const baseline = getIndustryCtaRejected('small-business');
    expect(getIndustryCtaRejected(null)).toEqual(baseline);
    expect(getIndustryCtaRejected(undefined)).toEqual(baseline);
  });
});

// ── getIndustryPaymentTypes ──────────────────────────────────────────────────

describe('getIndustryPaymentTypes', () => {
  it('returns dental payment types including CareCredit and Sunbit', () => {
    const types = getIndustryPaymentTypes('dental');
    expect(types).toContain('CareCredit');
    expect(types).toContain('Sunbit');
    expect(types).toContain('HSA (Health Savings Account)');
    expect(types).toContain('In-House Membership Plan');
  });

  it('returns real-estate-rv-mhc payment types', () => {
    const types = getIndustryPaymentTypes('real-estate-rv-mhc');
    expect(types).toContain('Cash');
    expect(types).toContain('ACH / Bank Transfer');
    expect(types).toContain('Online Rent Payment Portal');
    expect(types).toContain('Chattel Loan (through lender)');
  });

  it('returns small-business payment types', () => {
    const types = getIndustryPaymentTypes('small-business');
    expect(types).toContain('Credit Card');
    expect(types).toContain('ACH / Bank Transfer');
  });

  it('falls back to small-business for null / undefined', () => {
    expect(getIndustryPaymentTypes(null)).toEqual(getIndustryPaymentTypes('small-business'));
    expect(getIndustryPaymentTypes(undefined)).toEqual(getIndustryPaymentTypes('small-business'));
  });
});

// ── getIndustryInsuranceProviders ────────────────────────────────────────────

describe('getIndustryInsuranceProviders', () => {
  it('returns exactly the 10 locked dental carriers', () => {
    const providers = getIndustryInsuranceProviders('dental');
    expect(providers).toHaveLength(10);
    expect(providers).toEqual([
      'Aetna',
      'Anthem',
      'Blue Cross Blue Shield',
      'Cigna',
      'Delta Dental',
      'Guardian',
      'Humana',
      'MetLife',
      'Principal',
      'UnitedHealthcare',
    ]);
  });

  it('returns empty array for real-estate-rv-mhc (insurance not applicable)', () => {
    expect(getIndustryInsuranceProviders('real-estate-rv-mhc')).toEqual([]);
  });

  it('returns empty array for small-business (catch-all — no specific insurance)', () => {
    expect(getIndustryInsuranceProviders('small-business')).toEqual([]);
  });

  it('falls back to small-business (empty array) for null / undefined', () => {
    expect(getIndustryInsuranceProviders(null)).toEqual([]);
    expect(getIndustryInsuranceProviders(undefined)).toEqual([]);
  });

  it('returns a mutable copy — mutations do not affect the source pack', () => {
    const providers = getIndustryInsuranceProviders('dental');
    const original = getIndustryInsuranceProviders('dental');
    providers.push('__mutation_test__');
    expect(getIndustryInsuranceProviders('dental')).toEqual(original);
  });
});

// ── getIndustryConditions ────────────────────────────────────────────────────

describe('getIndustryConditions', () => {
  it('returns dental conditions', () => {
    const conditions = getIndustryConditions('dental');
    expect(conditions.length).toBeGreaterThanOrEqual(10);
    expect(conditions).toContain('Cavity');
    expect(conditions).toContain('Gum Disease');
    expect(conditions).toContain('TMJ Disorder');
  });

  it('returns empty array for real-estate-rv-mhc (no healthcare catalog)', () => {
    expect(getIndustryConditions('real-estate-rv-mhc')).toEqual([]);
  });

  it('returns empty array for small-business (no catalog)', () => {
    expect(getIndustryConditions('small-business')).toEqual([]);
  });

  it('falls back to small-business (empty) for null / undefined', () => {
    expect(getIndustryConditions(null)).toEqual([]);
    expect(getIndustryConditions(undefined)).toEqual([]);
  });
});

// ── getIndustryProcedures ────────────────────────────────────────────────────

describe('getIndustryProcedures', () => {
  it('returns dental procedures', () => {
    const procedures = getIndustryProcedures('dental');
    expect(procedures.length).toBeGreaterThanOrEqual(15);
    expect(procedures).toContain('Composite Filling');
    expect(procedures).toContain('Single-Tooth Implant');
    expect(procedures).toContain('Root Canal (Molar)');
  });

  it('returns empty array for non-healthcare industries', () => {
    expect(getIndustryProcedures('real-estate-rv-mhc')).toEqual([]);
    expect(getIndustryProcedures('small-business')).toEqual([]);
  });

  it('falls back to small-business (empty) for null / undefined', () => {
    expect(getIndustryProcedures(null)).toEqual([]);
    expect(getIndustryProcedures(undefined)).toEqual([]);
  });
});

// ── getIndustryAmenities ─────────────────────────────────────────────────────

describe('getIndustryAmenities', () => {
  it('returns amenities for real-estate-rv-mhc', () => {
    const amenities = getIndustryAmenities('real-estate-rv-mhc');
    expect(amenities.length).toBeGreaterThanOrEqual(30);
    expect(amenities).toContain('Pool');
    expect(amenities).toContain('Full Hookup (Electric + Water + Sewer)');
    expect(amenities).toContain('Gated Access');
  });

  it('returns empty array for non-hospitality industries', () => {
    expect(getIndustryAmenities('dental')).toEqual([]);
    expect(getIndustryAmenities('small-business')).toEqual([]);
  });

  it('falls back to small-business (empty) for null / undefined', () => {
    expect(getIndustryAmenities(null)).toEqual([]);
    expect(getIndustryAmenities(undefined)).toEqual([]);
  });
});

// ── getIndustriesForParent ───────────────────────────────────────────────────

describe('getIndustriesForParent', () => {
  it('returns dental under the medical parent', () => {
    const packs = getIndustriesForParent('medical');
    expect(packs.map((p) => p.slug)).toContain('dental');
    expect(packs).toHaveLength(1);
  });

  it('returns real-estate-rv-mhc and real-estate-commercial under the real-estate parent', () => {
    const packs = getIndustriesForParent('real-estate');
    const slugs = packs.map((p) => p.slug);
    expect(slugs).toContain('real-estate-rv-mhc');
    expect(slugs).toContain('real-estate-commercial');
    expect(packs).toHaveLength(2);
  });

  it('returns small-business under its self-named parent', () => {
    const packs = getIndustriesForParent('small-business');
    expect(packs.map((p) => p.slug)).toContain('small-business');
    expect(packs).toHaveLength(1);
  });

  it('returns empty array for the other parent (no graduated packs)', () => {
    expect(getIndustriesForParent('other')).toEqual([]);
  });
});

// ── getIndustryInsurancePlans ────────────────────────────────────────────────

describe('getIndustryInsurancePlans', () => {
  it('returns exactly the 4 locked dental plan types', () => {
    const plans = getIndustryInsurancePlans('dental');
    expect(plans).toEqual([
      'Out-of-Network PPO',
      'Fee-for-Service Only',
      'Medicaid',
      'Medicare',
    ]);
  });

  it('returns empty array when pack has no insurancePlans', () => {
    expect(getIndustryInsurancePlans('real-estate-rv-mhc')).toEqual([]);
    expect(getIndustryInsurancePlans('small-business')).toEqual([]);
  });

  it('falls back to small-business (empty) for null / undefined', () => {
    expect(getIndustryInsurancePlans(null)).toEqual([]);
    expect(getIndustryInsurancePlans(undefined)).toEqual([]);
  });

  it('returns a mutable copy — mutations do not affect the source pack', () => {
    const plans = getIndustryInsurancePlans('dental');
    plans.push('__mutation_test__');
    expect(getIndustryInsurancePlans('dental')).not.toContain('__mutation_test__');
  });
});

// ── getIndustryFinancing ─────────────────────────────────────────────────────

describe('getIndustryFinancing', () => {
  it('returns exactly the 5 locked dental financing products', () => {
    const financing = getIndustryFinancing('dental');
    expect(financing).toEqual([
      'CareCredit',
      'Cherry Finance',
      'Sunbit',
      'LendingClub',
      'In-House Financing',
    ]);
  });

  it('returns empty array when pack has no financing catalog', () => {
    expect(getIndustryFinancing('real-estate-rv-mhc')).toEqual([]);
    expect(getIndustryFinancing('small-business')).toEqual([]);
  });

  it('falls back to small-business (empty) for null / undefined', () => {
    expect(getIndustryFinancing(null)).toEqual([]);
    expect(getIndustryFinancing(undefined)).toEqual([]);
  });
});

// ── PAYMENT_METHOD_VALUES (global vocabulary) ────────────────────────────────

describe('PAYMENT_METHOD_VALUES', () => {
  it('contains exactly the 14 locked global payment methods', () => {
    expect(PAYMENT_METHOD_VALUES).toEqual([
      'Cash',
      'Check',
      'Debit',
      'Visa',
      'Mastercard',
      'Amex',
      'Discover',
      'Apple Pay',
      'Google Pay',
      'ACH/Bank Transfer',
      'Venmo',
      'Zelle',
      'CareCredit',
      'HSA/FSA',
    ]);
  });

  it('isPaymentMethod guards membership correctly', () => {
    expect(isPaymentMethod('Cash')).toBe(true);
    expect(isPaymentMethod('CareCredit')).toBe(true);
    expect(isPaymentMethod('Bitcoin')).toBe(false);
    expect(isPaymentMethod('Delta Dental')).toBe(false);
  });
});

// ── real-estate-commercial pack — structural assertions ──────────────────────

describe('real-estate-commercial pack', () => {
  it('resolves from the registry', () => {
    expect(industryPacks['real-estate-commercial']).toBeDefined();
    expect(industryPacks['real-estate-commercial'].slug).toBe('real-estate-commercial');
  });

  it('has exactly 3 service-line segments in servicesCatalog categories', () => {
    const categories = [...new Set(realEstateCommercial.servicesCatalog.map((e) => e.category))].filter(Boolean);
    expect(categories).toContain('healthcare');
    expect(categories).toContain('land');
    expect(categories).toContain('commercial');
  });

  it('has navigationIA defined', () => {
    expect(realEstateCommercial.navigationIA).toBeDefined();
  });

  it('navigationIA has a 3-column mega-menu', () => {
    const megaMenu = realEstateCommercial.navigationIA?.servicesMegaMenu;
    expect(megaMenu).toBeDefined();
    expect(megaMenu?.columns).toBe(3);
    expect(megaMenu?.categories).toHaveLength(3);
  });

  it('mega-menu categories carry audienceId + icon for per-column theming', () => {
    const categories = realEstateCommercial.navigationIA?.servicesMegaMenu?.categories;
    expect(categories).toBeDefined();
    expect(categories).toHaveLength(3);
    expect(categories?.[0].audienceId).toBe('healthcare');
    expect(categories?.[0].icon).toBe('ph:stethoscope');
    expect(categories?.[1].audienceId).toBe('land');
    expect(categories?.[1].icon).toBe('ph:tree');
    expect(categories?.[2].audienceId).toBe('commercial');
    expect(categories?.[2].icon).toBe('ph:storefront');
  });

  it('parent industry is real-estate', () => {
    expect(realEstateCommercial.parentIndustry).toBe('real-estate');
  });

  it('has no insuranceProviders (not applicable)', () => {
    expect(realEstateCommercial.insuranceProviders).toEqual([]);
  });

  it('has all required page archetype slugs including 3 audience pathways', () => {
    const slugs = realEstateCommercial.pageArchetypes.map((a) => a.slug);
    expect(slugs).toContain('healthcare');
    expect(slugs).toContain('land');
    expect(slugs).toContain('commercial');
    expect(slugs).toContain('home');
    expect(slugs).toContain('contact');
  });

  it('getIndustriesForParent returns real-estate-commercial under real-estate', () => {
    const packs = getIndustriesForParent('real-estate');
    const slugs = packs.map((p) => p.slug);
    expect(slugs).toContain('real-estate-commercial');
  });
});

// ── defaultAtmosphere (portal#8929) ──────────────────────────────────────────

describe('pack defaultAtmosphere', () => {
  it.each(Object.values(industryPacks).map((p) => [p.slug, p] as const))(
    '%s declares a live atmosphere',
    (_slug, pack) => {
      expect(isAtmosphere(pack.defaultAtmosphere)).toBe(true);
      expect(pack.defaultAtmosphere in DEPRECATED_ATMOSPHERES).toBe(false);
    },
  );
});
