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
- asset-manifest proposals separated from ordinary editable collections;
- source locations, confidence, review notes, and partial-preview flags;
- a SHA-256 hash tying approval decisions to the exact scanner report.

## Mapping rules

1. HTML candidates become proposed fields, retaining their text/link/image type, value, selector, and confidence.
2. JavaScript discoveries classified as `likely-content` become collection proposals.
3. `unknown` JavaScript discoveries remain visible as cautionary proposals; they are not silently promoted to approved content.
4. `likely-configuration` discoveries are excluded from the proposed content model and recorded separately with a reason.
5. Obvious asset registries such as `IMAGES` are routed to `assetManifests`, not ordinary collections. They will later be resolved into Media Library references.
6. Repeated DOM groups become low-confidence collection proposals. Repeated markup may be layout duplication or controls, not a real editable collection.
7. JavaScript sample previews are preserved as-is, including nested objects and arrays such as `COVERS → entry → versions`. The report only contains a bounded preview, so each proposal marks its preview as partial.

## Generate a proposal and approval template

From the repository root:

```bash
npm run scan -- --source ./path/to/site --out ./scanner-report.json
npm run model -- --report ./scanner-report.json --out ./content-model.json --manifest-out ./content-model-approvals.json
```

The approval manifest is tied to the exact report hash. Its `fields` and `collections` arrays start empty, which means every proposal remains pending. Add explicit decisions only after reviewing the generated model.

Example decision entry:

```json
{
  "id": "covers",
  "decision": "approved"
}
```

Use the exact IDs from `content-model.json`. A decision may be `approved` or `rejected`; an omitted ID remains pending.

## Apply decisions

```bash
npm run model -- --report ./scanner-report.json --out ./reviewed-content-model.json --decisions ./content-model-approvals.json
```

The command rejects:
- an approval manifest for a different scanner report hash;
- unknown field or collection IDs;
- duplicate decisions;
- unsupported manifest versions.

Only an explicit `approved` decision sets `editable: true`. Rejected proposals remain non-editable. All omitted proposals remain pending and non-editable.

## Approval and safety

- Every field and collection starts with `approvalStatus: "pending"` and `editable: false`.
- Approval records which structures are accepted as future editing targets; it does not yet implement editing, database writes, or publishing.
- No proposal is permission to edit or publish.
- Likely configuration is excluded.
- Asset path registries are not exposed as content collections.
- Unknown structures require careful human review.
- The builder is a local transformation: it does not write to the website source, database, GitHub, or publish snapshots.
- Full source data must be fetched and checked before an approved model is used to edit content.

## Current boundaries

This increment provides a deterministic proposal generator and a hash-bound, explicit approval-manifest workflow. It does not yet provide an interactive approval UI, full-value extraction beyond bounded scanner previews, stable identity reconciliation across scans, Neon persistence, or website publishing.
