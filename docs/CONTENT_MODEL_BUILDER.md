# Content Model Builder v1

## Purpose

Convert a Scanner v1 report into a draft content model that a website owner can inspect and approve. The builder is deterministic and does not require an AI provider.

## Input and output

Input: a version 1.0 `ScanReport`.

Output: a version 1.0 `ProposedContentModel` containing:
- page sections and candidate HTML fields;
- JavaScript object/array collection proposals;
- repeated DOM group proposals;
- excluded likely-configuration discoveries;
- source locations, confidence, review notes, and partial-preview flags.

## Mapping rules

1. HTML candidates become proposed fields, retaining their text/link/image type, value, selector, and confidence.
2. JavaScript discoveries classified as `likely-content` become collection proposals.
3. `unknown` JavaScript discoveries remain visible as cautionary proposals; they are not silently promoted to approved content.
4. `likely-configuration` discoveries are excluded from the proposed content model and recorded separately with a reason.
5. Repeated DOM groups become low-confidence collection proposals. Repeated markup may be layout duplication or controls, not a real editable collection.
6. JavaScript sample previews are preserved as-is, including nested objects and arrays such as `COVERS → entry → versions`. The report only contains a bounded preview, so each proposal marks its preview as partial.

## Approval and safety

- Every field and collection starts with `approvalStatus: "pending"` and `editable: false`.
- No proposal is permission to edit or publish.
- Likely configuration is excluded.
- Unknown structures require careful human review.
- The builder is a pure transformation: it does not write to the website source, database, GitHub, or publish snapshots.
- Full source data must be fetched and checked before an approved model is used to edit content.

## Current boundaries

This first increment creates a review-only proposal from the existing scanner report. It does not yet provide an interactive approval UI, full-value extraction beyond the scanner's bounded preview, stable identity reconciliation across scans, or persistence to Neon/private site data repositories.
