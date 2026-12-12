# Universal AI CMS — Project Master Brief

**Purpose:** Source-of-truth handoff document for continuing this project across chats and development sessions. Update the current status and decision log after meaningful changes.

## 1. Vision

Build a reusable CMS that connects to an existing website, inspects its source, discovers editable content and repeated structures, and proposes a visual editing interface. It should eventually support editing text, links, images, and collections; adding, deleting, duplicating, hiding, restoring, and reordering items; media management; drafts; preview; publishing; revisions; rollback; and optional AI assistance.

The product must not be hardcoded for Silence of Scribes. Separate content editing from structural/code editing. Scanner and AI results are proposals; the owner approves the content model and publishing changes.

## 2. Confirmed architecture: Hybrid CMS

| Layer | Initial choice | Responsibility |
|---|---|---|
| Source and structure | GitHub | Code, schemas, scanner definitions, migrations, runtime and structural changes |
| Content database | Neon PostgreSQL | Content, drafts, revisions, publication metadata |
| Dashboard | React + TypeScript | Visual editing experience |
| API | TypeScript HTTP API; Netlify Functions initially | Secure server-side operations |
| Website integration | Vanilla JavaScript runtime/SDK | Apply published content snapshots to existing sites |
| Media | S3-compatible storage; Cloudflare R2 candidate | Uploaded media |
| AI | Provider-independent adapter | Optional discovery and editing assistance |
| Hosting | Netlify initially | Existing site and initially dashboard/API |

### Architecture rules

- GitHub is not the live content database.
- Use ordinary PostgreSQL and portable SQL; avoid unnecessary vendor-specific dependencies.
- The website loads a versioned JSON snapshot rather than querying the database for every field.
- Keep the content contract framework-independent. Vanilla JavaScript is the first adapter, not a required website stack. Framework-specific adapters (React, Next.js, Vue, etc.) and the generic HTTP/JSON API must consume the same versioned content contract.
- Preserve a last-known-good snapshot for outages.
- Keep JSON export, SQL export, and S3-compatible media portability in mind.
- AI is optional; deterministic scanning works without an AI key.
- Secrets stay server-side.
- Read-only by default; never rewrite source automatically.
- Do not promise that any provider remains free. Check current pricing when cost decisions arise.

## 3. Product distribution and per-website data architecture

**Confirmed architectural decision (12 December 2026): public shared CMS engine + private per-website data repositories + Neon operational database.**

The CMS is intended to be a reusable product. Its shared engine can be public, while each customer website's configuration and exported content remain in a separate private repository controlled by that website owner.

### Repository roles

1. **Public shared CMS engine repository** — this repository, `Universal-AI-CMS`. It contains reusable product code: scanner, dashboard, API, shared schemas, runtime SDK, publishing logic, migrations, documentation, and provider adapters. Do not put customer content, credentials, private configuration, or production data here.
2. **Private per-website data repository** — one separate repository for each connected website, owned/authorized by that website's customer. Example name: `Silence-of-Scribes-CMS-Data`. It can hold that site's approved CMS configuration, approved content-model definitions, portable content exports, media manifests, published snapshot artifacts, and backup/export metadata. It must not contain secrets.
3. **Website source repository** — the customer's existing website code repository. This remains separate from both the public CMS engine and the private CMS data repository. It may be public or private independently.
4. **Neon PostgreSQL** — the operational store for active content, drafts, revisions, publication metadata, and other transactional CMS state. Git is not the live database for frequent editing operations.

The private data repository is a versioned portability, backup, configuration, and export layer; it is not the primary live-write database. A future optional Git-only storage mode may be considered for customers who explicitly prefer it, but it is not the default architecture.

### Tenant and data boundaries

- Every connected website belongs to an isolated tenant/workspace and has a unique site identifier.
- All API/database operations must enforce authorization and tenant/site scoping server-side; never trust a site ID supplied by the browser by itself.
- A user must only be able to access repositories and content they have explicitly connected and are authorized to manage.
- Private drafts, unpublished revisions, credentials, and internal metadata must never be included in a public website snapshot.
- Published snapshots contain only content explicitly approved for publication.
- Private per-website repositories must remain private unless their owner deliberately changes visibility.
- Keep the website source repository, private CMS data repository, and shared CMS engine repository distinct.

