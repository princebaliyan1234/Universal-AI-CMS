import { promises as fs } from "node:fs";
import path from "node:path";
import process from "node:process";
import { parse } from "parse5";
import { analyzeJavaScript } from "./js-analysis.js";
import type {
  ContentCandidate,
  DiscoveredPage,
  DiscoveredSection,
  RepeatedGroup,
  ScanReport,
  SourceFileInventory
} from "../../content-schema/src/index.js";

type NodeLike = {
  nodeName?: string;
  tagName?: string;
  value?: string;
  attrs?: Array<{ name: string; value: string }>;
  childNodes?: NodeLike[];
};

const IGNORED_DIRS = new Set([
  ".git", "node_modules", "dist", "build", ".next", ".netlify",
  "coverage", ".vercel", ".turbo"
]);
const SECRET_FILE = /(^|\.)env($|\.)|(^|\.)secret|credentials|id_rsa|\.pem$/i;

function getAttr(node: NodeLike, name: string): string {
  return node.attrs?.find((item) => item.name === name)?.value ?? "";
}

function isElement(node: NodeLike): boolean {
  return typeof node.tagName === "string";
}

function getText(node: NodeLike): string {
  if (!node.childNodes?.length) return node.value ?? "";
  return node.childNodes.map(getText).filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

// Script source must remain byte-for-byte text-equivalent: collapsing newlines
// would let a // comment consume the rest of an inline script.
function getRawText(node: NodeLike): string {
  if (!node.childNodes?.length) return node.value ?? "";
  return node.childNodes.map(getRawText).join("");
}

function walk(node: NodeLike, visit: (element: NodeLike) => void): void {
  if (isElement(node)) visit(node);
  for (const child of node.childNodes ?? []) walk(child, visit);
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "item";
}

function selectorFor(node: NodeLike, index: number): string {
  const id = getAttr(node, "id");
  if (id) return `#${id}`;
  const classes = getAttr(node, "class").split(/\s+/).filter(Boolean).slice(0, 2);
  return (node.tagName ?? "element") +
    (classes.length ? "." + classes.join(".") : "") +
    `:nth-of-type(${index + 1})`;
}

function selectorWithin(section: NodeLike, target: NodeLike, sectionSelector: string): string {
  function find(parent: NodeLike, parentPath: string): string | null {
    const children = (parent.childNodes ?? []).filter(isElement);
    const tagCounts = new Map<string, number>();

    for (const child of children) {
      const tag = child.tagName ?? "element";
      const position = (tagCounts.get(tag) ?? 0) + 1;
      tagCounts.set(tag, position);
      const segment = `${tag}:nth-of-type(${position})`;
      const currentPath = parentPath ? parentPath + " > " + segment : segment;

      if (child === target) return currentPath;
      const nested = find(child, currentPath);
      if (nested) return nested;
    }
    return null;
  }

  const path = find(section, "");
  return path ? sectionSelector + " > " + path : sectionSelector + " " + (target.tagName ?? "element");
}

function elementSelector(node: NodeLike): string {
  const id = getAttr(node, "id");
  if (id) return `#${id}`;
  const classes = getAttr(node, "class")
    .split(/\s+/)
    .filter(Boolean)
    // Ignore known animation and layout modifiers so semantic sibling cards
    // remain discoverable when each card has a different stagger/size class.
    .filter((name) => !/^(d\d+|scroll-reveal|is-wide|is-soon)$/i.test(name))
    .sort()
    .slice(0, 3);
  return (node.tagName ?? "element") + (classes.length ? "." + classes.join(".") : "");
}

function discoverNestedRepeatedGroups(
  section: NodeLike,
  file: string,
  sectionSelector: string
): RepeatedGroup[] {
  const found: RepeatedGroup[] = [];
  const seen = new Set<string>();

  function visit(parent: NodeLike, parentSelector: string): void {
    const children = (parent.childNodes ?? []).filter(
      (child) => isElement(child) && !["script", "style", "svg", "noscript"].includes(child.tagName ?? "")
    );
    const buckets = new Map<string, NodeLike[]>();

    for (const child of children) {
      const signature = elementSelector(child);
      buckets.set(signature, [...(buckets.get(signature) ?? []), child]);
    }

    for (const [signature, items] of buckets) {
      if (items.length < 3) continue;
      const selector = parentSelector + " > " + signature;
      if (seen.has(selector)) continue;
      seen.add(selector);
      found.push({
        id: `${slug(file)}-${slug(sectionSelector)}-repeat-${slug(selector)}`,
        page: file,
        selector,
        itemCount: items.length,
        sampleLabels: items.slice(0, 3).map((item) => getText(item).slice(0, 100)),
        confidence: "low"
      });
    }

    for (const child of children) {
      visit(child, parentSelector + " > " + elementSelector(child));
    }
  }

  visit(section, sectionSelector);
  return found;
}

async function inventoryFiles(root: string): Promise<SourceFileInventory> {
  const inventory: SourceFileInventory = {
    html: [], javascript: [], css: [], ignoredCount: 0
  };

  async function visit(directory: string): Promise<void> {
    let entries;
    try {
      entries = await fs.readdir(directory, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const absolute = path.join(directory, entry.name);
      const relative = path.relative(root, absolute).split(path.sep).join("/");

      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name) || entry.name.startsWith(".")) {
          inventory.ignoredCount++;
        } else {
          await visit(absolute);
        }
        continue;
      }

      if (!entry.isFile() || SECRET_FILE.test(entry.name)) {
        inventory.ignoredCount++;
        continue;
      }

      const extension = path.extname(entry.name).toLowerCase();
      if (extension === ".html" || extension === ".htm") inventory.html.push(relative);
      else if ([".js", ".mjs", ".cjs"].includes(extension)) inventory.javascript.push(relative);
      else if (extension === ".css") inventory.css.push(relative);
    }
  }

  await visit(root);
  for (const list of [inventory.html, inventory.javascript, inventory.css]) list.sort();
  return inventory;
}

