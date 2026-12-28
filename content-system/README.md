# Content System (BCS)

The procedure for authoring and editing industry packs.

The model is on the docs site: [Content System](../docs-site/content/docs/content-system/index.mdx), published at design.brikdesigns.com/docs/content-system. It owns the folder layout, the locked enums, the cascade, the pack lifecycle and the rule for graduating a vertical. This file does not restate them.

## Adding an industry pack

Use these steps for a new pack and for a vertical graduating out of `small-business`.

1. **Add the slug** to `vocabularies/industry.ts` in the `INDUSTRY_SLUGS` array.
2. **Create the data file** `industries/{slug}.ts`:
   - Export a const satisfying `IndustryPack` (see `schema/industry-pack.ts`).
   - Use `dental.ts` as a structural reference. It is the most complete pack.
3. **Create the narrative** `docs-site/content/docs/content-system/industries/{slug}.mdx`:
   - Import the data file and reference structured values inline, so the page and the pack cannot drift.
   - Use `dental.mdx` in that folder as a reference.
4. **Register the pack** in `industries/index.ts`.
5. **Set metadata:**
   - `version: '1.0.0'` for a new pack.
   - `lastReviewed: 'YYYY-MM-DD'` to today's date.
   - `reviewCadence: 'quarterly'` unless there's reason to deviate.
6. **Graduation only:** backfill existing clients in the portal by updating `company_profiles.industry_slug`, then bump the source pack's `version` and set its `lastReviewed` to today.
7. **Validate:** run `npm run build:content-system && npm run build-storybook`.

`industries/index.ts` exports a `Record<IndustrySlug, IndustryPack>`. A slug added to `INDUSTRY_SLUGS` without a registered pack fails the typecheck.

## Editing an existing pack

1. Bump `version` (semver: minor for additions, major for schema breaks).
2. Update `lastReviewed` when you've confirmed the content is still accurate, even without changes.
3. Keep the `.ts` pack and its `.mdx` narrative in sync. If you change structured values, update the narrative, and vice versa.
4. If you rename or remove a value that consumers depend on (a service slug, for example), treat it as a major version bump and coordinate with the portal.

## Editing a compliance doc

Edit the `compliance/*.md` file. It ships in the npm package and owns its facts. Its docs page links to it and does not restate it.
