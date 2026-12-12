# Silence of Scribes — Content Discovery Review

Review source: Scanner report and Content Model Builder output from the 12 December 2026 read-only scan.

The owner approved the initial content-model scope on 12 December 2026. This document records the approved scope and the remaining implementation/review boundaries. Approval accepts the proposed future structure; it does not enable editing, write to Neon, modify the website source, or publish content.

The generated proposal contains 110 distinct page-field proposals (after deduplicating repeated copies), 25 collection proposals, 1 separate asset-manifest proposal, and 2 excluded likely-configuration discoveries. The updated approval profile approves 11 collection proposals (including Hero Proof Images) and the 6 fields in the featured Book section, excludes the legacy `PROJECTS` data, and leaves all other proposals pending. The Book genres, statistics, synopsis paragraphs, and tags are approved conceptually as fields on the Book record, but their repeated-DOM proposals remain pending until the model builder maps them into the Book schema rather than exposing them as separate collections.

## Page-level field candidates

The first scan contained 123 raw HTML field candidates across 16 sections: 87 text candidates, 34 links, and 2 image references. These are not 123 approvals. Some candidates are repeated marquee copies, and some text candidates are functional controls.

The scanner now records a unique structural selector for each candidate using an explicit child path and `:nth-of-type()` segments. The model builder also deduplicates identical kind/label/value candidates within a section so repeated marquee copies do not become duplicate fields. CI checks selector uniqueness.

Recommended handling:
- Approve ordinary headings, descriptive paragraphs, owner-managed links, and image references after checking their context.
- Treat image fields as Media Library references, not free-form path text.
- Do not approve interactive button labels such as `Copy ID`, `Send Message`, `All`, or `Spine & Back` as ordinary content fields. These belong to functional UI or gallery-filter behavior.
- Keep repeated homepage cover links as one curated Featured Covers list, not multiple copies created by the marquee animation.
- The Discord contact card is rendered as non-link markup and is not captured by the Contact Channels repeated-link group; add it deliberately as a contact channel if desired.

## JavaScript discoveries

| Discovery | Evidence | Recommendation | Reason |
|---|---|---|---|
| `COVERS` (20) | `covers.html`, object entries with title, tag, description, links, reviews, Fiverr URL and nested `versions` | Approve as the primary Covers collection | This is the authoritative source for the gallery. Preserve each entry's nested versions and optional fields. |
| `IMAGES` (30) | `images.js`, key-to-file-path map | Route to the Media Library as asset references; do not expose as an ordinary collection | It is an asset registry. CMS content should reference media IDs/paths, not edit a duplicate string map. |
| `LINKS` (4) | `nav.js`, href/label and optional CTA flag | Approve as Navigation Links | The array directly drives the shared navigation rendered by nav.js. |
| `PROJECTS` (8, legacy) | `projects.js`, project cards with image keys and links | Exclude; owner has removed this homepage feature and plans to delete the remaining legacy data | Projects are not part of the redesigned homepage or the approved content model. The site-specific profile rejects the legacy structure if it is still present, but does not require it to exist after cleanup. |
| `cgActive` (2) | `covers.html`, selected gallery item per panel | Exclude | Runtime UI selection state, not content. |
| `cgToken` (0) | `covers.html`, request counter used to ignore stale async responses | Exclude | Runtime concurrency state, not content. |

The scan also excluded likely-configuration discoveries `config` and `formData`. Keep them excluded; do not turn backend or form runtime state into editable website content.

## Repeated HTML discoveries

