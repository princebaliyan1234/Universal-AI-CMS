import type {
  ContentModelApprovalManifest,
  ProposedAssetManifest,
  ProposedCollection,
  ProposedContentModel,
  ProposedField,
  ScanReport
} from "../../content-schema/src/index.js";

function fieldId(page: string, sectionId: string, candidateId: string): string {
  return [page, sectionId, candidateId].join(":").replace(/[^a-z0-9:_-]/gi, "-");
}

// FNV-1a 64-bit gives repeated DOM groups a compact, deterministic ID based on
// their complete source identity instead of a truncated selector slug.
function stableHash(value: string): string {
  let hash = 0xcbf29ce484222325n;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= BigInt(value.charCodeAt(index));
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, "0");
}

function repeatedGroupId(page: string, selector: string): string {
  const pageSlug = page.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `dom-${pageSlug}-${stableHash(page + "\\0" + selector)}`;
}

function assertUniqueIds(ids: string[], kind: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`Duplicate ${kind} proposal ID: ${id}`);
    seen.add(id);
  }
}

function assertUniqueProposalIds(model: ProposedContentModel): void {
  assertUniqueIds(model.pages.flatMap((page) => page.fields.map((field) => field.id)), "field");
  assertUniqueIds(model.collections.map((collection) => collection.id), "collection");
}

/**
 * Converts scanner discoveries into a review-only model proposal.
 * It never enables editing and never copies likely configuration into the model.
 */
export function buildProposedContentModel(
  report: ScanReport,
  sourceReportHash: string
): ProposedContentModel {
  const pages = report.pages.flatMap((page) =>
    page.sections.map((section) => ({
      id: section.id,
      page: page.path,
      heading: section.heading,
      selector: section.selector,
      fields: section.candidates
        .filter((candidate, index, candidates) =>
          candidates.findIndex((other) =>
            other.kind === candidate.kind &&
            other.label === candidate.label &&
            other.value === candidate.value
          ) === index
        )
        .map((candidate): ProposedField => ({
          id: fieldId(page.path, section.id, candidate.id),
          label: candidate.label,
          type: candidate.kind,
          currentValue: candidate.value,
          source: candidate.source,
          confidence: candidate.confidence,
          approvalStatus: "pending",
          editable: false,
          reviewNote: "Candidate extracted from HTML. Confirm that this is owner-managed content and that the selector is stable. Identical candidates in the same section are deduplicated to avoid repeated marquee copies."
        }))
    }))
  );

  const excluded = report.javascriptData
    .filter((item) => item.classification === "likely-configuration")
    .map((item) => ({
      id: item.id,
      name: item.name,
      sourceFile: item.file,
      reason: "Excluded because the scanner classified this structure as likely runtime or backend configuration."
    }));

  const isAssetManifest = (name: string): boolean =>
    /^(images?|assets?|media)$/i.test(name);

  const assetManifests: ProposedAssetManifest[] = report.javascriptData
    .filter((item) => item.classification !== "likely-configuration" && isAssetManifest(item.name))
    .map((item) => ({
      id: item.id,
      name: item.name,
      itemCount: item.itemCount,
      samplePreview: item.preview,
      previewIsPartial: true,
      sourceFile: item.file,
      reviewNote: "Asset path registry detected. Resolve these paths into Media Library references; do not expose this registry as an ordinary editable content collection."
    }));

  const javascriptCollections: ProposedCollection[] = report.javascriptData
    .filter((item) => item.classification !== "likely-configuration" && !isAssetManifest(item.name))
    .map((item) => ({
      id: item.id,
      name: item.name,
      sourceKind: item.kind === "array" ? "javascript-array" : "javascript-object",
      itemCount: item.itemCount,
      samplePreview: item.preview,
      previewIsPartial: true,
      inferredShape: item.shape,
      source: {
        file: item.file,
        variable: item.name,
        line: item.source.line,
        column: item.source.column
      },
      classification: item.classification === "likely-content" ? "likely-content" : "unknown",
      confidence: item.confidence,
      approvalStatus: "pending",
      editable: false,
      reviewNote: item.classification === "likely-content"
        ? "Likely website content. Review the complete source shape and approve fields before enabling editing."
        : "Unclassified application data. Review carefully; do not enable editing until its purpose and safety are confirmed."
    }));

  const repeatedCollections: ProposedCollection[] = report.repeatedGroups.map((group) => ({
    id: repeatedGroupId(group.page, group.selector),
    name: group.selector,
    sourceKind: "repeated-dom-group",
    itemCount: group.itemCount,
    samplePreview: group.sampleLabels,
    previewIsPartial: true,
    source: {
      file: group.page,
      selector: group.selector
    },
    classification: "unknown",
    confidence: group.confidence,
    approvalStatus: "pending",
    editable: false,
    reviewNote: "Repeated markup is only a visual-pattern hint. Confirm that these items form a real content collection rather than duplicated layout or controls."
  }));

  const model: ProposedContentModel = {
    modelVersion: "1.0",
    sourceReportVersion: report.schemaVersion,
    sourceReportHash,
    pages,
    collections: [...javascriptCollections, ...repeatedCollections],
    assetManifests,
    excluded,
    safety: {
      requiresHumanApproval: true,
      fieldsEditableByDefault: false,
      configurationExcluded: true,
      websiteSourceModified: false
    }
  };
  assertUniqueProposalIds(model);
  return model;
}

