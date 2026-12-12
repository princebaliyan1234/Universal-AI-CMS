
export type InferredValueType = "string" | "number" | "boolean" | "null" | "object" | "array" | "unknown";

export interface InferredShapeField {
  name: string;
  types: InferredValueType[];
  optional: boolean;
  occurrences: number;
  referenceTo?: string;
  properties?: InferredShapeField[];
  items?: InferredShapeField[];
}

export interface InferredDataShape {
  kind: "object" | "array" | "scalar" | "unknown";
  recordCount: number;
  properties?: InferredShapeField[];
  items?: InferredShapeField[];
}

export type CandidateKind = "text" | "link" | "image";

export type Confidence = "high" | "medium" | "low";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface SourceLocation {
  file: string;
  selector: string;
}

export interface ContentCandidate {
  id: string;
  kind: CandidateKind;
  label: string;
  value: string;
  source: SourceLocation;
  confidence: Confidence;
}

export interface DiscoveredSection {
  id: string;
  heading: string | null;
  selector: string;
  candidates: ContentCandidate[];
}

export interface DiscoveredPage {
  path: string;
  title: string | null;
  sections: DiscoveredSection[];
}

export interface RepeatedGroup {
  id: string;
  page: string;
  selector: string;
  itemCount: number;
  sampleLabels: string[];
  confidence: Confidence;
}

export interface DiscoveredJsData {
  id: string;
  file: string;
  name: string;
  kind: "object" | "array";
  itemCount: number;
  keys: string[];
  preview: JsonValue;
  shape?: InferredDataShape;
  source: {
    file: string;
    line: number;
    column: number;
    start: number;
    end: number;
  };
  confidence: Confidence;
  classification: "likely-content" | "likely-configuration" | "unknown";
  classificationReason: string;
}

export interface SourceFileInventory {
  html: string[];
  javascript: string[];
  css: string[];
  ignoredCount: number;
}

export interface ScanReport {
  schemaVersion: "1.0";
  scannerVersion: "0.1.0";
  scannedAt: string;
  sourceRoot: string;
  pages: DiscoveredPage[];
  repeatedGroups: RepeatedGroup[];
  javascriptData: DiscoveredJsData[];
  inventory: SourceFileInventory;
  warnings: string[];
}


export type ProposedFieldType = "text" | "link" | "image";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface ApprovalDecision {
  id: string;
  decision: "approved" | "rejected";
}

export interface ContentModelApprovalManifest {
  manifestVersion: "1.0";
  sourceReportHash: string;
  fields: ApprovalDecision[];
  collections: ApprovalDecision[];
}

export interface ProposedField {
  id: string;
  label: string;
  type: ProposedFieldType;
  currentValue: string;
  source: SourceLocation;
  confidence: Confidence;
  approvalStatus: ApprovalStatus;
  editable: boolean;
  reviewNote: string;
}

export interface ProposedSectionModel {
  id: string;
  page: string;
  heading: string | null;
  selector: string;
  fields: ProposedField[];
}

export interface ProposedCollection {
  id: string;
  name: string;
  sourceKind: "javascript-object" | "javascript-array" | "repeated-dom-group";
  itemCount: number;
  samplePreview: JsonValue | null;
  previewIsPartial: boolean;
  inferredShape?: InferredDataShape;
  source: {
    file: string;
    selector?: string;
    variable?: string;
    line?: number;
    column?: number;
  };
  classification: "likely-content" | "unknown";
  confidence: Confidence;
  approvalStatus: ApprovalStatus;
  editable: boolean;
  reviewNote: string;
}

export interface ProposedAssetManifest {
  id: string;
  name: string;
  itemCount: number;
  samplePreview: JsonValue;
  previewIsPartial: boolean;
  sourceFile: string;
  reviewNote: string;
}

export interface ExcludedDiscovery {
  id: string;
  name: string;
  sourceFile: string;
  reason: string;
}

export interface ProposedContentModel {
  modelVersion: "1.0";
  sourceReportVersion: string;
  sourceReportHash: string;
  pages: ProposedSectionModel[];
  collections: ProposedCollection[];
  assetManifests: ProposedAssetManifest[];
  excluded: ExcludedDiscovery[];
  safety: {
    requiresHumanApproval: true;
    fieldsEditableByDefault: false;
    configurationExcluded: true;
    websiteSourceModified: false;
  };
}


// Generic, site-independent content contract. Website-specific names and source
// locations are preserved as keys/bindings; no collection vocabulary is assumed.
export type GenericFieldType =
  | "string" | "number" | "boolean" | "null" | "object" | "array" | "unknown";

export interface GenericFieldDefinition {
  id: string;
  key: string;
  type: GenericFieldType[];
  required: boolean;
  occurrences: number;
  sourcePath: string[];
  properties?: GenericFieldDefinition[];
  items?: GenericFieldDefinition[];
  referenceTo?: string;
}

export interface GenericSourceBinding {
  kind: "javascript-object" | "javascript-array" | "repeated-dom-group";
  file: string;
  variable?: string;
  selector?: string;
}

export interface GenericCollectionDefinition {
  id: string;
  key: string;
  label: string;
  source: GenericSourceBinding;
  fields: GenericFieldDefinition[];
  recordCount: number;
  status: ApprovalStatus;
  editable: boolean;
  inference: "inferred" | "partial" | "unclassified";
}

export interface GenericSiteContentModel {
  contractVersion: "1.0";
  siteId: string;
  sourceReportHash: string;
  collections: GenericCollectionDefinition[];
  safety: {
    requiresHumanApproval: true;
    editableByDefault: false;
    sourceModified: false;
  };
}