### Customer onboarding and GitHub access

1. Customer connects their GitHub account to the CMS using the CMS product's own GitHub App/OAuth flow.
2. Customer selects the website source repository; Scanner starts with read-only access.
3. Scanner proposes pages, content fields, and collections for owner review.
4. Customer selects or creates a separate private data repository for that website.
5. The customer approves the content model and chooses which data is stored/exported there.
6. Later write operations require narrowly scoped permissions and explicit approval; structural source changes must show a diff before a commit.

ChatGPT's GitHub connection is only for development of this repository. It does not grant the future CMS product permission to access a customer's GitHub account. Never ask users to paste personal access tokens into chat or the CMS UI; use the official authorization flow and server-side credential handling.

### Public distribution and licensing

The engine repository is currently public, but **public visibility is not itself an open-source licence**. Before advertising the CMS as open source or permitting downstream reuse, choose and add an explicit licence after considering the project's distribution goals. Until then, do not claim that the code is licensed for unrestricted reuse.

## 4. Repositories

### Existing website
https://github.com/princebaliyan1234/Silence_of_Scribes_Portfolio

Live site: https://silenceofscribesauthorwebsite.netlify.app/

This repository remains separate and must not be modified during Scanner v1. Future runtime integration requires explicit approval and testing.

### CMS repository
https://github.com/princebaliyan1234/Universal-AI-CMS

This is the dedicated product repository. The corrected repository name is `Universal-AI-CMS`, default branch `main`. It was verified empty before initial setup. ChatGPT's GitHub integration and the CMS application's future GitHub authorization are separate systems.

## 5. Intended repository structure

```text
Universal-AI-CMS/
├── apps/
│   ├── dashboard/             # React + TypeScript UI (later)
│   ├── api/                    # TypeScript HTTP API (later)
│   └── website-runtime/        # Vanilla JS SDK (later)
├── packages/
│   ├── scanner/                # Source scanner
│   ├── content-schema/         # Shared schemas and validation
│   ├── ai-engine/              # Provider-neutral AI adapter (later)
│   ├── database/               # SQL schema and migrations (later)
│   └── publishing/             # Snapshot generation (later)
├── docs/
│   ├── PROJECT_MASTER_BRIEF.md
│   └── SCANNER_DESIGN.md
└── package.json
```

This is a direction, not a reason to create every package now. Implement only what the current milestone needs.

## 6. Existing website discovery

The website was inspected read-only. Main pages observed:

- `index.html`
- `books.html`
- `covers.html`
- `contact.html`

Shared scripts include `nav.js`, `images.js`, and `main.js`. Other observed files include `projects.js` and `contact-form.js`. The portfolio page contains substantial inline JavaScript and a `COVERS` data object.

### Home page

Observed areas:
- `#hero`: hero text and buttons.
- `#reviews`: testimonial marquee, entries mostly hardcoded in HTML.
- `#work`: project marquee, items mostly hardcoded in HTML.
- `#services`: six repeated service cards confirmed by the read-only scanner.
- `#included`: comparison/deliverables content.
- `#artist`: introduction, photo, and links.
- `#faq`: FAQ entries using `<details>`.
- Closing CTA section without an explicit ID observed.

### Books page

Observed classes include `.book-featured`, `.book-featured-cover`, `.book-featured-info`, `.book-status`, `.book-featured-title`, `.book-genres-row`, `.book-stats-row`, `.book-synopsis`, `.book-tags-row`, `.book-featured-actions`, and author bio classes.

The featured title observed at the time was **Surviving in the Freezing Apocalypse with My Alpha**. Its displayed stats/status can change; re-read source before relying on them.

### Portfolio page

Tabs observed: `fantasy` (“Typographic Covers”) and `webnovel` (“Illustrations”). Panels include `fantasyGrid`, `fantasyDetail`, `webnovelGrid`, and `webnovelDetail`.

The `COVERS` object contained 20 entries at inspection time:
`battleGearTournament1`, `carioncraft`, `coldSteelMac`, `firstDate`, `pirateArchmage`, `lapsedLease`, `soldierSystem`, `talentless`, `firefliesOfDawn1`, `curseOfGoldenSoul1`, `queenShadows1`, `poisonedIce1`, `redVoid1`, `vxv1`, `endWorld2`, `godsBlessing1`, `angelOfDarkness1`, `levelUpSleep1`, `limitBreaker1`, `demonicStreamer2`.