/**
 * Applies explicit human decisions to an existing proposal.
 * Unknown IDs, duplicate decisions, and stale report hashes are rejected.
 */

/** Optional site-specific exclusion: redesigned sites may have removed legacy Projects data. */
export function findLegacyProjectsForRejection(model: ProposedContentModel): ProposedCollection[] {
  const matches = model.collections.filter((item) =>
    item.name === "PROJECTS" && item.source.variable === "PROJECTS" &&
    item.source.file === "projects.js"
  );
  if (matches.length > 1) {
    throw new Error("Multiple legacy PROJECTS structures were found; review the site-specific profile.");
  }
  return matches;
}

/**
 * Applies reviewed, website-specific semantics to the generic proposal.
 * This profile is deliberately separate from buildProposedContentModel so the
 * universal builder never assumes Silence of Scribes selectors or collections.
 */
export function applySilenceOfScribesContentProfile(model: ProposedContentModel): ProposedContentModel {
  const selector = "#hero > div.container.home-hero-inner > div.home-hero-text > div.fade-in.home-proof > div.home-proof-covers > img";
  const matches = model.collections.filter((item) =>
    item.sourceKind === "repeated-dom-group" &&
    item.source.file === "index.html" &&
    item.source.selector === selector &&
    item.itemCount === 4
  );
  if (matches.length !== 1) {
    throw new Error(`Silence of Scribes profile requires exactly one Hero Proof Images group with count 4; found ${matches.length}.`);
  }
  const target = matches[0];
  return {
    ...model,
    collections: model.collections.map((item) => item.id !== target.id ? item : ({
      ...item,
      inferredShape: {
        kind: "array",
        recordCount: 4,
        items: [
          { name: "coverRef", types: ["string"], optional: false, occurrences: 4, referenceTo: "COVERS" },
          { name: "altText", types: ["string"], optional: false, occurrences: 4 }
        ]
      },
      reviewNote: "Silence of Scribes-specific ordered hero proof list. Each item references an existing COVERS record by its stable key and provides accessible alt text. Array order controls display order; images resolve through the referenced cover's media/version data."
    }))
  };
}

/**
 * Builds the explicit first-round approval manifest for the owner's approved
 * Silence of Scribes scope. Every match is exact and count-checked; missing or
 * ambiguous discoveries fail closed. Unselected proposals remain pending.
 */
