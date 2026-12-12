import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import type { ScanReport } from "../../content-schema/src/index.js";
import { buildProposedContentModel } from "./index.js";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const reportIndex = args.indexOf("--report");
  const outputIndex = args.indexOf("--out");
  if (reportIndex < 0 || outputIndex < 0) {
    throw new Error("Usage: npm run model -- --report ./scanner-report.json --out ./content-model.json");
  }

  const reportPath = path.resolve(args[reportIndex + 1] ?? "");
  const outputPath = path.resolve(args[outputIndex + 1] ?? "");
  if (!args[reportIndex + 1] || !args[outputIndex + 1]) {
    throw new Error("Both --report and --out require file paths.");
  }
  if (reportPath === outputPath) {
    throw new Error("The content model output must not overwrite the scanner report.");
  }

  const parsed: unknown = JSON.parse(await readFile(reportPath, "utf8"));
  if (typeof parsed !== "object" || parsed === null ||
      !("schemaVersion" in parsed) || parsed.schemaVersion !== "1.0" ||
      !("pages" in parsed) || !Array.isArray(parsed.pages) ||
      !("javascriptData" in parsed) || !Array.isArray(parsed.javascriptData) ||
      !("repeatedGroups" in parsed) || !Array.isArray(parsed.repeatedGroups)) {
    throw new Error("Input is not a supported Scanner report (schemaVersion 1.0).");
  }

  const model = buildProposedContentModel(parsed as ScanReport);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, JSON.stringify(model, null, 2) + "\n", "utf8");

  console.log(`Proposed ${model.pages.length} page section(s), ${model.collections.length} collection(s).`);
  console.log(`Excluded ${model.excluded.length} likely-configuration structure(s).`);
  console.log(`Review-only model written to: ${outputPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
