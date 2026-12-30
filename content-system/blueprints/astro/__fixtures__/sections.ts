/**
 * Section fixtures for the pre-rendered Astro blueprint stories (ADR-039, #2339).
 *
 * Each fixture is the SAME section shape the React twin's story already uses, so
 * an Astro entry and its React entry differ only by rail. That is the whole point
 * of the coverage — "a reviewer comparing rails is comparing one rail against
 * nothing" (#2339). Divergence in the fixture would hide divergence in the rail.
 *
 * Consumed by `scripts/render-astro-blueprints.mjs` in Node, never by a story
 * directly — `astro/container` cannot run in the browser bundle.
 *
 * Keep this file fixture-only: no rendering, no framework imports.
 */
import type { BlueprintProps } from '../types';
import { placeholderImage } from '../../react/_fixtures';

type Section = BlueprintProps['section'];

const heroSplit: Section = {
  sectionKey: 'hero-split-default',
  sectionType: 'hero',
  title: 'A clear, compelling headline goes here.',
  subtitle: 'Acme',
  body: 'One or two sentences of supporting copy — long enough to set the rhythm of body type next to the headline without overwhelming it.',
  cta: { label: 'Learn more', url: '#' },
  visualNotes: {
    blueprintKey: 'hero_split',
    moodKeywords: ['professional', 'modern'],
    layoutBlueprint: 'hero_split',
    imageOpportunity: 'studio photography',
    illustrationOpportunity: null,
  },
  items: [],
};

