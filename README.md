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

## Current milestone: Scanner v1

Build a deterministic, read-only scanner that can inspect a website source directory and produce a JSON discovery report.

Scanner v1 will:
- inventory HTML, JavaScript, and CSS files;
- discover pages and likely sections;
- extract candidate text, links, and images;
- flag possible repeated sibling groups;
- preserve source file and selector information;
- report uncertainty and warnings.

It will not execute website JavaScript, rewrite source files, connect to production databases, or publish content.

## Repository structure

```text
apps/                       # dashboard, API, website runtime (later milestones)
packages/
  scanner/                  # read-only source scanner
  content-schema/           # shared report and content types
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

Read [the Project Master Brief](docs/PROJECT_MASTER_BRIEF.md) before making architectural or implementation decisions. See [Scanner Design](docs/SCANNER_DESIGN.md) for the first milestone.

## Run the scanner (after installing dependencies)

From the repository root:

```bash
npm install
npm run scan -- --source ./path/to/site --out ./scanner-report.json
```

The scanner writes the report to the requested output path. Keep that path outside the scanned website directory.
