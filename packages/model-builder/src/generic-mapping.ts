import type {
  GenericCollectionDefinition,
  GenericFieldDefinition,
  GenericSiteContentModel,
  InferredShapeField,
  ProposedContentModel
} from "../../content-schema/src/index.js";

function mapField(field: InferredShapeField, sourcePath: string[]): GenericFieldDefinition {
  return {
    id: [...sourcePath, field.name].join("."),
    key: field.name,
    type: field.types,
    required: !field.optional,
    occurrences: field.occurrences,
    sourcePath: [...sourcePath, field.name],
    ...(field.referenceTo ? { referenceTo: field.referenceTo } : {}),
    ...(field.properties ? { properties: field.properties.map((child) => mapField(child, [...sourcePath, field.name])) } : {}),
    ...(field.items ? { items: field.items.map((child) => mapField(child, [...sourcePath, field.name, "[]"])) } : {})
  };
}

/**
 * Projects a scanner proposal into the generic CMS contract.
 * Original collection/field names and source locators are preserved verbatim.
 * This function does not infer business semantics or approve editing.
 */
export function buildGenericSiteContentModel(
  proposal: ProposedContentModel,
  siteId: string
): GenericSiteContentModel {
  if (!siteId.trim()) throw new Error("siteId must be a non-empty string.");
  const collections: GenericCollectionDefinition[] = proposal.collections.map((collection) => {
    const source = {
      kind: collection.sourceKind,
      file: collection.source.file,
      ...(collection.source.variable ? { variable: collection.source.variable } : {}),
      ...(collection.source.selector ? { selector: collection.source.selector } : {})
    };
    return {
      id: collection.id,
      key: collection.name,
      label: collection.name,
      source,
      fields: collection.inferredShape?.properties?.map((field) => mapField(field, [])) ??
        collection.inferredShape?.items?.map((field) => mapField(field, [])) ?? [],
      recordCount: collection.itemCount,
      status: collection.approvalStatus,
      editable: false,
      inference: collection.inferredShape ? "inferred" :
        collection.classification === "unknown" ? "unclassified" : "partial"
    };
  });

  const ids = new Set<string>();
  for (const collection of collections) {
    if (ids.has(collection.id)) throw new Error(`Duplicate collection ID in generic model: ${collection.id}`);
    ids.add(collection.id);
    const fieldIds = new Set<string>();
    const validateFields = (fields: GenericFieldDefinition[]): void => {
      for (const field of fields) {
        if (fieldIds.has(field.id)) throw new Error(`Duplicate field path in collection ${collection.key}: ${field.id}`);
        fieldIds.add(field.id);
        validateFields(field.properties ?? []);
        validateFields(field.items ?? []);
      }
    };
    validateFields(collection.fields);
  }

  return {
    contractVersion: "1.0",
    siteId,
    sourceReportHash: proposal.sourceReportHash,
    collections,
    safety: {
      requiresHumanApproval: true,
      editableByDefault: false,
      sourceModified: false
    }
  };
}
