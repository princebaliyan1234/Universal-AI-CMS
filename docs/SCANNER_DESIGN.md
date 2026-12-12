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

## Safety constraints

- Never write into the scanned website directory.
- Never execute website JavaScript.
- Never load remote resources.
- Never include environment files, credentials, or private keys.
- Treat all discovered fields and collections as proposals.
- Do not automatically modify or publish source.

## Known limitations of the first increment

The initial HTML pass cannot reliably infer every runtime-generated element, CSS background image, framework component, or semantic relationship. It must report uncertainty. JavaScript AST analysis and CSS selector correlation are planned follow-ups.