const heroInteriorMinimal: Section = {
  sectionKey: 'hero-interior-default',
  sectionType: 'hero',
  title: 'Interior page headline.',
  subtitle: 'Section',
  body: 'A short interior-page lead — one sentence of supporting copy that frames the page topic without competing with the headline.',
  cta: null,
  visualNotes: {
    blueprintKey: 'hero_interior_minimal',
    moodKeywords: ['professional'],
    layoutBlueprint: 'hero_interior_minimal',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [],
};

// `centered` is dispatched by `hero_centered`; the generated `Hero--centered`
// markup is rendered with an explicit `layout="centered"`.
const heroCentered: Section = {
  ...heroInteriorMinimal,
  sectionKey: 'hero-centered-default',
  title: 'A centred headline.',
  subtitle: 'Section',
  body: 'A short centred lead — one sentence that frames the page without competing with the headline.',
  cta: { label: 'Learn more', url: '#' },
  visualNotes: {
    blueprintKey: 'hero_centered',
    moodKeywords: ['bold'],
    layoutBlueprint: 'hero_centered',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
};

// `statement` is dispatched by `hero_statement`; the generated `Hero--statement`
// markup is rendered with an explicit `layout="statement"`. A 3–5 word headline,
// no lead, one CTA.
const heroStatement: Section = {
  ...heroInteriorMinimal,
  sectionKey: 'hero-statement-default',
  title: 'Say it plainly',
  subtitle: 'Our approach',
  body: null,
  cta: { label: 'Get started', url: '#' },
  visualNotes: {
    blueprintKey: 'hero_statement',
    moodKeywords: ['minimal'],
    layoutBlueprint: 'hero_statement',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
};

const heroWithPricingCard: Section = {
  sectionKey: 'hero-img-card-default',
  sectionType: 'hero',
  title: 'Service detail headline.',
  subtitle: 'CATEGORY',
  body: 'A short interior-hero paragraph describing what this page covers — typically two or three sentences of supporting context before the visitor reaches the deliverable cards or pricing.',
  cta: { label: 'View details', url: '#' },
  breadcrumb: [
    { label: 'All services', href: '#' },
    { label: 'Category', href: '#' },
    { label: 'Service detail' },
  ],
  serviceLine: 'information',
  priceCard: {
    imageUrl: placeholderImage(600, 600, '#eaf1fb', '#1f3d70', 'Deliverable'),
    imageAlt: '',
    priceLabel: 'Starting at',
    price: '$249',
    cta: { label: 'Get in touch', url: '#contact' },
  },
  visualNotes: {
    blueprintKey: 'hero_split_image_card_overlay',
    moodKeywords: ['approachable', 'modern'],
    layoutBlueprint: 'hero_split_image_card_overlay',
    imageOpportunity: 'service-deliverable photo',
    illustrationOpportunity: null,
  },
  items: [],
};

const ctaDefault: Section = {
  sectionKey: 'cta-dark-centered-default',
  sectionType: 'cta',
  title: 'Ready to get started?',
  subtitle: null,
  body: 'A closing prompt that earns the click — short, action-oriented, and specific to what the visitor gets after they tap the CTA.',
  cta: { label: 'Get in touch', url: '#contact' },
  visualNotes: {
    blueprintKey: 'cta_centered',
    moodKeywords: ['bold'],
    layoutBlueprint: 'cta_centered',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [],
};

// The collage treatment of the default CTA (motion axis, #9092). Same message as
// `ctaDefault`; six photos fly out around it while the section is pinned.
const ctaDefaultCollage: Section = {
  ...ctaDefault,
  sectionKey: 'cta-default-collage',
  scrollMotion: 'collage',
  items: Array.from({ length: 6 }, (_, i) => ({
    title: `Photo ${i + 1}`,
    description: '',
    imageUrl: placeholderImage(480, 640, '#eaf1fb', '#1f3d70', `Photo ${i + 1}`),
  })),
};

const ctaSplit: Section = {
  sectionKey: 'cta-split-contact-default',
  sectionType: 'cta',
  title: 'Talk to a real person',
  subtitle: null,
  body: 'Prefer to reach out directly? Call or email and someone on the team gets back to you the same day.',
  cta: { label: 'Start a project', url: '#start' },
  visualNotes: {
    blueprintKey: 'cta_split_contact',
    moodKeywords: ['approachable'],
    layoutBlueprint: 'cta_split_contact',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [],
};

const cardGrid: Section = {
  sectionKey: 'services-grid-default',
  sectionType: 'services',
  title: 'Featured services',
  subtitle: 'Acme',
  body: 'A one-line section subheading that frames the service catalog below.',
  cta: null,
  visualNotes: {
    blueprintKey: 'card_grid',
    moodKeywords: ['approachable', 'modern'],
    layoutBlueprint: 'card_grid',
    imageOpportunity: 'illustration per card',
    illustrationOpportunity: 'scene per service',
  },
  items: [
    {
      title: 'Service one',
      description: 'A two-line card description that sets the type rhythm without trying to tell the whole story.',
      href: '#',
      imageUrl: placeholderImage(480, 320, '#eaf1fb', '#1f3d70', 'Service One'),
      category: 'information',
    },
    {
      title: 'Service two',
      description: 'A two-line card description that sets the type rhythm without trying to tell the whole story.',
      href: '#',
      imageUrl: placeholderImage(480, 320, '#eaf1fb', '#1f3d70', 'Service Two'),
      category: 'information',
      hasOptions: true,
    },
    {
      title: 'Service three',
      description: 'A two-line card description that sets the type rhythm without trying to tell the whole story.',
      href: '#',
      imageUrl: placeholderImage(480, 320, '#eaf1fb', '#1f3d70', 'Service Three'),
      category: 'information',
    },
  ],
};

const cardGridTwoColumnList: Section = {
  sectionKey: 'services-two-col-default',
  sectionType: 'services',
  title: 'What we do',
  subtitle: 'Services',
  body: 'A one-line section subheading that frames the service catalog below — short enough to scan, specific enough to set expectations.',
  cta: null,
  visualNotes: {
    blueprintKey: 'two_column_detail',
    moodKeywords: ['professional'],
    layoutBlueprint: 'two_column_detail',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    { title: 'Service one', description: 'A one-line description of the first service offering.' },
    { title: 'Service two', description: 'A one-line description of the second service offering.' },
    { title: 'Service three', description: 'A one-line description of the third service offering.' },
    { title: 'Service four', description: 'A one-line description of the fourth service offering.' },
    { title: 'Service five', description: 'A one-line description of the fifth service offering.' },
    { title: 'Service six', description: 'A one-line description of the sixth service offering.' },
  ],
};

const narrative: Section = {
  sectionKey: 'about-story-default',
  sectionType: 'content_block',
  title: 'A story-led section that introduces the brand.',
  subtitle: 'Who we are',
  body: 'A short paragraph of about-copy that sets context for the visitor — who you are, what you do, and the posture you bring to the work. Long enough to set the type rhythm but short enough that a visitor will actually read it.',
  cta: null,
  visualNotes: {
    blueprintKey: 'story_split',
    moodKeywords: ['warm', 'professional'],
    layoutBlueprint: 'story_split',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    {
      title: 'Sample Quote, Role',
      description:
        'A short pull-quote that reinforces the section narrative — typically two sentences attributed to a leader or customer.',
    },
  ],
};

const features: Section = {
  sectionKey: 'features-branded-dark-default',
  sectionType: 'features',
  title: 'Featured capabilities',
  subtitle: null,
  body: 'A short section subheading that frames the cards below — typically a cross-sell or capability roll-up.',
  cta: null,
  visualNotes: {
    blueprintKey: 'feature_grid',
    moodKeywords: ['bold', 'modern'],
    layoutBlueprint: 'feature_grid',
    imageOpportunity: 'illustration per card',
    illustrationOpportunity: 'scene per card',
  },
  items: [
    {
      title: 'Capability one',
      description: 'A two-line card description that sets the type rhythm without competing with the title.',
      href: '#',
      serviceLine: 'brand',
    },
    {
      title: 'Capability two',
      description: 'A two-line card description that sets the type rhythm without competing with the title.',
      href: '#',
      serviceLine: 'marketing',
    },
    {
      title: 'Capability three',
      description: 'A two-line card description that sets the type rhythm without competing with the title.',
      href: '#',
      serviceLine: 'service',
    },
  ],
};

// `alternating-split` is dispatched by `features_alternating_split`. The default
// fixture supplies no images, so every media side renders the missing-media
// placeholder; the `-images` variant supplies one per item. Two of the three
// items carry an `href`, so the optional link renders on some rows and not others.
const featuresAlternatingSplit: Section = {
  sectionKey: 'features-alternating-split-default',
  sectionType: 'features',
  title: 'One story, told in rows',
  subtitle: 'How it works',
  body: 'Each feature gets a row of its own, so the page can tell a longer story than a single split.',
  cta: null,
  visualNotes: {
    blueprintKey: 'features_alternating_split',
    moodKeywords: ['approachable', 'warm'],
    layoutBlueprint: 'features_alternating_split',
    imageOpportunity: 'one image per row',
    illustrationOpportunity: null,
  },
  items: [
    {
      title: 'Start with a conversation',
      description: 'A short call to learn what you need before anything is planned or priced.',
      href: '#',
    },
    {
      title: 'See the plan in writing',
      description: 'You get a clear scope, a timeline and a fixed fee before any work begins.',
    },
    {
      title: 'Review as it comes together',
      description: 'Check in at each step, so what we deliver is what you pictured.',
      href: '#',
    },
  ],
};

const featuresAlternatingSplitImages: Section = {
  ...featuresAlternatingSplit,
  sectionKey: 'features-alternating-split-images',
  items: featuresAlternatingSplit.items.map((item, i) => ({
    ...item,
    imageUrl: placeholderImage(960, 720, '#eaf1fb', '#1f3d70', `Feature ${i + 1}`),
    imageAlt: `Feature ${i + 1}`,
  })),
};

// The pin-horizontal treatment of the split layout (motion axis, #8931). Same content as
// `featuresAlternatingSplitImages`; only `scrollMotion` differs.
const featuresAlternatingSplitPin: Section = {
  ...featuresAlternatingSplitImages,
  sectionKey: 'features-alternating-split-pin',
  scrollMotion: 'pin-horizontal',
};

// `bento` is dispatched by `features_bento_asymmetric`. The first item is the
// featured cell and the third carries a `stat`, so one fixture exercises the
// featured, media and stat cells. No images are supplied, so every media cell
// renders the missing-media placeholder; the `-images` variant supplies one each.
const featuresBento: Section = {
  sectionKey: 'features-bento-default',
  sectionType: 'features',
  title: 'One feature leads, the rest support it',
  subtitle: 'What we do',
  body: 'A featured cell beside a few smaller ones, so the section can lead with its strongest point.',
  cta: null,
  visualNotes: {
    blueprintKey: 'features_bento_asymmetric',
    moodKeywords: ['bold', 'modern'],
    layoutBlueprint: 'features_bento_asymmetric',
    imageOpportunity: 'one image per media cell',
    illustrationOpportunity: null,
  },
  items: [
    {
      title: 'Start with a conversation',
      description: 'A short call to learn what you need before anything is planned or priced.',
      href: '#',
    },
    {
      title: 'See the plan in writing',
      description: 'A clear scope, timeline and fixed fee before any work begins.',
    },
    {
      title: 'Clients who would recommend us',
      description: 'Measured after every engagement.',
      stat: '98%',
    },
    {
      title: 'Review as it comes together',
      description: 'Check in at each step.',
      href: '#',
    },
  ],
};

const featuresBentoImages: Section = {
  ...featuresBento,
  sectionKey: 'features-bento-images',
  items: featuresBento.items.map((item, i) => ({
    ...item,
    imageUrl: placeholderImage(960, 720, '#eaf1fb', '#1f3d70', `Feature ${i + 1}`),
    imageAlt: `Feature ${i + 1}`,
  })),
};

const calloutPanel: Section = {
  sectionKey: 'support-plan-default',
  sectionType: 'cta',
  title: 'Monthly support services',
  subtitle: null,
  body: 'A short subheading that frames the support offering — what the visitor gets and why it matters to them.',
  cta: { label: 'Learn more', url: '#' },
  visualNotes: {
    blueprintKey: 'callout_split',
    moodKeywords: ['approachable', 'warm'],
    layoutBlueprint: 'callout_split',
    imageOpportunity: 'persona avatars + photo tile',
    illustrationOpportunity: 'persona-cluster scene',
  },
  items: [
    {
      title: 'Monthly Support Plan',
      description:
        'A two- or three-sentence description of the plan offering — what the cadence covers, what the deliverables look like, and what the visitor walks away with after signing up.',
    },
  ],
};

const statsBar: Section = {
  sectionKey: 'stats-bar-default',
  sectionType: 'stats',
  title: 'By the numbers',
  subtitle: null,
  body: null,
  cta: null,
  visualNotes: {
    blueprintKey: 'stats_bar',
    moodKeywords: ['bold', 'professional'],
    layoutBlueprint: 'stats_bar',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    { title: '12', description: 'Years in practice' },
    { title: '4,800+', description: 'Patients served' },
    { title: '98%', description: 'Would recommend' },
    { title: '24h', description: 'Average response time' },
  ],
};

// The count-up treatment of the stat bar — the content-motion axis value this
// block adopts (ADR-039 §Decision 2, #2529). Identical content to the static
// fixture; only `contentMotion` differs, so the rail renders each number through
// `_CountUp`. The generated story shows the static final numbers (the count is a
// client-only enhancement, so the pre-rendered HTML rests on the final value).
const statsBarCountUp: Section = {
  ...statsBar,
  sectionKey: 'stats-bar-count-up',
  contentMotion: 'count-up',
};

// The parallax treatment of the split hero — the scroll-motion axis value
// (ADR-039 § B1, #3501). Identical content to `heroSplit`; only `scrollMotion`
// differs, so the media column carries the `bds-scroll-motion` marker the shared
// runtime reads. The generated story rests at the un-moved state (a static
// render never runs the script).
const heroSplitParallax: Section = {
  ...heroSplit,
  sectionKey: 'hero-split-parallax',
  scrollMotion: 'parallax',
};

// The zoom (scroll-zoom) treatment of the split hero (#3502). Same content as
// `heroSplit`; only `scrollMotion` differs.
const heroSplitZoom: Section = {
  ...heroSplit,
  sectionKey: 'hero-split-zoom',
  scrollMotion: 'zoom',
};

// The mask-reveal (scroll-mask-reveal) treatment of the split hero (#3503). Same
// content as `heroSplit`; only `scrollMotion` differs.
const heroSplitMaskReveal: Section = {
  ...heroSplit,
  sectionKey: 'hero-split-mask-reveal',
  scrollMotion: 'mask-reveal',
};

// The kinetic-type treatment of the split hero (ADR-039 § B1, #3504). Same content as
// `heroSplit` but a headline long enough to break over several lines, with `reveal`
// set so the content column carries `bds-block-reveal--kinetic`.
const heroSplitKinetic: Section = {
  ...heroSplit,
  sectionKey: 'hero-split-kinetic',
  title: 'A clear, compelling headline that enters one line at a time as the page loads.',
  reveal: 'kinetic',
};

// ── TestimonialsCardGrid (brik-bds#3190) ────────────────────────────────────
// The first item carries a rating; the second has none (no stars row) and no
// avatar — both are optional and render only when supplied.
const testimonialsCardGrid: Section = {
  sectionKey: 'testimonials-card-grid-default',
  sectionType: 'testimonials',
  title: 'What clients say',
  subtitle: 'Testimonials',
  body: null,
  cta: null,
  visualNotes: {
    blueprintKey: 'testimonials_card_grid',
    moodKeywords: ['approachable', 'trustworthy'],
    layoutBlueprint: 'testimonials_card_grid',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    {
      title: 'Sample Name · Role · Company',
      description: 'A short quote that says what changed for this client and the outcome they can point at.',
      rating: 5,
    },
    {
      title: 'Second Name · Role · Company',
      description: 'A second quote, shown without a star rating because none was supplied.',
    },
    {
      title: 'Third Name · Role · Company',
      description: 'A third quote that fills out the row on a desktop-width grid.',
      rating: 4,
    },
  ],
};

// ── ProcessStepsNumbered (brik-bds#3191) ────────────────────────────────────
// Step count is the number of items: the default fixture has four steps, and
// the `steps-3` / `steps-5` variants render the other desktop row sizes.
const processStepsNumbered: Section = {
  sectionKey: 'process-steps-numbered-default',
  sectionType: 'features',
  title: 'How it works',
  subtitle: 'Our process',
  body: null,
  cta: null,
  visualNotes: {
    blueprintKey: 'process_steps_numbered',
    moodKeywords: ['professional', 'trustworthy'],
    layoutBlueprint: 'process_steps_numbered',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    { title: 'Discovery call', description: 'We learn your goals, timeline and constraints before anything is proposed.' },
    { title: 'Scope and plan', description: 'You get a written scope with milestones, owners and a clear price.' },
    { title: 'Build and review', description: 'We deliver in stages and check each one with you before moving on.' },
    { title: 'Launch and support', description: 'We go live together and stay on hand for the first weeks after.' },
  ],
};

const processStepsNumbered3: Section = {
  ...processStepsNumbered,
  sectionKey: 'process-steps-numbered-3',
  items: processStepsNumbered.items.slice(0, 3),
};

const processStepsNumbered5: Section = {
  ...processStepsNumbered,
  sectionKey: 'process-steps-numbered-5',
  items: [
    ...processStepsNumbered.items,
    { title: 'Ongoing review', description: 'We meet on a regular schedule to check results and plan what comes next.' },
  ],
};

// ── SpeakerCardGrid / CeCreditsList / TicketCard / TickerStrip (brik-client-portal#8070) ──
// Astro-only blocks (`rails: ["astro"]`), so these fixtures have no React twin.

const speakerCardGrid: Section = {
  sectionKey: 'speaker-card-grid-default',
  sectionType: 'team',
  title: 'Meet the speakers',
  subtitle: 'Faculty',
  body: 'Clinicians and researchers sharing what is working in their practice.',
  cta: null,
  visualNotes: {
    blueprintKey: 'speaker_card_grid',
    moodKeywords: ['professional', 'approachable'],
    layoutBlueprint: 'speaker_card_grid',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    { title: 'Dr. Avery Quinn', description: 'Pediatric dentist, Northside Clinic', imageUrl: placeholderImage(320, 320, '#eaf1fb', '#1f3d70', 'Avery Quinn'), href: '#' },
    { title: 'Jordan Ellis', description: 'Director of Operations, Summit Health', imageUrl: placeholderImage(320, 320, '#eaf1fb', '#1f3d70', 'Jordan Ellis') },
    { title: 'Dr. Priya Raman', description: 'Researcher, Lakeview University', imageUrl: placeholderImage(320, 320, '#eaf1fb', '#1f3d70', 'Priya Raman') },
    { title: 'Sam Okafor', description: 'Practice consultant', imageUrl: placeholderImage(320, 320, '#eaf1fb', '#1f3d70', 'Sam Okafor') },
  ],
};

const ceCreditsList: Section = {
  sectionKey: 'ce-credits-list-default',
  sectionType: 'content_block',
  title: 'Earn continuing education credits',
  subtitle: 'Credits',
  body: 'Each session carries the credit shown, awarded on attendance.',
  cta: null,
  visualNotes: {
    blueprintKey: 'ce_credits_list',
    moodKeywords: ['professional', 'trustworthy'],
    layoutBlueprint: 'ce_credits_list',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    { title: 'Opening keynote', description: 'Plenary session, in person', stat: '1 CE', href: '#' },
    { title: 'Managing anxious patients', description: 'Workshop, in person', stat: '1.5 CE' },
    { title: 'Infection control update', description: 'Lecture, in person and online', stat: '2 CE' },
    { title: 'Closing panel', description: 'Panel discussion', stat: '0.5 CE' },
  ],
};

const ticketCard: Section = {
  sectionKey: 'ticket-card-default',
  sectionType: 'services',
  title: 'Get your ticket',
  subtitle: 'Tickets',
  body: 'Choose the pass that fits how you want to attend.',
  cta: { label: 'Get tickets', url: '#tickets' },
  visualNotes: {
    blueprintKey: 'ticket_card',
    moodKeywords: ['energetic', 'approachable'],
    layoutBlueprint: 'ticket_card',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    { title: 'General', description: 'All sessions and the exhibit hall.', stat: '$199', href: '#general' },
    { title: 'Professional', description: 'General access plus workshops and the networking dinner.', stat: '$349', href: '#professional' },
    { title: 'Group', description: 'Five general passes at a shared rate.', stat: '$799' },
  ],
};

// ── TierCards (brik-bds#3476) ───────────────────────────────────────────────────
// Both rails. The default is three tiers; `tiers-2` / `tiers-4` render the other
// desktop row sizes. Price labels are placeholder text, not prices.

const tierBase = {
  sectionType: 'pricing',
  title: 'Choose a tier',
  subtitle: 'Tiers',
  body: 'Compare what each tier includes.',
  cta: { label: 'Choose tier', url: '#start' },
  visualNotes: {
    blueprintKey: 'tier_cards',
    moodKeywords: ['modern', 'trustworthy'],
    layoutBlueprint: 'tier_cards',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
} as const;

const tierItems = [
  { title: 'Starter', description: 'For getting going.', stat: 'Free', features: ['One user', 'Core features', 'Email support'], href: '#starter' },
  { title: 'Standard', description: 'For a growing team.', stat: 'Per quote', features: ['Up to ten users', 'Everything in Starter', 'Priority support', 'Reporting'], href: '#standard' },
  { title: 'Premium', description: 'For the whole organisation.', stat: 'Custom', features: ['Unlimited users', 'Everything in Standard', 'Dedicated contact'], href: '#premium' },
  { title: 'Enterprise', description: 'For multi-site needs.', stat: 'Contact us', features: ['Everything in Premium', 'Custom terms'] },
];

const tierCards: Section = { ...tierBase, sectionKey: 'tier-cards-default', items: tierItems.slice(0, 3) };
const tierCards2: Section = { ...tierBase, sectionKey: 'tier-cards-tiers-2', items: tierItems.slice(0, 2) };
const tierCards4: Section = { ...tierBase, sectionKey: 'tier-cards-tiers-4', items: tierItems };

const tickerStrip: Section = {
  sectionKey: 'ticker-strip-default',
  sectionType: 'content_block',
  title: 'Event highlights',
  subtitle: null,
  body: null,
  cta: null,
  visualNotes: {
    blueprintKey: 'ticker_strip',
    moodKeywords: ['energetic', 'bold'],
    layoutBlueprint: 'ticker_strip',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    { title: 'March 14-15', description: '' },
    { title: 'Riverside Convention Center', description: '' },
    { title: '12 CE credits available', description: '' },
    { title: 'Early pricing ends March 1', description: '', href: '#' },
  ],
};

const testimonialsFeaturedLarge: Section = {
  sectionKey: 'testimonials-featured-default',
  sectionType: 'testimonials',
  title: 'What clients say',
  subtitle: null,
  body: null,
  cta: null,
  visualNotes: {
    blueprintKey: 'testimonials_featured_large',
    moodKeywords: ['trustworthy', 'warm'],
    layoutBlueprint: 'testimonials_featured_large',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    {
      title: 'Sample Name · Role · Company',
      description:
        'A two- or three-sentence quote that says what changed for this client — the situation before, the work, and the outcome they can point at.',
    },
  ],
};

// The video treatment of the featured testimonial — the media axis value this
// block adopts (ADR-039 §Media axis, #2518). Same quote content as the default
// fixture; `items[0].videoUrl` adds a foreground `media="video"` player above
// the quote through the shared `<Media>` primitive. The poster is a data-URI
// placeholder so the pre-rendered story rests on a deterministic still (no
// autoplay, no network). The `layout` token the renderer threads through is
// ignored by `TestimonialsFeaturedLarge.astro` — the video comes from the
// fixture, mirroring the LogoWall/StatsBar content-axis precedent below.
const testimonialsFeaturedLargeVideo: Section = {
  ...testimonialsFeaturedLarge,
  sectionKey: 'testimonials-featured-video',
  items: [
    {
      ...testimonialsFeaturedLarge.items[0],
      // Empty data URI: the element rests on its poster with no network fetch,
      // so the pre-rendered screenshot is deterministic offline and in CI.
      videoUrl: 'data:video/mp4,',
      videoPoster: placeholderImage(1280, 720, '#eaf1fb', '#1f3d70', 'Client video'),
    },
  ],
};

// LogoWall carries no layout axis — its variant axis is the content-motion axis
// (ADR-039 §Decision 2, #2529). The two fixtures differ only by `contentMotion`,
// so the Astro rail renders both the static strip and the marquee treatment; the
// `layout` token the renderer threads through is ignored by `LogoWall.astro`.
const logoItems = ['Northwind', 'Acme Co.', 'Globex', 'Initech', 'Umbra'].map((name) => ({
  title: name,
  description: '',
  imageUrl: placeholderImage(160, 48, '#eef2f7', '#33415a', name),
  imageAlt: name,
}));

const logoWallStatic: Section = {
  sectionKey: 'logo-wall-static',
  sectionType: 'content_block',
  title: 'Trusted by teams everywhere',
  subtitle: null,
  body: null,
  cta: null,
  contentMotion: 'none',
  visualNotes: {
    blueprintKey: 'logo_wall',
    moodKeywords: ['trustworthy', 'professional'],
    layoutBlueprint: 'logo_wall',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: logoItems,
};

const logoWallMarquee: Section = {
  ...logoWallStatic,
  sectionKey: 'logo-wall-marquee',
  contentMotion: 'marquee',
};


// ── CollectionIndex / CollectionEntry / FaqAccordion (brik-bds#872) ─────────
// Astro-only blocks (`rails: ["astro"]`), so these fixtures have no React twin.

const collectionIndex: Section = {
  sectionKey: 'collection-index-default',
  sectionType: 'content_block',
  title: 'Latest from the journal',
  subtitle: 'Resources',
  body: 'Practical notes on running a growing business, written by the team.',
  cta: null,
  visualNotes: {
    blueprintKey: 'collection_index',
    moodKeywords: ['professional', 'modern'],
    layoutBlueprint: 'collection_index',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    {
      title: 'How we plan a quarter',
      description: 'A walk through the three questions we answer before any work is scheduled.',
      href: '/journal/plan-a-quarter',
      imageUrl: placeholderImage(640, 427, '#eaf1fb', '#1f3d70', 'Plan'),
      imageAlt: 'A planning board with sticky notes',
      category: 'information',
    },
    {
      title: 'What a good brief contains',
      description: 'The short list of facts that make the first draft land closer to the mark.',
      href: '/journal/good-brief',
      imageUrl: placeholderImage(640, 427, '#eef2f7', '#33415a', 'Brief'),
      imageAlt: '',
      category: 'marketing',
    },
    {
      title: 'Notes from a site migration',
      description: 'What moved, what broke, and what we would do differently next time.',
      href: '/journal/site-migration',
    },
  ],
};

const collectionEntry: Section = {
  sectionKey: 'collection-entry-default',
  sectionType: 'content_block',
  title: 'How we plan a quarter',
  subtitle: 'Journal',
  body: [
    'Every quarter starts with the same short conversation. We keep it short on purpose, because a long planning meeting usually means the plan is not clear yet.',
    '## The three questions',
    'We answer these in order and do not move on until each has one clear answer.',
    [
      '- What has to be true by the end of the quarter?',
      '- What is the smallest piece of work that gets us there?',
      '- Who owns it, and what do they need from the rest of us?',
    ].join('\n'),
    '## What we leave out',
    'Anything that cannot be tied to the first question waits for next quarter.',
    '### Why that is hard',
    'Good ideas arrive all the time. Saying "not yet" is a skill the whole team has to practise.',
  ].join('\n\n'),
  cta: null,
  visualNotes: {
    blueprintKey: 'collection_entry',
    moodKeywords: ['professional', 'trustworthy'],
    layoutBlueprint: 'collection_entry',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [],
};

const faqAccordion: Section = {
  sectionKey: 'faq-accordion-default',
  sectionType: 'faq',
  title: 'Frequently asked questions',
  subtitle: 'FAQ',
  body: 'Short answers to the questions we hear most. Ask us if yours is not here.',
  cta: null,
  visualNotes: {
    blueprintKey: 'faq_accordion_grouped',
    moodKeywords: ['professional', 'minimal'],
    layoutBlueprint: 'faq_accordion_grouped',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    { title: 'How long does a project take?', description: 'Most projects take six to eight weeks from kickoff to launch.', group: 'Getting started' },
    { title: 'What do you need from us?', description: 'A short brief, your brand assets, and one person who can approve work.', group: 'Getting started' },
    { title: 'How do you price your work?', description: 'A fixed fee per phase, agreed before the phase begins.', group: 'Pricing' },
    { title: 'Can I change the scope?', description: 'Yes. Changes are priced and agreed in writing before they start.', group: 'Pricing' },
    { title: 'Do you offer support after launch?', description: 'Every project includes thirty days of support, with ongoing plans after that.', group: 'Support' },
  ],
};

// ── CenteredProfileGrid / GalleryMasonry (brik-bds#3475) ───────────────────────
// Both rails. The team items carry every `SpeakerProps` field.

const teamCardsCentered: Section = {
  sectionKey: 'centered-profile-grid-default',
  sectionType: 'team',
  title: 'Meet the team',
  subtitle: 'People',
  body: 'The clinicians and staff you will see when you visit.',
  cta: null,
  visualNotes: {
    blueprintKey: 'centered_profile_grid',
    moodKeywords: ['approachable', 'professional'],
    layoutBlueprint: 'centered_profile_grid',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    { title: 'Dr. Avery Quinn', description: 'Leads clinical strategy and mentors the care team.', role: 'Host', organisation: 'Northside Clinic', imageUrl: placeholderImage(320, 320, '#eaf1fb', '#1f3d70', 'Avery Quinn'), imageAlt: 'Portrait of Dr. Avery Quinn' },
    { title: 'Jordan Ellis', description: 'Keeps every appointment and every record in order.', role: 'Speaker', organisation: 'Summit Health', imageUrl: placeholderImage(320, 320, '#eaf1fb', '#1f3d70', 'Jordan Ellis'), imageAlt: 'Portrait of Jordan Ellis' },
    { title: 'Dr. Priya Raman', description: 'Researches how patients choose and stay with a practice.', role: 'Speaker', organisation: 'Lakeview University', imageUrl: placeholderImage(320, 320, '#eaf1fb', '#1f3d70', 'Priya Raman'), imageAlt: 'Portrait of Dr. Priya Raman' },
    { title: 'Sam Okafor', description: 'Helps practices turn a plan into a schedule.', role: 'Consultant', organisation: 'Okafor Advisory', imageUrl: placeholderImage(320, 320, '#eaf1fb', '#1f3d70', 'Sam Okafor'), imageAlt: 'Portrait of Sam Okafor' },
  ],
};

const galleryMasonry: Section = {
  sectionKey: 'gallery-masonry-default',
  sectionType: 'gallery',
  title: 'Around the practice',
  subtitle: 'Gallery',
  body: 'A look at the space, the team and the work.',
  cta: null,
  visualNotes: {
    blueprintKey: 'masonry_gallery',
    moodKeywords: ['warm', 'modern'],
    layoutBlueprint: 'masonry_gallery',
    imageOpportunity: null,
    illustrationOpportunity: null,
  },
  items: [
    { title: 'Reception', description: 'The front desk, early morning.', imageUrl: placeholderImage(640, 480, '#eaf1fb', '#1f3d70', 'Reception'), imageAlt: 'The reception desk' },
    { title: 'Treatment room', description: '', imageUrl: placeholderImage(480, 640, '#eef2f7', '#33415a', 'Room'), imageAlt: 'A treatment room' },
    { title: 'Team lunch', description: 'Friday lunch, every week.', imageUrl: placeholderImage(640, 640, '#fff4cc', '#5b4500', 'Lunch'), imageAlt: 'The team at lunch' },
    { title: 'Waiting area', description: '', imageUrl: placeholderImage(640, 427, '#d6e4f5', '#1f3d70', 'Waiting'), imageAlt: 'The waiting area' },
    { title: 'Lab bench', description: 'Where the work gets made.', imageUrl: placeholderImage(480, 720, '#eaf1fb', '#1f3d70', 'Lab'), imageAlt: 'The lab bench' },
    { title: 'Front entrance', description: '', imageUrl: placeholderImage(640, 480, '#eef2f7', '#33415a', 'Entrance'), imageAlt: 'The front entrance' },
  ],
};

/** Keyed `Block` or `Block:layout` — the renderer resolves the layout axis first. */
const SECTIONS: Record<string, Section> = {
  'Hero:split': heroSplit,
  'Hero:interior-minimal': heroInteriorMinimal,
  'Hero:with-pricing-card': heroWithPricingCard,
  'Hero:centered': heroCentered,
  'Hero:statement': heroStatement,
  'Cta:default': ctaDefault,
  'Cta:default-collage': ctaDefaultCollage,
  'Cta:split': ctaSplit,
  'CardGrid:card-grid': cardGrid,
  'CardGrid:two-column-list': cardGridTwoColumnList,
  Narrative: narrative,
  Features: features,
  'Features:alternating-split': featuresAlternatingSplit,
  'Features:alternating-split-images': featuresAlternatingSplitImages,
  'Features:alternating-split-pin': featuresAlternatingSplitPin,
  'Features:bento': featuresBento,
  'Features:bento-images': featuresBentoImages,
  CalloutPanel: calloutPanel,
  'Hero:split-parallax': heroSplitParallax,
  'Hero:split-zoom': heroSplitZoom,
  'Hero:split-mask-reveal': heroSplitMaskReveal,
  'Hero:split-kinetic': heroSplitKinetic,
  StatsBar: statsBar,
  'StatsBar:count-up': statsBarCountUp,
  TestimonialsFeaturedLarge: testimonialsFeaturedLarge,
  'TestimonialsFeaturedLarge:video': testimonialsFeaturedLargeVideo,
  'LogoWall:static': logoWallStatic,
  'LogoWall:marquee': logoWallMarquee,
  CollectionIndex: collectionIndex,
  CollectionEntry: collectionEntry,
  FaqAccordion: faqAccordion,
  TestimonialsCardGrid: testimonialsCardGrid,
  ProcessStepsNumbered: processStepsNumbered,
  'ProcessStepsNumbered:steps-3': processStepsNumbered3,
  'ProcessStepsNumbered:steps-5': processStepsNumbered5,
  SpeakerCardGrid: speakerCardGrid,
  CeCreditsList: ceCreditsList,
  TicketCard: ticketCard,
  TickerStrip: tickerStrip,
  CenteredProfileGrid: teamCardsCentered,
  GalleryMasonry: galleryMasonry,
  TierCards: tierCards,
  'TierCards:tiers-2': tierCards2,
  'TierCards:tiers-4': tierCards4,
};

/**
 * Trace-only sections (brik-bds#3810). Never rendered to a story: the
 * field-contract gate in `render-astro-blueprints.mjs` traces them beside the
 * fixtures above, so a field the block reads only behind a guard is still
 * exercised. Each changes one thing from a story fixture.
 */
export const TRACE_ONLY_SECTIONS: readonly { block: string; section: Section }[] = [
  // `feature_grid` reads `imageAlt` only on a card that has an image.
  {
    block: 'Features',
    section: {
      ...features,
      items: features.items.map((item) => ({
        ...item,
        imageUrl: placeholderImage(640, 427, '#eaf1fb', '#1f3d70', 'Card'),
        imageAlt: 'A card illustration',
      })),
    },
  },
  // LogoWall and GalleryMasonry read `title` for the alt only when `imageAlt` is empty.
  { block: 'LogoWall', section: { ...logoWallStatic, items: logoWallStatic.items.map((item) => ({ ...item, imageAlt: undefined })) } },
  { block: 'GalleryMasonry', section: { ...galleryMasonry, items: galleryMasonry.items.map((item) => ({ ...item, imageAlt: undefined })) } },
];

/** Resolves the fixture for a block, optionally narrowed to one layout. */
export function sectionFor(block: string, layout: string | null): Section {
  const key = layout ? `${block}:${layout}` : block;
  const section = SECTIONS[key];
  if (!section) throw new Error(`No section fixture for "${key}" — add one to sections.ts`);
  return section;
}
