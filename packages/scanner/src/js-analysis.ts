import { parse } from "acorn";
import type { DiscoveredJsData, InferredDataShape, InferredShapeField, InferredValueType, JsonValue } from "../../content-schema/src/index.js";

type AstNode = {
  type: string;
  start: number;
  end: number;
  loc?: { start: { line: number; column: number } };
  [key: string]: unknown;
};

type StaticResult = JsonValue | undefined;

const MAX_PREVIEW_DEPTH = 6;
const MAX_OBJECT_PROPERTIES = 30;
const MAX_ARRAY_ITEMS = 20;
const MAX_TOP_LEVEL_PREVIEW_ITEMS = 3;

function isNode(value: unknown): value is AstNode {
  return typeof value === "object" && value !== null &&
    typeof (value as { type?: unknown }).type === "string";
}

function walkAst(node: AstNode, visit: (node: AstNode) => void): void {
  visit(node);

  for (const value of Object.values(node)) {
    if (Array.isArray(value)) {
      for (const child of value) {
        if (isNode(child)) walkAst(child, visit);
      }
    } else if (isNode(value)) {
      walkAst(value, visit);
    }
  }
}

function propertyName(property: AstNode): string | null {
  const key = property.key;
  if (!isNode(key)) return null;

  if (key.type === "Identifier" && typeof key.name === "string") return key.name;
  if (key.type === "Literal" && (typeof key.value === "string" || typeof key.value === "number")) {
    return String(key.value);
  }
  return null;
}

/**
 * Converts only syntax that is statically knowable.
 * Calls, identifiers, functions, getters, and other dynamic expressions are omitted.
 * Website code is parsed, never evaluated.
 */
function readStaticValue(node: AstNode, depth = 0): StaticResult {
  if (depth > MAX_PREVIEW_DEPTH) return undefined;

  if (node.type === "Literal") {
    const value = node.value;
    if (value === null || typeof value === "string" ||
        typeof value === "number" || typeof value === "boolean") return value;
    return undefined;
  }

  if (node.type === "TemplateLiteral") {
    const expressions = node.expressions;
    const quasis = node.quasis;
    if (!Array.isArray(expressions) || expressions.length !== 0 || !Array.isArray(quasis)) {
      return undefined;
    }
    const first = quasis[0] as { value?: { cooked?: unknown } } | undefined;
    return typeof first?.value?.cooked === "string" ? first.value.cooked : undefined;
  }

  if (node.type === "UnaryExpression" && (node.operator === "-" || node.operator === "+")) {
    const argument = node.argument;
    if (!isNode(argument)) return undefined;
    const value = readStaticValue(argument, depth + 1);
    if (typeof value !== "number") return undefined;
    return node.operator === "-" ? -value : value;
  }

  if (node.type === "ArrayExpression" && Array.isArray(node.elements)) {
    const result: JsonValue[] = [];
    for (const element of node.elements.slice(0, MAX_ARRAY_ITEMS)) {
      if (!isNode(element)) continue;
      const value = readStaticValue(element, depth + 1);
      if (value !== undefined) result.push(value);
    }
    return result;
  }

  if (node.type === "ObjectExpression" && Array.isArray(node.properties)) {
    const result: { [key: string]: JsonValue } = {};
    for (const item of node.properties.slice(0, MAX_OBJECT_PROPERTIES)) {
      if (!isNode(item) || item.type !== "Property" || item.kind !== "init" || item.computed === true) continue;
      const name = propertyName(item);
      const valueNode = item.value;
      if (!name || !isNode(valueNode)) continue;
      const value = readStaticValue(valueNode, depth + 1);
      if (value !== undefined) result[name] = value;
    }
    return result;
  }

  return undefined;
}

function declarationName(node: AstNode): string | null {
  const id = node.id;
  return isNode(id) && id.type === "Identifier" && typeof id.name === "string"
    ? id.name
    : null;
}

function assignmentName(node: AstNode): string | null {
  const left = node.left;
  if (!isNode(left)) return null;
  if (left.type === "Identifier" && typeof left.name === "string") return left.name;
  if (left.type !== "MemberExpression") return null;

  const property = left.property;
  if (!isNode(property)) return null;
  if (!left.computed && property.type === "Identifier" && typeof property.name === "string") {
    return property.name;
  }
  if (property.type === "Literal" && typeof property.value === "string") return property.value;
  return null;
}

