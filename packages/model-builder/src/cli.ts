import { createHash } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import type {
  ContentModelApprovalManifest,
  ScanReport
} from "../../content-schema/src/index.js";
import { applyApprovalDecisions, applySilenceOfScribesContentProfile, buildProposedContentModel, createSilenceOfScribesApprovalManifest } from "./index.js";

function argument(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index < 0 ? undefined : args[index + 1];
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const reportArg = argument(args, "--report");
  const outputArg = argument(args, "--out");
  const decisionsArg = argument(args, "--decisions");
  const manifestOutputArg = argument(args, "--manifest-out");
  const emptyManifestOutputArg = argument(args, "--empty-manifest-out");
  const approvalProfile = argument(args, "--approval-profile");

  if (!reportArg || !outputArg) {
    throw new Error(
      "Usage: npm run model -- --report ./scanner-report.json --out ./content-model.json [--manifest-out ./approvals.json] [--decisions ./approvals.json]"
    );
  }

  const reportPath = path.resolve(reportArg);
  const outputPath = path.resolve(outputArg);
  if (reportPath === outputPath) {
    throw new Error("The content model output must not overwrite the scanner report.");
  }

  const reportText = await readFile(reportPath, "utf8");
  const parsed: unknown = JSON.parse(reportText);
  if (typeof parsed !== "object" || parsed === null ||
      !("schemaVersion" in parsed) || parsed.schemaVersion !== "1.0" ||
      !("pages" in parsed) || !Array.isArray(parsed.pages) ||
      !("javascriptData" in parsed) || !Array.isArray(parsed.javascriptData) ||
      !("repeatedGroups" in parsed) || !Array.isArray(parsed.repeatedGroups)) {
    throw new Error("Input is not a supported Scanner report (schemaVersion 1.0).");
  }

  const sourceReportHash = createHash("sha256").update(reportText).digest("hex");
  let model = buildProposedContentModel(parsed as ScanReport, sourceReportHash);

  if (approvalProfile && approvalProfile !== "silence-of-scribes") {
    throw new Error(`Unsupported approval profile: ${approvalProfile}`);
  }
  if (approvalProfile === "silence-of-scribes") {
    model = applySilenceOfScribesContentProfile(model);
  }

  if (manifestOutputArg) {
    const manifestPath = path.resolve(manifestOutputArg);
    const manifest = approvalProfile
      ? createSilenceOfScribesApprovalManifest(model)
      : { manifestVersion: "1.0" as const, sourceReportHash, fields: [], collections: [] };
    await mkdir(path.dirname(manifestPath), { recursive: true });
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
    console.log(`${approvalProfile ? "Approved scope manifest" : "Pending approval template"} written to: ${manifestPath}`);
  }

  if (emptyManifestOutputArg) {
    const emptyPath = path.resolve(emptyManifestOutputArg);
    const emptyManifest: ContentModelApprovalManifest = {
      manifestVersion: "1.0",
      sourceReportHash,
      fields: [],
      collections: []
    };
    await mkdir(path.dirname(emptyPath), { recursive: true });
    await writeFile(emptyPath, JSON.stringify(emptyManifest, null, 2) + "\n", "utf8");
    console.log(`Empty pending manifest written to: ${emptyPath}`);
  }

  if (decisionsArg) {
    const decisionsPath = path.resolve(decisionsArg);
    const manifest = JSON.parse(await readFile(decisionsPath, "utf8")) as ContentModelApprovalManifest;
    model = applyApprovalDecisions(model, manifest);
  }

  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, JSON.stringify(model, null, 2) + "\n", "utf8");

  const fields = model.pages.flatMap((page) => page.fields);
  const approvedFields = fields.filter((field) => field.editable).length;
  const approvedCollections = model.collections.filter((item) => item.editable).length;
  console.log(`Proposed ${model.pages.length} page section(s), ${model.collections.length} collection(s).`);
  console.log(`Excluded ${model.excluded.length} likely-configuration structure(s).`);
  console.log(`Explicit approvals applied: ${approvedFields} field(s), ${approvedCollections} collection(s).`);
  console.log(`Content model written to: ${outputPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