| Discovery | Count | Recommendation | Treatment |
|---|---:|---|---|
| Book genres | 4 | Approved as a nested Book field | Store as an ordered list on the Book record, not a separate collection. The repeated-DOM proposal remains pending until it is mapped into the Book schema. |
| Book statistics | 3 | Approved as typed Book fields | Model views, chapter count and status as separate typed fields. Values may change over time. The repeated-DOM proposal remains pending until mapped. |
| Book synopsis paragraphs | 3 | Approved as a Book field | Preserve paragraph boundaries in a rich-text or structured paragraph field. The repeated-DOM proposal remains pending until mapped. |
| Book tags | 9 | Approved as a nested Book field | Store as an ordered list of tags, not a separate collection. The repeated-DOM proposal remains pending until mapped. |
| Contact channel cards | 4 | Approve as Contact Channels | Genuine owner-managed links such as Instagram, YouTube, Fiverr and writing platforms. |
| Service cards | 6 | Approve as Services | The six `.home-deliver` articles form a genuine service collection. Their `d1`–`d6`, `scroll-reveal`, `is-wide`, and `is-soon` classes are visual modifiers, not different content types. |
| Contact form groups | 4 | Exclude from content | These are name/email/subject/message controls. Keep form behavior and validation in application code. |
| Contact subject options | 6 | Defer to future form settings | These are selectable form choices, not general page content. |
| Typographic gallery cards | 4 | Do not model separately | Rendered from the `COVERS` source. |
| Illustration gallery cards | 16 | Do not model separately | Rendered from the same `COVERS` source. |
| Hero proof images | 4 | Owner-approved | Model as an ordered list of references to existing `COVERS` records, with optional per-item alt text. Do not duplicate image files or cover records. |
| Platform marquee wrapper sets | 4 | Exclude | Repeated animation copies. |
| Platform badges | 4 | Approve as Supported Platforms | Genuine list of supported publishing platforms. |
| Review marquee wrapper sets | 3 | Exclude | Repeated animation copies. |
| Testimonial cards | 3 unique cards | Approve as Testimonials | Genuine customer feedback. Avoid importing duplicated marquee copies. |
| Homepage work marquee wrapper sets | 3 | Exclude | Repeated animation copies. |
| Homepage cover links | 6 | Approve as Featured Covers | Curated homepage selection. Prefer references to Covers records where a reliable match exists instead of duplicating full cover content. |
| Our comparison bullets | 7 | Approve as a comparison list | Owner-managed service benefits. |
| Other-provider comparison bullets | 7 | Approve as a comparison list | Owner-managed comparison copy; keep a separate group/type from the benefits list. |
| FAQ details | 6 | Approve as FAQs | Genuine question-and-answer content. |

## Owner-approved initial content model

1. **Covers** — primary collection; preserve nested `versions`, optional client links and reviews.
2. **Navigation Links** — shared site navigation.
3. **Services** — six service records; preserve the coming-soon status on the YouTube thumbnails service.
4. **Contact Channels** — social and contact links.
5. **Testimonials** — only unique review cards, not marquee duplicates.
6. **FAQs** — question and answer records.
7. **Supported Platforms** — ordered list.
8. **Featured Covers** — homepage selection referencing Covers.
9. **Service Comparison** — two ordered lists (our benefits and comparison copy).
10. **Book** — one record with title, status, cover media reference, external link, genres, statistics, synopsis paragraphs and tags.
11. **Hero Proof Images** — optional ordered list of four references to existing Covers records, with accessible alt text. The array order controls the strip order.

## Keep out of first approval

- `IMAGES` as a raw collection (use Media Library references instead).
- `PROJECTS` (explicitly rejected from the initial model) until the homepage renderer/section is intentionally used.
- `cgActive`, `cgToken`, form controls, form subject options, animation wrapper groups, and gallery card duplicates.
- No separate raw image collection for the Hero Proof Images; use references to `COVERS` records.
- `config` and `formData`.

## Approval boundary and deferred work

The owner approved the scope listed above. The first explicit approval profile is now generated from verified proposal IDs and bound to the exact scanner report SHA-256. CI confirms 11 approved collection proposals (including the four-item Hero Proof Images group), 6 approved Book-section fields, and exclusion of legacy `PROJECTS` when that structure is still present. Its absence after the planned cleanup is valid. All other proposals remain pending. The four Book subgroups (genres, statistics, synopsis paragraphs and tags) are not approved as independent collections; they still need to be normalized into the Book record schema. The profile does not approve uncertain runtime state, gallery duplicates, or form controls. Approval means the structure is accepted as a future CMS editing target. It does not enable a dashboard, write to Neon, modify the source website, or publish content.

Before enabling the Covers model in an editor, the complete source object and all 20 entries must be extracted and validated. The scanner preview is intentionally partial and is not a safe replacement for full source data.