async function scanPage(root: string, file: string): Promise<{ page: DiscoveredPage; groups: RepeatedGroup[]; inlineScripts: string[] }> {
  const html = await fs.readFile(path.join(root, file), "utf8");
  const document = parse(html) as unknown as NodeLike;
  const elements: NodeLike[] = [];
  walk(document, (element) => elements.push(element));

  const titleElement = elements.find((element) => element.tagName === "title");
  const pageTitle = titleElement ? getText(titleElement) || null : null;

  // Prefer explicit sections. Falling back by semantic level avoids scanning
  // both a parent <main> and all of its nested <section> elements as duplicates.
  const sectionsOnly = elements.filter((element) => element.tagName === "section");
  const articlesOnly = elements.filter((element) => element.tagName === "article");
  const mainElement = elements.find((element) => element.tagName === "main");
  const body = elements.find((element) => element.tagName === "body");
  const selected = sectionsOnly.length
    ? sectionsOnly
    : articlesOnly.length
      ? articlesOnly
      : mainElement
        ? [mainElement]
        : body
          ? [body]
          : [];
  const sections: DiscoveredSection[] = [];
  const repeatedGroups: RepeatedGroup[] = [];
  const inlineScripts: string[] = [];
  for (const element of elements) {
    if (element.tagName !== "script" || getAttr(element, "src")) continue;
    const type = getAttr(element, "type").toLowerCase().trim();
    if (type && !["module", "text/javascript", "application/javascript"].includes(type)) continue;
    const scriptSource = getRawText(element);
    if (scriptSource.trim()) inlineScripts.push(scriptSource);
  }

  for (let sectionIndex = 0; sectionIndex < selected.length; sectionIndex++) {
    const section = selected[sectionIndex];
    const sectionSelector = selectorFor(section, sectionIndex);
    const candidates: ContentCandidate[] = [];
    let candidateIndex = 0;
    let heading: string | null = null;

    walk(section, (element) => {
      const tag = element.tagName ?? "";
      if (["script", "style", "noscript", "svg"].includes(tag)) return;

      if (["h1", "h2", "h3"].includes(tag) && !heading) {
        heading = getText(element) || null;
      }

      const label =
        getAttr(element, "aria-label") ||
        getAttr(element, "alt") ||
        getAttr(element, "title") ||
        tag;

      if (["h1", "h2", "h3", "h4", "p", "li", "button"].includes(tag)) {
        const value = getText(element);
        if (value && value.length <= 2000) {
          candidates.push({
            id: `${slug(file)}-${slug(sectionSelector)}-text-${candidateIndex++}`,
            kind: "text",
            label,
            value,
            source: { file, selector: selectorWithin(section, element, sectionSelector) },
            confidence: ["h1", "h2", "h3"].includes(tag) ? "high" : "medium"
          });
        }
      }

      if (tag === "a") {
        const href = getAttr(element, "href");
        if (href) {
          candidates.push({
            id: `${slug(file)}-${slug(sectionSelector)}-link-${candidateIndex++}`,
            kind: "link",
            label: getText(element) || label,
            value: href,
            source: { file, selector: selectorWithin(section, element, sectionSelector) + "[href]" },
            confidence: "medium"
          });
        }
      }

      if (tag === "img") {
        const src = getAttr(element, "src") || getAttr(element, "data-src");
        if (src) {
          candidates.push({
            id: `${slug(file)}-${slug(sectionSelector)}-image-${candidateIndex++}`,
            kind: "image",
            label,
            value: src,
            source: { file, selector: selectorWithin(section, element, sectionSelector) },
            confidence: getAttr(element, "alt") ? "high" : "low"
          });
        }
      }
    });

    sections.push({
      id: `${slug(file)}-${slug(sectionSelector)}`,
      heading,
      selector: sectionSelector,
      candidates
    });

    repeatedGroups.push(...discoverNestedRepeatedGroups(section, file, sectionSelector));
  }

  return {
    page: { path: file, title: pageTitle, sections },
    groups: repeatedGroups,
    inlineScripts
  };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const sourceIndex = args.indexOf("--source");
  const outputIndex = args.indexOf("--out");
  const sourceRoot = path.resolve(sourceIndex >= 0 ? args[sourceIndex + 1] ?? "." : ".");
  const outputPath = path.resolve(outputIndex >= 0 ? args[outputIndex + 1] ?? "./scanner-report.json" : "./scanner-report.json");

  if (!await fs.stat(sourceRoot).then((stat) => stat.isDirectory()).catch(() => false)) {
    throw new Error(`Source directory does not exist: ${sourceRoot}`);
  }

  if (outputPath === sourceRoot || outputPath.startsWith(sourceRoot + path.sep)) {
    throw new Error("Choose an output path outside the scanned source directory.");
  }

  const inventory = await inventoryFiles(sourceRoot);
  const pages: DiscoveredPage[] = [];
  const repeatedGroups: RepeatedGroup[] = [];
  const javascriptData = [];
  const warnings: string[] = [];

  for (const file of inventory.html) {
    try {
      const result = await scanPage(sourceRoot, file);
      pages.push(result.page);
      repeatedGroups.push(...result.groups);
      result.inlineScripts.forEach((source, index) => {
        const inlineResult = analyzeJavaScript(source, `${file}#inline-script-${index + 1}`);
        javascriptData.push(...inlineResult.discoveries);
        if (inlineResult.warning) warnings.push(inlineResult.warning);
      });
    } catch (error) {
      warnings.push(`Could not scan ${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  for (const file of inventory.javascript) {
    try {
      const source = await fs.readFile(path.join(sourceRoot, file), "utf8");
      const result = analyzeJavaScript(source, file);
      javascriptData.push(...result.discoveries);
      if (result.warning) warnings.push(result.warning);
    } catch (error) {
      warnings.push(`Could not analyze JavaScript file ${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const report: ScanReport = {
    schemaVersion: "1.0",
    scannerVersion: "0.1.0",
    scannedAt: new Date().toISOString(),
    sourceRoot,
    pages,
    repeatedGroups,
    javascriptData,
    inventory,
    warnings
  };

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, JSON.stringify(report, null, 2), "utf8");

  console.log(`Scanned ${pages.length} HTML page(s).`);
  console.log(`Found ${pages.reduce((total, page) => total + page.sections.length, 0)} section(s).`);
  console.log(`Detected ${repeatedGroups.length} possible repeated group(s); these require review.`);
  console.log(`Discovered ${javascriptData.length} static JavaScript data structure(s).`);
  console.log(`Report written to: ${outputPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
