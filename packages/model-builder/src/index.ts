import type {
  ProposedCollection,
  ProposedContentModel,
  ProposedField,
  ScanReport
} from "../../content-schema/src/index.js";

function fieldId(page: string, sectionId: string, candidateId: string): string {
  return [page, sectionId, candidateId].join(":").replace(/[^a-z0-9:_-]/gi, "-");
}

/**
 * Converts scanner discoveries into a review-only model proposal.
 * It never enables editing and never copies likely configuration into the model.
 */
export function buildProposedContentModel(report: ScanReport): ProposedContentModel {
  const pages = report.pages.flatMap((page) =>
    page.sections.map((section) => ({
      id: section.id,
      page: page.path,
      heading: section.heading,
      selector: section.selector,
      fields: section.candidates.map((candidate): ProposedField => ({
        id: fieldId(page.path, section.id, candidate.id),
        label: candidate.label,
        type: candidate.kind,
        currentValue: candidate.value,
        source: candidate.source,
        confidence: candidate.confidence,
        approvalStatus: "pending",
        editable: false,
        reviewNote: "Candidate extracted from HTML. Confirm that this is owner-managed content and that the selector is stable."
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

  const javascriptCollections: ProposedCollection[] = report.javascriptData
    .filter((item) => item.classification !== "likely-configuration")
    .map((item) => ({
      id: item.id,
      name: item.name,
      sourceKind: item.kind === "array" ? "javascript-array" : "javascript-object",
      itemCount: item.itemCount,
      samplePreview: item.preview,
      previewIsPartial: true,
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
    id: group.id,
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

  return {
    modelVersion: "1.0",
    sourceReportVersion: report.schemaVersion,
    pages,
    collections: [...javascriptCollections, ...repeatedCollections],
    excluded,
    safety: {
      requiresHumanApproval: true,
      fieldsEditableByDefault: false,
      configurationExcluded: true,
      websiteSourceModified: false
    }
  };
}
