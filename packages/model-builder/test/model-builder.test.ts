import assert from "node:assert/strict";
import { applyApprovalDecisions, buildProposedContentModel, createSilenceOfScribesApprovalManifest, applySilenceOfScribesContentProfile, findLegacyProjectsForRejection } from "../src/index.js";
import type { ContentModelApprovalManifest } from "../../content-schema/src/index.js";
import type { ScanReport } from "../../content-schema/src/index.js";

const report: ScanReport = {
  schemaVersion: "1.0",
  scannerVersion: "0.1.0",
  scannedAt: "2026-12-12T00:00:00.000Z",
  sourceRoot: "/fixture",
  pages: [{
    path: "index.html",
    title: "Home",
    sections: [{
      id: "hero",
      heading: "Welcome",
      selector: "#hero",
      candidates: [{
        id: "hero-title",
        kind: "text",
        label: "h1",
        value: "Welcome",
        source: { file: "index.html", selector: "#hero h1" },
        confidence: "high"
      }, {
        id: "hero-title-duplicate",
        kind: "text",
        label: "h1",
        value: "Welcome",
        source: { file: "index.html", selector: "#hero h1:nth-of-type(2)" },
        confidence: "high"
      }]
    }]
  }, {
    path: "contact.html",
    title: "Contact",
    sections: [{
      id: "contact",
      heading: "Contact",
      selector: "#contact",
      candidates: [{
        id: "contact-copy",
        kind: "text",
        label: "p",
        value: "Contact us",
        source: { file: "contact.html", selector: "#contact p" },
        confidence: "high"
      }]
    }]
  }],
  repeatedGroups: [{
    id: "hero-proof-images",
    page: "index.html",
    selector: "#hero > div.container.home-hero-inner > div.home-hero-text > div.fade-in.home-proof > div.home-proof-covers > img",
    itemCount: 4,
    sampleLabels: [],
    confidence: "high"
  }, {
    id: "cover-cards",
    page: "covers.html",
    selector: "#gallery > .cover-card",
    itemCount: 4,
    sampleLabels: ["Cover A", "Cover B", "Cover C"],
    confidence: "low"
  }, {
    id: "cover-cards",
    page: "covers.html",
    selector: "#gallery > .cover-detail",
    itemCount: 4,
    sampleLabels: ["Detail A", "Detail B"],
    confidence: "low"
  }],
  javascriptData: [{
    id: "covers",
    file: "covers.html#inline-script-1",
    name: "COVERS",
    kind: "object",
    itemCount: 20,
    keys: ["first", "second", "third"],
    preview: {
      first: {
        title: "First cover",
        versions: [{ key: "front", label: "Front" }, { key: "spread", label: "Spread" }]
      }
    },
    shape: {
      kind: "object",
      recordCount: 20,
      properties: [
        { name: "title", types: ["string"], optional: false, occurrences: 20 },
        { name: "review", types: ["object"], optional: true, occurrences: 4,
          properties: [
            { name: "author", types: ["string"], optional: false, occurrences: 4 },
            { name: "text", types: ["string"], optional: false, occurrences: 4 }
          ]
        },
        { name: "versions", types: ["array"], optional: false, occurrences: 20,
          items: [
            { name: "key", types: ["string"], optional: false, occurrences: 24 },
            { name: "label", types: ["string"], optional: false, occurrences: 24 },
            { name: "wide", types: ["boolean"], optional: true, occurrences: 3 }
          ]
        }
      ]
    },
    source: { file: "covers.html#inline-script-1", line: 4, column: 0, start: 10, end: 200 },
    confidence: "high",
    classification: "likely-content",
    classificationReason: "Content-like variable name."
  }, {
    id: "images",
    file: "images.js",
    name: "IMAGES",
    kind: "object",
    itemCount: 30,
    keys: ["logo", "authorAvatar", "cover"],
    preview: { logo: "images/logo.png", authorAvatar: "images/author.webp" },
    source: { file: "images.js", line: 1, column: 0, start: 0, end: 40 },
    confidence: "high",
    classification: "likely-content",
    classificationReason: "Asset registry."
  }, {
    id: "config",
    file: "netlify/functions/contact.js",
    name: "config",
    kind: "object",
    itemCount: 2,
    keys: ["token"],
    preview: { token: "must-not-leak" },
    source: { file: "netlify/functions/contact.js", line: 1, column: 0, start: 0, end: 20 },
    confidence: "high",
    classification: "likely-configuration",
    classificationReason: "Backend config."
  }, {
    id: "unknown",
    file: "covers.html",
    name: "cgActive",
    kind: "object",
    itemCount: 1,
    keys: ["active"],
    preview: { active: true },
    source: { file: "covers.html", line: 8, column: 0, start: 20, end: 30 },
    confidence: "high",
    classification: "unknown",
    classificationReason: "Unclear purpose."
  }],
  inventory: { html: ["index.html"], javascript: [], css: [], ignoredCount: 0 },
  warnings: []
};

const model = buildProposedContentModel(report, "test-report-hash");
assert.equal(model.pages.length, 2);
assert.equal(model.pages[0].fields.length, 1, "identical candidates should be deduplicated");
assert.equal(model.pages[0].fields[0].editable, false);
assert.equal(model.pages[0].fields[0].approvalStatus, "pending");
assert.equal(model.collections.length, 5);
assert.notEqual(model.collections[3].id, model.collections[4].id, "different repeated DOM selectors must receive unique IDs");
const heroProofProposal = model.collections[2];
assert.equal(heroProofProposal.itemCount, 4);
assert.equal(heroProofProposal.inferredShape, undefined,
  "generic proposal builder must not attach Silence of Scribes-specific Hero Proof semantics");
