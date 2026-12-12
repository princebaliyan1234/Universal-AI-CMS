# Scanner v1 Design

## Goal

Discover likely editable content in an existing website without changing that website.

## Input and output

Input: a local directory containing website source files.

Output: a versioned JSON report containing:
- scan metadata and warnings;
- HTML, JavaScript, and CSS inventory;
- discovered pages and sections;
- candidate text, link, and image fields;
- possible repeated sibling groups;
- source file and structural locator for each candidate.

## Pipeline

1. Enumerate supported files.
2. Ignore dependency/build folders and secret-like files.
3. Parse HTML structurally.
4. Identify semantic sections and likely content containers.
5. Extract candidate headings, paragraphs, list text, buttons, links, and images.
6. Detect repeated direct-child patterns conservatively.
7. Record JS/CSS inventory.
8. Add AST-based JS data discovery in a later Scanner v1 increment.
9. Validate and write the report outside the scanned source tree.

## Multi-tenant product context

Scanner is part of a shared CMS engine that will serve multiple independent websites. Scanner output must retain an explicit site/workspace association in the future ingestion pipeline, and discovery results from one tenant must never be visible to another tenant without authorization.

The scanner itself remains a read-only source-analysis tool. The future product's GitHub integration must connect through its own GitHub App/OAuth flow:
- source repository access starts read-only;
- the website source repository is distinct from that site's private CMS data repository;
- each website can have its own private data repository for approved configuration, schema, content exports, manifests, and snapshot artifacts;
- active drafts and revisions live in the operational Neon database;
- private drafts must never be copied into public website snapshots;
- any later write permission or structural source change requires explicit customer approval.

Do not store customer secrets, tokens, or credentials in scanner reports or per-site data repositories. Tenant isolation and authorization are enforced by the API/product layer, not assumed from repository names or client-supplied identifiers.

## Safety constraints

- Never write into the scanned website directory.
- Never execute website JavaScript.
- Never load remote resources.
- Never include environment files, credentials, or private keys.
- Treat all discovered fields and collections as proposals.
- Do not automatically modify or publish source.

## Known limitations of the first increment

The initial HTML pass cannot reliably infer every runtime-generated element, CSS background image, framework component, or semantic relationship. It must report uncertainty. JavaScript AST analysis and CSS selector correlation are planned follow-ups.