function classifyData(
  file: string,
  name: string,
  keys: string[],
  kind: "object" | "array"
): { classification: DiscoveredJsData["classification"]; classificationReason: string } {
  const normalizedName = name.toLowerCase();
  if (/^(config|configuration|formdata|credentials|secrets|environment|env|runtimeconfig)$/.test(normalizedName) ||
      /(^|\/)(api|functions|server|backend)(\/|$)/i.test(file)) {
    return {
      classification: "likely-configuration",
      classificationReason: "The variable name or source path suggests runtime or backend configuration."
    };
  }

  if (/^(covers|projects|images|links|books|services|testimonials|reviews|faqs|faq|gallery|posts|articles|team|products|navigation)$/i.test(name)) {
    return {
      classification: "likely-content",
      classificationReason: "The variable name commonly represents website content or presentation assets."
    };
  }

  const semanticKeys = new Set(["title", "heading", "description", "desc", "body", "text", "image", "img", "src", "href", "link", "label", "versions", "items"]);
  const matches = keys.filter((key) => semanticKeys.has(key.toLowerCase())).length;
  if (matches >= 2 || (kind === "array" && matches >= 1)) {
    return {
      classification: "likely-content",
      classificationReason: "The discovered structure contains multiple common content fields."
    };
  }

  return {
    classification: "unknown",
    classificationReason: "The scanner could not confidently distinguish editable content from application data."
  };
}


function valueType(node: AstNode): InferredValueType {
  if (node.type === "Literal") {
    if (node.value === null) return "null";
    if (typeof node.value === "string") return "string";
    if (typeof node.value === "number") return "number";
    if (typeof node.value === "boolean") return "boolean";
  }
  if (node.type === "TemplateLiteral") return "string";
  if (node.type === "ArrayExpression") return "array";
  if (node.type === "ObjectExpression") return "object";
  if (node.type === "UnaryExpression") return "number";
  return "unknown";
}

function objectPropertyNodes(node: AstNode): Array<{ name: string; value: AstNode }> {
  if (node.type !== "ObjectExpression" || !Array.isArray(node.properties)) return [];
  const result: Array<{ name: string; value: AstNode }> = [];
  for (const raw of node.properties) {
    if (!isNode(raw) || raw.type !== "Property" || raw.kind !== "init" || raw.computed === true) continue;
    const name = propertyName(raw);
    const value = raw.value;
    if (name && isNode(value)) result.push({ name, value });
  }
  return result;
}

function inferFieldsFromObjects(objects: AstNode[], depth: number): InferredShapeField[] {
  const names = new Set<string>();
  const rows = objects.map(objectPropertyNodes);
  for (const row of rows) for (const field of row) names.add(field.name);

  return [...names].sort().map((name) => {
    const values = rows.flatMap((row) => row.filter((field) => field.name === name).map((field) => field.value));
    const types = [...new Set(values.map(valueType))].sort() as InferredValueType[];
    const field: InferredShapeField = {
      name,
      types,
      optional: values.length < objects.length,
      occurrences: values.length
    };
    if (depth < 8 && values.length > 0 && values.every((value) => value.type === "ObjectExpression")) {
      field.properties = inferFieldsFromObjects(values, depth + 1);
    }
    if (depth < 8 && values.length > 0 && values.every((value) => value.type === "ArrayExpression")) {
      const elements = values.flatMap((value) =>
        Array.isArray(value.elements) ? value.elements.filter(isNode) : []
      );
      if (elements.length > 0 && elements.every((element) => element.type === "ObjectExpression")) {
        field.items = inferFieldsFromObjects(elements, depth + 1);
      } else if (elements.length > 0) {
        field.items = [{
          name: "value",
          types: [...new Set(elements.map(valueType))].sort() as InferredValueType[],
          optional: false,
          occurrences: elements.length
        }];
      }
    }
    return field;
  });
}

/**
 * Infers structure only: names, types, optionality and nesting.
 * It deliberately does not copy literal values into the inferred schema.
 */
function inferDataShape(node: AstNode): InferredDataShape {
  if (node.type === "ArrayExpression" && Array.isArray(node.elements)) {
    const elements = node.elements.filter(isNode);
    if (elements.length > 0 && elements.every((item) => item.type === "ObjectExpression")) {
      return { kind: "array", recordCount: elements.length, items: inferFieldsFromObjects(elements, 0) };
    }
    return {
      kind: "array",
      recordCount: elements.length,
      items: [{
        name: "value",
        types: [...new Set(elements.map(valueType))].sort() as InferredValueType[],
        optional: false,
        occurrences: elements.length
      }]
    };
  }

  if (node.type === "ObjectExpression") {
    const entries = objectPropertyNodes(node);
    const values = entries.map((entry) => entry.value);
    // A keyed object whose values are records is modelled as a collection of records.
    if (values.length > 0 && values.every((value) => value.type === "ObjectExpression")) {
      return { kind: "object", recordCount: values.length, properties: inferFieldsFromObjects(values, 0) };
    }
    return { kind: "object", recordCount: 1, properties: inferFieldsFromObjects([node], 0) };
  }

  return { kind: "unknown", recordCount: 0 };
}