A cover item typically has `tag`, `title`, `desc`, `fiverr`, and `versions`; optional properties include `link` and `review`. Versions are nested objects such as `{ key, label }`, sometimes with wide/spread alternatives. Preserve this nested model; do not flatten it into unrelated text fields.

Gallery behavior includes card selection, detail rendering, version switching, hash-based opening, lightbox, async image preloading, animations, and layout logic. Preserve these behaviors during future integration.

### Images and projects

`images.js` contains an image registry with keys for the logo, author avatar, book cover, portfolio covers, and some spread versions. Re-read the file for the current exact key list.

`projects.js` contains project data with properties observed as `imgKey`, `tag`, `title`, `desc`, `link`, and `linkText`. Treat it as a potential collection, but inspect the complete current shape and compare it with homepage hardcoded markup before deciding the source of truth.

### Contact page

The contact page contains social links and a form with ID `contactForm`, fields `name`, `email`, `subject`, `message`, and a `copyBtn`. Form behavior is handled by `contact-form.js`. Do not treat form controls as ordinary content or break submission, validation, or copy behavior.

## 7. Milestones

### M1 — Scanner v1
- Read source files from a directory; GitHub ingestion can be added after local scanner behavior is tested.
- Inventory HTML, JS, and CSS.
- Parse HTML structurally.
- Discover pages, sections, text, links, and image candidates.
- Detect likely repeated sibling patterns at nested DOM levels, with low confidence and human review.
- Analyze JavaScript AST to identify data-driven content such as inline `COVERS`, `IMAGES`, `LINKS`, and `projects.js`; preserve inline script comments and line breaks.
- Add cautious likely-content / likely-configuration / unknown classification to discovered structures.
- Produce a versioned JSON report with source locations, confidence, and warnings.
- Human approval before any proposed schema becomes editable.
- No database writes, automatic source rewrites, or publishing.

**M1 acceptance:** scan the existing site read-only; report pages, candidate fields, nested repeated patterns, static JavaScript structures, classifications, and source inventory; never execute site JS; never fetch remote resources; never read secrets; write reports outside the source tree; valid versioned JSON.

