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
