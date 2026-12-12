# Generic Content Model and Mapping Layer

## Purpose

The CMS must not assume that customer websites use the same content types, collection names, field names, or frontend framework. A site may call a testimonial collection `CLIENT_STORIES`, a photography package collection `PHOTO_SESSIONS`, or use entirely custom names. Those names are preserved rather than renamed to fit a CMS template.

## Separation of responsibilities

1. **Scanner discovery** records source structures and locators without executing website code.
2. **Schema inference** records structural facts: field names, type unions, optionality, nested objects, array item shapes, and occurrence counts. It does not claim business meaning from a name alone.
3. **Generic content contract** represents each site's collections, fields, nested shapes, source bindings, approval status, and site identity. It is independent of website framework and business domain.
4. **Website-specific mapping/profile** may add reviewed semantic meaning or relationship rules for one site. Such profiles must not become assumptions in the generic mapper.
5. **Framework adapters** consume the same versioned content contract; they translate data into the website's rendering environment without changing the content schema.

## Current implementation

- Shared contract types live in `packages/content-schema/src/index.ts`.
- `buildGenericSiteContentModel` lives in `packages/model-builder/src/generic-mapping.ts`.
- It preserves collection names, field names, source file/variable/selector bindings, nested properties, item shapes, optionality, and inferred references.
- Unknown or partial structures remain represented as unclassified/partial proposals; they are not discarded.
- The mapper never approves editing. All collections remain non-editable until a separate explicit approval workflow changes their status.
- Site identity is explicit and required.
- The generic mapper does not infer that a collection is a product, testimonial, project, or other semantic category based only on a name.

## Example

A website may expose `CLIENT_STORIES` with `clientName`, `feedback`, and nested `profile.imageUrl`. Another may expose `PHOTO_SESSIONS` with `packageTitle`. Both map to the same generic contract while retaining their original names and fields.

## Important boundary

The Silence of Scribes approval profile is a site-specific fixture/profile. It is not the generic CMS schema. Its explicit selectors, source names, expected counts, and reviewed relationships must remain isolated from generic inference and mapping. The Hero Proof Images relationship (`coverRef` → `COVERS`) is now added only by `applySilenceOfScribesContentProfile`; the generic proposal builder emits that repeated DOM group as an unclassified structural hint without a site-specific schema. The CLI applies the profile only when `--approval-profile silence-of-scribes` is explicitly supplied. The generic mapper must be testable using unrelated fixture websites with unrelated naming conventions.

## Not claimed yet

This layer is the generic contract and first deterministic mapping implementation. Site-specific enrichment is opt-in and isolated in named profiles. It does not yet provide full source-value extraction, stable identity across changing scans, semantic AI classification, dashboard schema editing, Neon persistence, or framework runtime adapters.