**Scanner v1 verification (12 December 2026):** GitHub Actions run [48939710009](https://github.com/princebaliyan1234/Universal-AI-CMS/actions/runs/48939710009) passed typecheck, inline-script regression fixture, real portfolio scan, validation, and artifact upload. The scan found 4 HTML pages, 16 sections, 8 static JavaScript structures (including the 20-entry `COVERS` object), 19 possible nested repeated groups, and 0 scanner warnings. The portfolio source repository was checked out read-only and was not modified. Repeated groups and content classifications remain proposals for review.

### M2 — CMS foundation
Portable PostgreSQL schema/migrations, authentication, website/page records, approved schema, content records, drafts, revisions, and dynamic editing forms.

### M3 — Visual management
Hide/show/restore, create/duplicate/delete/reorder approved collection items, media library, replacement, live preview, nested collection support, and recoverable destructive actions.

### M4 — Publishing
Validate drafts, generate immutable versioned JSON snapshots, publish snapshots, add runtime SDK explicitly, last-known-good fallback, revision history, and rollback.

### M5 — AI and universal connectors
Provider-neutral AI adapter, human-reviewed AI suggestions, additional website/framework support, reusable connectors, onboarding, and safeguarded structural editing.

## 8. Scanner design rules

- Use an HTML parser, not regular expressions as the primary parser.
- Candidate libraries to evaluate: `parse5` (HTML), `acorn` or `@babel/parser` (JavaScript AST), `postcss` (CSS), and `zod` (runtime validation).
- Use the smallest dependency set needed for the current task.
- Never execute untrusted source JavaScript.
- Ignore dependency/build directories and secret-like files.
- Record file paths and structural locators.
- Repeated siblings are a clue, not proof of a collection.
- Do not assume all text or images are editable.
- Do not silently discard unsupported structures.
- Scanner writes reports to a separate output location, never into the scanned website.
- Report uncertainty rather than inventing a schema.

## 9. Content and publishing model

Keep separate:
1. Discovered schema — scanner proposal.
2. Approved schema — human-confirmed editable fields.
3. Content records — editable values.
4. Draft state — unpublished changes.
5. Published snapshot — immutable version delivered to the site.

Flow:

```text
Website source → Read-only scanner → Discovery report
→ Human review → Approved schema → Draft editing
→ Validation and preview → Versioned JSON snapshot
→ Website runtime
```

Snapshots need schema and publication version IDs, validation, previous-version retention, rollback, cacheability, and portable JSON export. Never expose private drafts in the public snapshot.

## 10. Security and authorization

- The future CMS needs its own GitHub App/OAuth authorization; ChatGPT's GitHub connection does not authorize the CMS.
- Enforce tenant/workspace and site-level isolation on every server-side read and write.
- Keep the shared engine, each website's source repository, and each website's private CMS data repository separate.
- Private drafts and unpublished revisions must never enter public snapshots; publish only explicitly approved content.
- Use least-privilege access to both source and data repositories; start with read-only source scanning.
- Prefer least-privilege GitHub App permissions.
- Start with read-only access for scanning.
- Request write permission only for a later approved workflow.
- Show diffs and require confirmation before structural commits.
- Never ask the owner to paste personal access tokens or secrets into chat.
- Store credentials in server-side environment variables/secret storage.
- Never commit `.env`, credentials, private keys, or tokens.
- Keep development and production credentials separate.
- Audit destructive actions and preserve revisions where practical.

## 11. Collaboration rules

1. Read this brief and inspect the current repository before continuing.
2. Do not assume a previous chat's work exists; verify it.
3. Inspect relevant files before editing.
4. Work in small, testable milestones.
5. Explain concepts before asking the owner to run commands or change code.
6. Do not change locked architecture without explaining trade-offs and obtaining approval.
7. Report exact files changed and actual test results.
8. Do not modify the existing production website without explicit approval.
9. Prefer manageable cloud/online workflows where practical.
10. Never claim a commit, deployment, or test succeeded without confirmation.
11. If permissions prevent a write, state the exact limitation and do not claim files were created.
12. Keep this document updated after major decisions and milestones.

## 12. Current status — 12 December 2026

### Scanner v1 — implemented and verified
- [x] Read-only HTML, JavaScript, and CSS inventory.
- [x] HTML page/section and text/link/image candidate discovery.
- [x] Nested repeated DOM group detection (low-confidence proposals).
- [x] Static JavaScript object/array analysis without executing website code.
- [x] Inline script whitespace/comment preservation and regression coverage.
- [x] Likely-content / likely-configuration / unknown classification.
- [x] Candidate-specific DOM selectors now use explicit child paths and `:nth-of-type()` segments; CI checks selector uniqueness.
- [x] Real portfolio scan: 4 HTML pages, 16 sections, 8 JavaScript structures, 20 possible repeated groups, 0 scanner warnings.
- [x] Portfolio source repository remained read-only and unchanged.

### Maintenance and Content Model Builder — merged to main (PR #2)
- [x] PR #2 merged by the repository owner into `main` on 12 December 2026; merge commit `e13e933034accf575549ad5713c0c7b6fd0a7a79`.
- [x] Node 24 workflow/dependency updates and Content Model Builder v1 are now part of `main`.

### Approved initial Silence of Scribes content model — decision recorded 12 December 2026
- [x] Owner approved Covers (including nested versions), Navigation, Services, Contact Channels, Testimonials, FAQs, Supported Platforms, Featured Covers, Service Comparison, and Book information.
- [x] Hero Proof Images separately approved: ordered list of four references to existing COVERS records, with per-item alt text.
- [x] Legacy `PROJECTS` data is outside the redesigned homepage scope and is planned for removal; the site profile excludes it if still present but does not require it to exist.
- [x] Remaining model areas are deferred for later implementation, not abandoned.
- [x] Approval means the future editing structure is accepted; it does not enable live editing, database writes, source modifications, or publishing.

### Content Model Builder v1 — implemented on PR #2
- [x] Workflow actions upgraded to Node.js 24-compatible releases: checkout v7, setup-node v7, upload-artifact v6.
- [x] Workflow runtime set to Node.js 24; previous Node.js 20 / punycode / url.parse() deprecation warnings no longer appear.
- [x] Added a separate model-builder workspace and shared proposed-model types.
- [x] Deterministic mapping from scan reports to review-only page fields and collection proposals.
- [x] Identical candidates in the same section are deduplicated to avoid repeated marquee copies.
- [x] Likely-configuration structures are excluded; unknown structures remain cautionary proposals.
- [x] Asset registries such as `IMAGES` are separated from ordinary content collections for later Media Library mapping.
- [x] Nested JavaScript previews are preserved and marked partial.
- [x] Added report-hash-bound approval manifests. Only explicit approved decisions set `editable: true`; rejected and omitted decisions stay non-editable.
- [x] Approval application rejects stale report hashes, unknown IDs, duplicate decisions, malformed decisions, and unsupported manifest versions.
- [x] Added tests for nested data preservation, configuration exclusion, duplicate candidate handling, approval/rejection, stale manifests, unknown IDs, duplicate IDs, and invalid decisions.
- [x] Portfolio review recommendations documented in `docs/SILENCE_OF_SCRIBES_CONTENT_REVIEW.md`.
- [x] Latest verified GitHub Actions [run #54](https://github.com/princebaliyan1234/Universal-AI-CMS/actions/runs/48942203026) passed on Node.js 24: scanner/model-builder typechecks, tests, sample scan, real portfolio scan, proposal generation, empty-manifest application, validation, and artifact upload.
- [x] Latest real proposal: 16 page sections, 110 distinct page-field proposals after deduplication, 25 collection proposals, 1 asset-manifest proposal, and 2 excluded likely-configuration discoveries.
- [x] PR #3 now adds stable unique IDs for repeated DOM proposals and rejects duplicate field/collection IDs before approval.
- [x] The first-round profile approves 11 collection proposals (COVERS, LINKS, Services, Contact Channels, Testimonials, FAQs, Supported Platforms, Featured Covers, both Service Comparison lists, and Hero Proof Images), approves 6 Book-section fields, and excludes legacy `PROJECTS` if it is still present; the structure is optional because the owner is removing the old feature.
- [x] The profile is exact-selector/source/count matched and bound to the scan report SHA-256. Unselected proposals remain pending. Legacy `PROJECTS` is optionally excluded if present; the profile remains valid when the owner removes it.
- [x] The empty-manifest path is still tested separately; all proposals remain pending when no decisions are supplied.
- [x] The Book genres, statistics, synopsis paragraphs, and tags are approved conceptually as nested Book fields but remain pending as repeated-DOM proposals until normalized into the Book schema. Hero Proof Images approved as an ordered list of four COVERS references with accessible alt text.
- [x] Latest artifact [16604161743](https://github.com/princebaliyan1234/Universal-AI-CMS/actions/runs/48944451785/artifacts/16603679184) contains the scan report, proposed model, hash-bound approval manifest, empty reviewed model, and partially approved model.

### Post-PR #2 work in progress — PR #3
- [x] AST-based JavaScript structure inference added: field names, value type unions, optionality, occurrence counts, nested object properties, and array item shapes; literal content values are not copied into schema metadata.
- [x] Inferred shapes are carried into proposed JavaScript collections.
- [x] CI verifies the real 20-record COVERS object, nested versions.key / versions.label, and optional nested review.author / review.text.
- [x] Model-builder tests cover nested and optional shape propagation.
- [x] Scanner typecheck, model-builder typecheck/tests, regression fixture, real portfolio scan, model generation, validation, and artifact upload passed in run #67; scanner validation run #64 passed.
- [x] Explicit report-hash-bound approval profile generated from verified IDs; 11 collection groups approved, 6 Book-section fields approved, and legacy `PROJECTS` excluded when present but optional after the owner's planned removal.
- [x] Stable unique repeated-DOM proposal IDs, duplicate-ID guards, multi-page field-decision handling, and regression tests added.
- [x] CI run [#88](https://github.com/princebaliyan1234/Universal-AI-CMS/actions/runs/48944451785) passed all steps, including empty-manifest safety, profile application, scope validation, and artifact upload; scanner validation run [#82](https://github.com/princebaliyan1234/Universal-AI-CMS/actions/runs/48944455501) passed.
- [ ] Normalize Book genres, statistics, synopsis paragraphs, and tags into nested Book record fields instead of separate repeated-DOM collection proposals.

### Not implemented yet
- Interactive dashboard approval UI.
- Full JavaScript source-value extraction beyond bounded scanner previews.
- Stable reconciliation of field/collection IDs across changed scans; current approval manifests are protected by an exact report hash.
- Neon persistence, authentication, dashboard, content editor, media upload, publishing, and website runtime.
- Per-site private data repository automation and CMS-owned GitHub App/OAuth.

**Current branch:** `feature/approved-content-model-and-deep-inference` (PR #3 open; do not merge until the owner reviews it).

**Latest verified CI:** [portfolio scan run #88](https://github.com/princebaliyan1234/Universal-AI-CMS/actions/runs/48944451785) and [scanner validation run #82](https://github.com/princebaliyan1234/Universal-AI-CMS/actions/runs/48944455501) both succeeded. The [artifact](https://github.com/princebaliyan1234/Universal-AI-CMS/actions/runs/48944451785/artifacts/16603679184) contains the report, proposal, approval manifest, empty-reviewed model, and approved-scope model.

### Generic content model and mapping layer — in progress
- [x] Added site-independent generic schema types for collections, nested fields, source bindings, site identity, and approval state.
- [x] Added deterministic generic mapping that preserves each website's original collection/field names and source locators without guessing business semantics.
- [x] Added unrelated fixture coverage for `CLIENT_STORIES` and `PHOTO_SESSIONS`, including nested optional fields and non-editable pending state.
- [x] Documented the generic contract and the boundary between universal mapping and the Silence of Scribes-specific approval profile.
- [x] GitHub Actions run [#112](https://github.com/princebaliyan1234/Universal-AI-CMS/actions/runs/48946243556) passed scanner/model-builder typechecks, generic mapping tests, the read-only portfolio scan, approval-profile application, validation, and artifact upload.

## 13. Decision log

| Decision | Status |
|---|---|
| Hybrid architecture | Confirmed |
| Separate CMS repository | Confirmed |
| Public shared engine + private per-website data repositories | Confirmed (12 Dec 2026) |
| Neon as operational content store; Git data repos as versioned export/configuration layer | Confirmed (12 Dec 2026) |
| Explicit open-source licence | Pending decision; public visibility is not a licence |
| CMS-owned GitHub App/OAuth onboarding | Required design; not implemented |
| Existing website remains separate | Confirmed |
| React + TypeScript dashboard | Planned |
| TypeScript HTTP API / Netlify Functions initially | Planned |
| Neon PostgreSQL | Confirmed choice |
| Cloudflare R2 / S3-compatible media | Candidate |
| Vanilla JS runtime SDK | First adapter planned; not a CMS-wide stack restriction |
| Provider-neutral AI | Planned; provider undecided |
| Deterministic read-only Scanner v1 | Confirmed direction |
| CMS GitHub authorization | Not implemented |

## 14. New-chat handoff prompt

> This is the master brief for my Universal AI CMS project. Read it fully and treat it as the project's source of truth. Continue from the verified current status, not assumptions. First inspect the current GitHub repository and confirm what exists. Follow the architecture, safety rules, milestone order, and beginner-friendly workflow. Do not modify my existing website repository unless I explicitly approve it. Explain changes before making them and report only verified commits and test results.

**Maintenance:** Update this document after every major architecture decision, completed milestone, repository restructure, or provider/stack change. Keep status factual and dated.

### Hero Proof Images profile isolation
- [x] Removed Hero Proof Images selector and `COVERS` relationship assumptions from the generic proposal builder.
- [x] Added opt-in `applySilenceOfScribesContentProfile`; it checks the exact reviewed selector and four-item count before adding `coverRef` → `COVERS` and `altText`.
- [x] CLI and CI explicitly select the Silence of Scribes profile for site-specific model outputs; generic proposals remain domain-agnostic.
- [x] Tests confirm generic-builder isolation, site-profile enrichment, pending/non-editable safety, and fail-closed behavior when the expected group is absent.
- [x] CI run [#118](https://github.com/princebaliyan1234/Universal-AI-CMS/actions/runs/48946773519) passed all typechecks, tests, scans, profile applications, and validation.
