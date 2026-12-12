import assert from "node:assert/strict";
import { buildGenericSiteContentModel } from "../src/generic-mapping.js";
import type { ProposedContentModel } from "../../content-schema/src/index.js";

const proposal: ProposedContentModel = {
  modelVersion: "1.0",
  sourceReportVersion: "1.0",
  sourceReportHash: "fixture-hash",
  pages: [],
  collections: [{
    id: "collection-client-stories",
    name: "CLIENT_STORIES",
    sourceKind: "javascript-array",
    itemCount: 2,
    samplePreview: null,
    previewIsPartial: true,
    inferredShape: {
      kind: "array",
      recordCount: 2,
      items: [
        { name: "clientName", types: ["string"], optional: false, occurrences: 2 },
        { name: "feedback", types: ["string"], optional: false, occurrences: 2 },
        { name: "profile", types: ["object"], optional: true, occurrences: 1,
          properties: [{ name: "imageUrl", types: ["string"], optional: false, occurrences: 1 }] }
      ]
    },
    source: { file: "data.js", variable: "CLIENT_STORIES", line: 1, column: 0 },
    classification: "likely-content",
    confidence: "high",
    approvalStatus: "pending",
    editable: false,
    reviewNote: "Fixture"
  }, {
    id: "collection-photo-sessions",
    name: "PHOTO_SESSIONS",
    sourceKind: "javascript-object",
    itemCount: 8,
    samplePreview: null,
    previewIsPartial: true,
    inferredShape: {
      kind: "object",
      recordCount: 8,
      properties: [{ name: "packageTitle", types: ["string"], optional: false, occurrences: 8 }]
    },
    source: { file: "sessions.js", variable: "PHOTO_SESSIONS", line: 1, column: 0 },
    classification: "likely-content",
    confidence: "high",
    approvalStatus: "pending",
    editable: false,
    reviewNote: "Fixture"
  }],
  assetManifests: [],
  excluded: [],
  safety: {
    requiresHumanApproval: true,
    fieldsEditableByDefault: false,
    configurationExcluded: true,
    websiteSourceModified: false
  }
};

const mapped = buildGenericSiteContentModel(proposal, "site-photography-demo");
assert.equal(mapped.contractVersion, "1.0");
assert.equal(mapped.siteId, "site-photography-demo");
assert.equal(mapped.collections.length, 2);
assert.equal(mapped.collections[0].key, "CLIENT_STORIES", "source collection name must be preserved");
assert.equal(mapped.collections[0].source.variable, "CLIENT_STORIES");
assert.equal(mapped.collections[0].fields[0].key, "clientName");
assert.equal(mapped.collections[0].fields[2].properties?.[0].key, "imageUrl");
assert.equal(mapped.collections[0].fields[2].required, false);
assert.equal(mapped.collections[1].key, "PHOTO_SESSIONS");
assert.equal(mapped.collections[1].fields[0].key, "packageTitle");
assert.equal(mapped.collections.every((collection) => collection.status === "pending"), true);
assert.equal(mapped.collections.every((collection) => collection.editable === false), true);
assert.equal(mapped.safety.sourceModified, false);
assert.throws(() => buildGenericSiteContentModel(proposal, "  "), /siteId/);

const duplicate = {
  ...proposal,
  collections: [proposal.collections[0], { ...proposal.collections[1], id: proposal.collections[0].id }]
};
assert.throws(() => buildGenericSiteContentModel(duplicate, "site-1"), /Duplicate collection ID/);
console.log("Generic content mapping tests passed.");