const profiledModel = applySilenceOfScribesContentProfile(model);
const profiledHeroProof = profiledModel.collections.find((item) => item.id === heroProofProposal.id);
assert.equal(profiledHeroProof?.inferredShape?.recordCount, 4);
assert.equal(profiledHeroProof?.inferredShape?.items?.find((field) => field.name === "coverRef")?.referenceTo, "COVERS");
assert.ok(profiledHeroProof?.inferredShape?.items?.some((field) => field.name === "altText"));
assert.equal(profiledHeroProof?.approvalStatus, "pending");
assert.equal(profiledHeroProof?.editable, false);
assert.equal(model.assetManifests.length, 1);
assert.equal(model.assetManifests[0].name, "IMAGES");
assert.equal(model.collections.some((item) => item.name === "IMAGES"), false);
assert.equal(model.collections[0].itemCount, 20);
assert.deepEqual(
  (model.collections[0].samplePreview as { first: { versions: unknown[] } }).first.versions,
  [{ key: "front", label: "Front" }, { key: "spread", label: "Spread" }]
);
assert.equal(model.collections[0].previewIsPartial, true);
assert.equal(model.collections[0].inferredShape?.recordCount, 20);
assert.equal(model.collections[0].inferredShape?.properties?.find((field) => field.name === "review")?.optional, true);
assert.ok(model.collections[0].inferredShape?.properties?.find((field) => field.name === "versions")?.items?.some((field) => field.name === "wide" && field.optional));
assert.equal(model.collections[1].classification, "unknown");
assert.equal(model.excluded.length, 1);
assert.equal(model.excluded[0].name, "config");
assert.equal(JSON.stringify(model).includes("must-not-leak"), false);
assert.equal(model.safety.fieldsEditableByDefault, false);
assert.equal(model.safety.websiteSourceModified, false);
assert.throws(() => createSilenceOfScribesApprovalManifest(model), /Approved scope requires exactly one LINKS proposal/);

assert.equal(findLegacyProjectsForRejection(model).length, 0,
  "a site without legacy Projects data must not require a Projects proposal");


const approved = applyApprovalDecisions(model, {
  manifestVersion: "1.0",
  sourceReportHash: "test-report-hash",
  fields: [{ id: model.pages[0].fields[0].id, decision: "approved" }],
  collections: [
    { id: model.collections[0].id, decision: "approved" },
    { id: model.collections[1].id, decision: "rejected" }
  ]
});
assert.equal(approved.pages[0].fields[0].editable, true);
assert.equal(approved.pages[0].fields[0].approvalStatus, "approved");
assert.equal(approved.pages[1].fields[0].approvalStatus, "pending", "decisions for one page must not affect or invalidate another page");
assert.equal(approved.collections[0].editable, true);
assert.equal(approved.collections[1].editable, false);
assert.equal(approved.collections[1].approvalStatus, "rejected");
assert.equal(approved.collections[2].approvalStatus, "pending");
assert.equal(approved.collections[3].approvalStatus, "pending");
assert.equal(approved.collections[4].approvalStatus, "pending");

const duplicateCollectionModel = {
  ...model,
  collections: [...model.collections, { ...model.collections[0], id: model.collections[1].id }]
};
assert.throws(() => applyApprovalDecisions(duplicateCollectionModel, {
  manifestVersion: "1.0",
  sourceReportHash: "test-report-hash",
  fields: [],
  collections: []
}), /Duplicate collection proposal ID/);

const staleManifest: ContentModelApprovalManifest = {
  manifestVersion: "1.0",
  sourceReportHash: "different-report",
  fields: [],
  collections: []
};
assert.throws(() => applyApprovalDecisions(model, staleManifest), /different scanner report/);
assert.throws(() => applyApprovalDecisions(model, {
  manifestVersion: "1.0",
  sourceReportHash: "test-report-hash",
  fields: [],
  collections: [{ id: "not-a-real-id", decision: "approved" }]
}), /unknown ID/);
assert.throws(() => applyApprovalDecisions(model, {
  manifestVersion: "1.0",
  sourceReportHash: "test-report-hash",
  fields: [{ id: "not-a-real-field-id", decision: "approved" }],
  collections: []
}), /unknown ID/);
assert.throws(() => applyApprovalDecisions(model, {
  manifestVersion: "1.0",
  sourceReportHash: "test-report-hash",
  fields: [],
  collections: [
    { id: model.collections[0].id, decision: "approved" },
    { id: model.collections[0].id, decision: "rejected" }
  ]
}), /Duplicate approval decision/);

const invalidManifest = {
  manifestVersion: "1.0",
  sourceReportHash: "test-report-hash",
  fields: [],
  collections: [{ id: model.collections[0].id, decision: "maybe" }]
} as unknown as ContentModelApprovalManifest;
assert.throws(() => applyApprovalDecisions(model, invalidManifest), /Invalid approval decision/);
console.log("Content Model Builder and approval tests passed.");

const missingHero = { ...model, collections: model.collections.filter((item) => item.id !== heroProofProposal.id) };
assert.throws(() => applySilenceOfScribesContentProfile(missingHero), /requires exactly one Hero Proof Images group/, "site profile must fail closed when its reviewed hero group is missing");