export function createSilenceOfScribesApprovalManifest(
  model: ProposedContentModel
): ContentModelApprovalManifest {
  model = applySilenceOfScribesContentProfile(model);
  const approvedSpecs = [
    { name: "COVERS", sourceKind: "javascript-object", variable: "COVERS", filePrefix: "covers.html#inline-script", count: 20 },
    { name: "LINKS", sourceKind: "javascript-array", variable: "LINKS", filePrefix: "nav.js", count: 4 },
    { name: "#services > div.container > div.home-deliver-grid > article.home-deliver", sourceKind: "repeated-dom-group", selector: "#services > div.container > div.home-deliver-grid > article.home-deliver", file: "index.html", count: 6 },
    { name: "section.contact-section:nth-of-type(2) > div.container > div.contact-grid > div.contact-info > div.contact-details > a.contact-item.contact-item-link.glass-card", sourceKind: "repeated-dom-group", selector: "section.contact-section:nth-of-type(2) > div.container > div.contact-grid > div.contact-info > div.contact-details > a.contact-item.contact-item-link.glass-card", file: "contact.html", count: 4 },
    { name: "#reviews > div.home-marquee.home-marquee-reviews > div.home-marquee-track > div.home-marquee-set > figure.home-glass", sourceKind: "repeated-dom-group", selector: "#reviews > div.home-marquee.home-marquee-reviews > div.home-marquee-track > div.home-marquee-set > figure.home-glass", file: "index.html", count: 3 },
    { name: "#hero > div.container.home-hero-inner > div.home-hero-text > div.fade-in.home-proof > div.home-proof-covers > img", sourceKind: "repeated-dom-group", selector: "#hero > div.container.home-hero-inner > div.home-hero-text > div.fade-in.home-proof > div.home-proof-covers > img", file: "index.html", count: 4 },
    { name: "#faq > div.container.home-faq-wrap > div.home-faq > details", sourceKind: "repeated-dom-group", selector: "#faq > div.container.home-faq-wrap > div.home-faq > details", file: "index.html", count: 6 },
    { name: "#hero > div.home-platforms > div.home-marquee.home-marquee-platforms > div.home-marquee-track > div.home-marquee-set > span.home-platform", sourceKind: "repeated-dom-group", selector: "#hero > div.home-platforms > div.home-marquee.home-marquee-platforms > div.home-marquee-track > div.home-marquee-set > span.home-platform", file: "index.html", count: 4 },
    { name: "#work > div.home-covers-marquee.home-marquee > div.home-marquee-track > div.home-marquee-set > a.home-cover", sourceKind: "repeated-dom-group", selector: "#work > div.home-covers-marquee.home-marquee > div.home-marquee-track > div.home-marquee-set > a.home-cover", file: "index.html", count: 6 },
    { name: "#included > div.container > div.home-compare > div.home-compare-col.is-ours > ul > li", sourceKind: "repeated-dom-group", selector: "#included > div.container > div.home-compare > div.home-compare-col.is-ours > ul > li", file: "index.html", count: 7 },
    { name: "#included > div.container > div.home-compare > div.home-compare-col.is-others > ul > li", sourceKind: "repeated-dom-group", selector: "#included > div.container > div.home-compare > div.home-compare-col.is-others > ul > li", file: "index.html", count: 7 }
  ] as const;

  const approvedCollections: string[] = [];
  for (const spec of approvedSpecs) {
    const matches = model.collections.filter((item) => {
      if (item.sourceKind !== spec.sourceKind || item.itemCount !== spec.count) return false;
      if (spec.sourceKind === "javascript-object" || spec.sourceKind === "javascript-array") {
        return item.name === spec.name && item.source.variable === spec.variable &&
          item.source.file?.startsWith(spec.filePrefix);
      }
      return item.name === spec.name && item.source.selector === spec.selector &&
        item.source.file === spec.file;
    });
    if (matches.length !== 1) {
      throw new Error(`Approved scope requires exactly one ${spec.name} proposal with count ${spec.count}; found ${matches.length}.`);
    }
    approvedCollections.push(matches[0].id);
  }

  const bookSections = model.pages.filter((page) =>
    page.page === "books.html" && page.selector === "section.books-section:nth-of-type(2)"
  );
  if (bookSections.length !== 1 || bookSections[0].fields.length < 1) {
    throw new Error("Approved Book information section was not found unambiguously.");
  }
  const bookFieldIds = bookSections[0].fields.map((field) => field.id);

  const rejectedCollections = findLegacyProjectsForRejection(model);

  return {
    manifestVersion: "1.0",
    sourceReportHash: model.sourceReportHash,
    fields: bookFieldIds.map((id) => ({ id, decision: "approved" as const })),
    collections: [
      ...approvedCollections.map((id) => ({ id, decision: "approved" as const })),
      ...rejectedCollections.map((item) => ({ id: item.id, decision: "rejected" as const }))
    ]
  };
}

