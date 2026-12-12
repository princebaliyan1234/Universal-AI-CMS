# Silence of Scribes — Content Discovery Review

Review source: Scanner report and Content Model Builder output from the 12 December 2026 read-only scan.

The owner approved the initial content-model scope on 12 December 2026. This document records the approved scope and the remaining implementation/review boundaries. Approval accepts the proposed future structure; it does not enable editing, write to Neon, modify the website source, or publish content.

The latest generated proposal contains 110 distinct page-field proposals (after deduplicating repeated copies), 25 collection proposals, 1 separate asset-manifest proposal, and 2 excluded likely-configuration discoveries. All field and collection proposals remain pending.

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
| `PROJECTS` (8) | `projects.js`, project cards with image keys and links | Keep out of the first live model; mark as dormant/needs decision | The renderer looks for `#recentProjectsGrid`, which is absent from the current `index.html`. Do not activate hidden data accidentally. It may be useful if that homepage section is intentionally restored later. |
| `cgActive` (2) | `covers.html`, selected gallery item per panel | Exclude | Runtime UI selection state, not content. |
| `cgToken` (0) | `covers.html`, request counter used to ignore stale async responses | Exclude | Runtime concurrency state, not content. |

The scan also excluded likely-configuration discoveries `config` and `formData`. Keep them excluded; do not turn backend or form runtime state into editable website content.

## Repeated HTML discoveries

| Discovery | Count | Recommendation | Treatment |
|---|---:|---|---|
| Book genres | 4 | Approve as a Book field | Store as a list on the Book record, not a separate collection. |
| Book statistics | 3 | Approve as Book fields | Model views, chapter count and status as separate typed fields. Values may change over time. |
| Book synopsis paragraphs | 3 | Approve as a Book field | Preserve paragraph boundaries in a rich-text or structured paragraph field. |
| Book tags | 9 | Approve as a Book field | Store as an ordered list of tags. |
| Contact channel cards | 4 | Approve as Contact Channels | Genuine owner-managed links such as Instagram, YouTube, Fiverr and writing platforms. |
| Service cards | 6 | Approve as Services | The six `.home-deliver` articles form a genuine service collection. Their `d1`–`d6`, `scroll-reveal`, `is-wide`, and `is-soon` classes are visual modifiers, not different content types. |
| Contact form groups | 4 | Exclude from content | These are name/email/subject/message controls. Keep form behavior and validation in application code. |
| Contact subject options | 6 | Defer to future form settings | These are selectable form choices, not general page content. |
| Typographic gallery cards | 4 | Do not model separately | Rendered from the `COVERS` source. |
| Illustration gallery cards | 16 | Do not model separately | Rendered from the same `COVERS` source. |
| Hero proof images | 4 | Approve as a small ordered list if owner wants to change the featured proof images | These are a deliberate visual selection, not a general gallery. |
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
3. **Contact Channels** — social and contact links.
4. **Testimonials** — only unique review cards, not marquee duplicates.
5. **FAQs** — question and answer records.
6. **Supported Platforms** — ordered list.
7. **Featured Covers** — homepage selection referencing Covers.
8. **Service Comparison** — two ordered lists (our benefits and comparison copy).
9. **Book** — one record with title, status, cover media reference, external link, genres, statistics, synopsis paragraphs and tags.
10. **Hero Proof Images** — optional small ordered list; approve only if this strip should be owner-managed.
11. **Services** — six service records; preserve the coming-soon status on the YouTube thumbnails service.

## Keep out of first approval

- `IMAGES` as a raw collection (use Media Library references instead).
- `PROJECTS` until the homepage renderer/section is intentionally used.
- `cgActive`, `cgToken`, form controls, form subject options, animation wrapper groups, and gallery card duplicates.
- `config` and `formData`.

## Approval boundary and deferred work

The owner has approved the scope listed above. The implementation must still generate an explicit report-hash-bound approval manifest using verified proposal IDs. The manifest must never approve uncertain runtime state, gallery duplicates, form controls, or dormant `PROJECTS`. Hero Proof Images remain optional and excluded until separately confirmed. Approval means the structure is accepted as a future CMS editing target. It does not itself modify the source website, write to Neon, or publish content. Remaining model areas are deferred for later implementation.

Before enabling the Covers model in an editor, the complete source object and all 20 entries must be extracted and validated. The scanner preview is intentionally partial and is not a safe replacement for full source data.
