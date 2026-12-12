# Universal AI CMS

A reusable, AI-assisted content management system for existing websites.

The first target is the **Silence of Scribes** website, but the scanner, schema, runtime, and dashboard are being designed for reuse across different websites.

## Architecture

- **GitHub:** application code, website structure, scanner definitions, schemas, migrations, and versioned structural changes.
- **Neon PostgreSQL:** live content, drafts, revisions, and publishing metadata, using portable PostgreSQL.
- **Dashboard:** React + TypeScript.
- **API:** TypeScript HTTP API; Netlify Functions initially.
- **Website runtime:** small vanilla JavaScript SDK that loads published JSON snapshots.
- **Media:** S3-compatible object storage; Cloudflare R2 is the initial candidate.
- **AI:** provider-independent server-side adapter. Core scanning must work without AI.

## Multi-website architecture and data separation

This is the shared CMS engine repository. The intended product distribution model is:

- **Shared CMS engine:** reusable scanner, dashboard, API, schemas, runtime, publishing engine, migrations, and integrations live here.
- **Private website data repository:** each connected website has its own separate private repository for approved site configuration, content-model definitions, portable content exports, media manifests, published snapshot artifacts, and backup metadata.
- **Website source repository:** the customer's original site code remains separate from the CMS engine and the CMS data repository.
- **Neon PostgreSQL:** the operational database for active content, drafts, revisions, and publication metadata. Per-website Git repositories are for versioning, portability, and exports—not frequent live writes.

Every site must be isolated by tenant/workspace and site identity, with server-side authorization on every operation. Private drafts and unpublished revisions must never be included in public website snapshots. Only explicitly approved content may be published.

The future product must use its own GitHub App/OAuth authorization flow. A developer's ChatGPT GitHub connection does not authorize the CMS to access customer repositories. Start source-repository access as read-only and request write access only for explicitly approved workflows.

**Licensing note:** this repository may be publicly visible, but public visibility does not grant an open-source licence. An explicit licence must be selected and added before the project is described as open source or offered for unrestricted reuse.

## Current milestones: Scanner v1 and Content Model Builder v1

Build a deterministic, read-only scanner that can inspect a website source directory and produce a JSON discovery report.

Scanner v1 will:
- inventory HTML, JavaScript, and CSS files;
- discover pages and likely sections;
- extract candidate text, links, and images;
- flag possible repeated sibling groups, including nested DOM collections;
- preserve inline JavaScript comments and line breaks while extracting static data;
- label JavaScript structures as likely content, likely configuration, or unknown for human review;
- preserve source file and selector information;
- report uncertainty and warnings.

It will not execute website JavaScript, rewrite source files, connect to production databases, or publish content.

The Content Model Builder converts the scan report into a review-only proposal of page fields and collections. All proposals require human approval and remain non-editable by default. Likely configuration is excluded, unknown structures are flagged for caution, and nested previews are retained. See [Content Model Builder v1](docs/CONTENT_MODEL_BUILDER.md) and the [Silence of Scribes content review](docs/SILENCE_OF_SCRIBES_CONTENT_REVIEW.md).

## Repository structure

```text
apps/                       # dashboard, API, website runtime (later milestones)
packages/
  scanner/                  # read-only source scanner
  content-schema/           # shared report and content types
  model-builder/            # deterministic review-only content model proposals
docs/                       # project brief, architecture, decisions
```

Only scaffold what the current milestone needs. Do not create empty applications prematurely.

## Safety and development principles

1. Scan read-only; never modify the connected website during discovery.
2. Treat discoveries as proposals requiring human approval.
3. Never execute untrusted website JavaScript during scanning.
4. Never expose credentials or secrets in browser code, logs, or reports.
5. Keep providers replaceable and data exportable.
6. Show diffs and request approval before structural code changes.
7. Preserve existing website behavior when runtime integration eventually begins.
8. Do not claim a commit, test, permission change, or deployment succeeded unless verified.

## Project source of truth

Read [the Project Master Brief](docs/PROJECT_MASTER_BRIEF.md) before making architectural or implementation decisions. It records the public-engine/private-data-repository model and security boundaries. See [Scanner Design](docs/SCANNER_DESIGN.md) and [Content Model Builder](docs/CONTENT_MODEL_BUILDER.md) for the discovery and proposal pipeline.

## Run the scanner (after installing dependencies)

From the repository root:

```bash
npm install
npm run scan -- --source ./path/to/site --out ./scanner-report.json
npm run modelcheck
npm run modeltest
npm run model -- --report ./scanner-report.json --out ./content-model.json --manifest-out ./content-model-approvals.json
# After reviewing the proposal and adding explicit decisions:
npm run model -- --report ./scanner-report.json --out ./reviewed-content-model.json --decisions ./content-model-approvals.json
```

The scanner writes the report to the requested output path. Keep that path outside the scanned website directory. The model builder reads that report and writes a separate review-only proposal plus an optional report-hash-bound approval template. It never edits the website or enables fields automatically. Only explicit approved decisions can set a proposal to editable; stale reports, unknown IDs, duplicate decisions, and malformed decisions are rejected.