export function applyApprovalDecisions(
  model: ProposedContentModel,
  manifest: ContentModelApprovalManifest
): ProposedContentModel {
  assertUniqueProposalIds(model);
  if (manifest.manifestVersion !== "1.0") {
    throw new Error("Unsupported approval manifest version.");
  }
  if (manifest.sourceReportHash !== model.sourceReportHash) {
    throw new Error("Approval manifest belongs to a different scanner report. Regenerate the manifest and review the new proposal.");
  }
  if (!Array.isArray(manifest.fields) || !Array.isArray(manifest.collections)) {
    throw new Error("Approval manifest must contain fields and collections arrays.");
  }

  const validateDecisions = (decisions: ContentModelApprovalManifest["fields"]): void => {
    for (const decision of decisions) {
      if (!decision || typeof decision.id !== "string" || decision.id.trim() === "") {
        throw new Error("Every approval decision must contain a non-empty ID.");
      }
      if (decision.decision !== "approved" && decision.decision !== "rejected") {
        throw new Error(`Invalid approval decision for ID: ${decision.id}`);
      }
    }
  };
  validateDecisions(manifest.fields);
  validateDecisions(manifest.collections);
  const knownFieldIds = new Set(model.pages.flatMap((page) => page.fields.map((field) => field.id)));
  for (const decision of manifest.fields) {
    if (!knownFieldIds.has(decision.id)) {
      throw new Error(`Approval decision references unknown ID: ${decision.id}`);
    }
  }

  const apply = <T extends { id: string; approvalStatus: "pending" | "approved" | "rejected"; editable: boolean }>(
    items: T[],
    decisions: ContentModelApprovalManifest["fields"]
  ): T[] => {
    const knownIds = new Set(items.map((item) => item.id));
    const seen = new Set<string>();

    for (const decision of decisions) {
      if (seen.has(decision.id)) {
        throw new Error(`Duplicate approval decision for ID: ${decision.id}`);
      }
      if (!knownIds.has(decision.id)) {
        throw new Error(`Approval decision references unknown ID: ${decision.id}`);
      }
      seen.add(decision.id);
    }

    const decisionMap = new Map(decisions.map((decision) => [decision.id, decision.decision]));
    return items.map((item) => {
      const status = decisionMap.get(item.id) ?? "pending";
      return { ...item, approvalStatus: status, editable: status === "approved" };
    });
  };

  return {
    ...model,
    pages: model.pages.map((page) => {
      const pageFieldIds = new Set(page.fields.map((field) => field.id));
      const pageDecisions = manifest.fields.filter((decision) => pageFieldIds.has(decision.id));
      return {
        ...page,
        fields: apply(page.fields, pageDecisions)
      };
    }),
    collections: apply(model.collections, manifest.collections),
    safety: {
      ...model.safety,
      fieldsEditableByDefault: false
    }
  };
}
