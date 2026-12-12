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
- statically discoverable JavaScript objects and arrays, including a bounded nested preview;
- source file, line, column, and structural locator for each candidate. Candidate selectors use an explicit child path with `nth-of-type()` segments so repeated paragraphs, links, and images in one section do not all point to the same broad selector.

## Pipeline

1. Enumerate supported files.
2. Ignore dependency/build folders and secret-like files.
3. Parse HTML structurally.
4. Identify semantic sections and likely content containers.
5. Extract candidate headings, paragraphs, list text, buttons, links, and images, recording a unique structural selector for each candidate.
6. Detect repeated sibling patterns at nested DOM levels conservatively, retaining low confidence until reviewed. Ignore known visual-only stagger and layout modifiers (for example, animation delay classes) so semantically identical cards can still be grouped.
7. Extract inline script source without normalizing whitespace or comments, then parse JavaScript with Acorn without executing it.
8. Discover object/array initializers and simple object/array assignments.
9. Extract only statically knowable literal values into a bounded preview; dynamic expressions are omitted.
10. Classify discovered structures as likely content, likely configuration, or unknown using cautious deterministic heuristics.
11. Validate and write the report outside the scanned source tree.

## JavaScript analysis boundaries

The JavaScript pass is intentionally static:
- it never evaluates source code or calls website functions;
- it recognizes variable declarations and simple assignments whose values are object or array literals;
- it records collection names, top-level item counts, object keys, source offsets, and line/column locations;
- it includes only a bounded preview (up to three top-level entries) and preserves nested object/array shape within that preview;
- function calls, identifiers, getters, computed properties, and other dynamic expressions are not executed and are omitted from the preview;
- inline script extraction preserves original line breaks so `//` comments cannot swallow later declarations;
- parsing failures become warnings and do not stop the rest of the site scan;
- each discovery receives a cautious `likely-content`, `likely-configuration`, or `unknown` classification with a reason; classification is a review aid, not permission to edit.

This is a discovery aid, not a guarantee that every runtime value is captured. Framework state, imported data, API responses, and values assembled at runtime require later adapters or human review.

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

The HTML pass cannot reliably infer every runtime-generated element, CSS background image, framework component, or semantic relationship. Candidate selectors identify a DOM node but do not prove that the content is safe or appropriate to edit; human approval is still required. Nested sibling detection can surface false positives and all repeated groups remain review candidates. The JavaScript pass currently recognizes literal object/array initializers and simple assignments; imported values, computed properties, and runtime-generated content remain out of scope.