function makeDiscovery(
  file: string,
  name: string,
  valueNode: AstNode,
  kind: "object" | "array"
): DiscoveredJsData | null {
  const value = readStaticValue(valueNode);
  if (value === undefined) return null;

  const keys = kind === "object" && valueNode.type === "ObjectExpression" &&
    Array.isArray(valueNode.properties)
    ? valueNode.properties
        .filter((item): item is AstNode => isNode(item) && item.type === "Property")
        .map(propertyName)
        .filter((item): item is string => item !== null)
        .slice(0, 100)
    : [];

  let itemCount = 0;
  let preview: JsonValue = value;

  if (kind === "array" && valueNode.type === "ArrayExpression" && Array.isArray(valueNode.elements)) {
    itemCount = valueNode.elements.length;
    preview = Array.isArray(value) ? value.slice(0, MAX_TOP_LEVEL_PREVIEW_ITEMS) : [];
  } else if (kind === "object" && valueNode.type === "ObjectExpression" && Array.isArray(valueNode.properties)) {
    itemCount = valueNode.properties.length;
    const limited: { [key: string]: JsonValue } = {};
    for (const key of keys.slice(0, MAX_TOP_LEVEL_PREVIEW_ITEMS)) {
      if (Object.prototype.hasOwnProperty.call(value, key)) limited[key] = (value as { [key: string]: JsonValue })[key];
    }
    preview = limited;
  }

  const location = valueNode.loc?.start;
  const classification = classifyData(file, name, keys, kind);
  return {
    id: file.replace(/[^a-z0-9]+/gi, "-").toLowerCase() + "-" + name.replace(/[^a-z0-9]+/gi, "-").toLowerCase(),
    file,
    name,
    kind,
    itemCount,
    keys,
    preview,
    shape: inferDataShape(valueNode),
    source: {
      file,
      line: location?.line ?? 1,
      column: location?.column ?? 0,
      start: valueNode.start,
      end: valueNode.end
    },
    confidence: "high",
    ...classification
  };
}

export function analyzeJavaScript(source: string, file: string): {
  discoveries: DiscoveredJsData[];
  warning?: string;
} {
  let ast: AstNode;

  try {
    ast = parse(source, {
      ecmaVersion: "latest",
      sourceType: "module",
      locations: true,
      allowHashBang: true
    }) as unknown as AstNode;
  } catch (moduleError) {
    try {
      ast = parse(source, {
        ecmaVersion: "latest",
        sourceType: "script",
        locations: true,
        allowHashBang: true
      }) as unknown as AstNode;
    } catch (scriptError) {
      const message = scriptError instanceof Error ? scriptError.message :
        moduleError instanceof Error ? moduleError.message : "Unknown JavaScript parse error";
      return { discoveries: [], warning: `Could not parse JavaScript file ${file}: ${message}` };
    }
  }

  const discoveries: DiscoveredJsData[] = [];
  const seen = new Set<string>();

  walkAst(ast, (node) => {
    if (node.type === "VariableDeclarator") {
      const name = declarationName(node);
      const init = node.init;
      if (!name || !isNode(init) || !["ObjectExpression", "ArrayExpression"].includes(init.type)) return;
      const kind = init.type === "ArrayExpression" ? "array" : "object";
      const item = makeDiscovery(file, name, init, kind);
      if (item && !seen.has(item.name)) {
        discoveries.push(item);
        seen.add(item.name);
      }
    }

    if (node.type === "AssignmentExpression" && node.operator === "=") {
      const name = assignmentName(node);
      const right = node.right;
      if (!name || !isNode(right) || !["ObjectExpression", "ArrayExpression"].includes(right.type)) return;
      const kind = right.type === "ArrayExpression" ? "array" : "object";
      const item = makeDiscovery(file, name, right, kind);
      if (item && !seen.has(item.name)) {
        discoveries.push(item);
        seen.add(item.name);
      }
    }
  });

  return { discoveries };
}
