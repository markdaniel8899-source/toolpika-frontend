/**
 * Infer a JSON Schema Draft-07 document, TypeScript declarations and a flat
 * field summary from a single JSON example. Type unions come from arrays and
 * from the same key appearing with different value types across objects.
 */

export interface FieldSummary {
  path: string;
  type: string;
  nullable: boolean;
  optional: boolean;
  samples: string;
}

export interface SchemaInference {
  schema: Record<string, unknown>;
  typescript: string;
  summary: FieldSummary[];
  rootType: string;
  valueCount: number;
}

interface TypeInfo {
  types: Set<string>;
  nullable: boolean;
  objectSamples: Record<string, unknown>[];
  arraySamples: unknown[][];
  samples: unknown[];
  formats: Set<string>;
  fieldInfo: Map<string, TypeInfo>;
  fieldPresence: Map<string, number>;
  elementInfo: TypeInfo | null;
}

export const SAMPLE_API_JSON = `{
  "id": 42,
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "active": true,
  "nickname": null,
  "tags": ["admin", "editor"],
  "profile": {
    "city": "London",
    "country": "UK"
  },
  "posts": [
    { "id": 1, "title": "Hello", "published": false },
    { "id": 2, "title": "Notes", "published": true }
  ]
}`;

function createInfo(): TypeInfo {
  return {
    types: new Set<string>(),
    nullable: false,
    objectSamples: [],
    arraySamples: [],
    samples: [],
    formats: new Set<string>(),
    fieldInfo: new Map<string, TypeInfo>(),
    fieldPresence: new Map<string, number>(),
    elementInfo: null,
  };
}

function stringFormat(value: string): string | null {
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value)) return "email";
  if (/^https?:\/\//iu.test(value)) return "uri";
  if (/^\d{4}-\d{2}-\d{2}T/u.test(value)) return "date-time";
  if (/^\d{4}-\d{2}-\d{2}$/u.test(value)) return "date";
  return null;
}

function observe(value: unknown, info: TypeInfo, depth: number): void {
  if (depth > 12) return;
  if (value === null) {
    info.nullable = true;
    info.types.add("null");
    return;
  }
  if (info.samples.length < 4) info.samples.push(value);

  if (Array.isArray(value)) {
    info.types.add("array");
    info.arraySamples.push(value);
    if (!info.elementInfo) info.elementInfo = createInfo();
    for (const item of value) observe(item, info.elementInfo as TypeInfo, depth + 1);
    return;
  }

  if (typeof value === "string") {
    info.types.add("string");
    const format = stringFormat(value);
    if (format) info.formats.add(format);
    return;
  }
  if (typeof value === "number") {
    info.types.add(Number.isInteger(value) ? "integer" : "number");
    return;
  }
  if (typeof value === "boolean") {
    info.types.add("boolean");
    return;
  }
  if (typeof value === "object") {
    info.types.add("object");
    const record = value as Record<string, unknown>;
    info.objectSamples.push(record);
    for (const [key, child] of Object.entries(record)) {
      let childInfo = info.fieldInfo.get(key);
      if (!childInfo) {
        childInfo = createInfo();
        info.fieldInfo.set(key, childInfo);
      }
      info.fieldPresence.set(key, (info.fieldPresence.get(key) ?? 0) + 1);
      observe(child, childInfo, depth + 1);
    }
  }
}

const TYPE_ORDER = ["object", "array", "boolean", "integer", "number", "string", "null"] as const;

function orderedTypes(info: TypeInfo): string[] {
  return TYPE_ORDER.filter((type) => info.types.has(type));
}

function examplesFor(info: TypeInfo): unknown[] {
  const seen = new Set<string>();
  const examples: unknown[] = [];
  for (const sample of info.samples) {
    const key = JSON.stringify(sample);
    if (key === undefined || seen.has(key)) continue;
    seen.add(key);
    examples.push(sample);
    if (examples.length === 3) break;
  }
  return examples;
}

function schemaForType(type: string, info: TypeInfo, depth: number): Record<string, unknown> {
  if (type === "null") return { type: "null" };
  if (type === "object") {
    const properties: Record<string, unknown> = {};
    const required: string[] = [];
    for (const [key, child] of info.fieldInfo) {
      properties[key] = schemaFor(child, depth + 1);
      if ((info.fieldPresence.get(key) ?? 0) === info.objectSamples.length) required.push(key);
    }
    const result: Record<string, unknown> = { type: "object", properties };
    if (required.length) result.required = required;
    return result;
  }
  if (type === "array") {
    return { type: "array", items: info.elementInfo ? schemaFor(info.elementInfo, depth + 1) : {} };
  }
  if (type === "string" && info.formats.size === 1) {
    return { type: "string", format: [...info.formats][0] };
  }
  const examples = examplesFor(info);
  if (examples.length) return { type, examples };
  return { type };
}

function schemaFor(info: TypeInfo, depth: number): Record<string, unknown> {
  if (depth > 12) return {};
  const types = orderedTypes(info);
  if (types.length === 0) return {};
  if (types.length === 1) {
    const schema = schemaForType(types[0], info, depth);
    if (info.nullable && !types.includes("null")) schema.type = [types[0], "null"];
    return schema;
  }
  const branches = types.map((type) => schemaForType(type, info, depth));
  if (info.nullable && !types.includes("null")) branches.push({ type: "null" });
  return { anyOf: branches };
}

interface TsContext {
  interfaces: Map<string, string[]>;
  building: Set<string>;
  names: Set<string>;
}

function pascalCase(input: string): string {
  const parts = input.split(/[^A-Za-z0-9]+/u).filter(Boolean);
  const base = parts.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("");
  if (!base) return "Item";
  return /^\d/u.test(base) ? `Item${base}` : base;
}

function uniqueName(base: string, context: TsContext): string {
  if (!context.names.has(base)) {
    context.names.add(base);
    return base;
  }
  let suffix = 2;
  while (context.names.has(`${base}${suffix}`)) suffix += 1;
  const name = `${base}${suffix}`;
  context.names.add(name);
  return name;
}

function safeKey(key: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/u.test(key) ? key : JSON.stringify(key);
}

function singularise(input: string): string {
  if (/ies$/iu.test(input)) return `${input.slice(0, -3)}y`;
  if (/s$/iu.test(input) && !/ss$/iu.test(input)) return input.slice(0, -1);
  return `${input}Item`;
}

function tsFor(info: TypeInfo, nameHint: string, context: TsContext, depth: number): string {
  if (depth > 12) return "unknown";
  const types = orderedTypes(info);
  const parts = types.map((type) => {
    if (type === "object") {
      const base = uniqueName(pascalCase(nameHint), context);
      if (!context.interfaces.has(base) && !context.building.has(base)) {
        context.building.add(base);
        const lines: string[] = [];
        for (const [key, child] of info.fieldInfo) {
          const optional = (info.fieldPresence.get(key) ?? 0) < info.objectSamples.length;
          const childType = tsFor(child, key, context, depth + 1);
          lines.push(`  ${safeKey(key)}${optional ? "?" : ""}: ${childType};`);
        }
        context.interfaces.set(base, lines);
        context.building.delete(base);
      }
      return base;
    }
    if (type === "array") {
      const childType = tsFor(info.elementInfo ?? createInfo(), singularise(nameHint), context, depth + 1);
      return /[|&]/u.test(childType) ? `Array<${childType}>` : `${childType}[]`;
    }
    return type === "integer" ? "number" : type;
  });

  if (parts.length === 0) parts.push("unknown");
  if (info.nullable && !parts.includes("null")) parts.push("null");
  return parts.join(" | ");
}

function typeLabel(info: TypeInfo): string {
  const types = orderedTypes(info);
  const parts: string[] = [];
  for (const type of types) {
    if (type === "array") {
      parts.push(`array<${info.elementInfo ? typeLabel(info.elementInfo) : "unknown"}>`);
    } else {
      parts.push(type);
    }
  }
  if (info.nullable && !parts.includes("null")) parts.push("null");
  return parts.join(" | ") || "unknown";
}

function flatSamples(info: TypeInfo): string {
  return examplesFor(info).map((sample) => {
    if (typeof sample === "string") return `"${sample}"`;
    return JSON.stringify(sample);
  }).join(", ");
}

function flatten(info: TypeInfo, path: string, optional: boolean, depth: number, out: FieldSummary[]): void {
  if (depth > 8 || out.length >= 60) return;
  out.push({
    path: path || "(root)",
    type: typeLabel(info),
    nullable: info.nullable,
    optional,
    samples: flatSamples(info),
  });
  for (const [key, child] of info.fieldInfo) {
    const childPath = path ? `${path}.${key}` : key;
    const childOptional = (info.fieldPresence.get(key) ?? 0) < info.objectSamples.length;
    flatten(child, childPath, childOptional || optional, depth + 1, out);
  }
  if (info.elementInfo) {
    flatten(info.elementInfo, `${path || "(root)"}[]`, false, depth + 1, out);
  }
}

export function inferFromJson(input: string): SchemaInference {
  const parsed: unknown = JSON.parse(input) as unknown;
  const root = createInfo();
  observe(parsed, root, 0);

  const schema = {
    $schema: "http://json-schema.org/draft-07/schema#",
    ...schemaFor(root, 0),
  };

  const context: TsContext = {
    interfaces: new Map<string, string[]>(),
    building: new Set<string>(),
    names: new Set<string>(),
  };
  const rootType = tsFor(root, "Root", context, 0);
  const blocks = [...context.interfaces.entries()].map(([name, lines]) => (
    `export interface ${name} {\n${lines.join("\n")}\n}`
  ));
  const rootIsObject = root.types.size === 1 && root.types.has("object");
  const typescript = rootIsObject
    ? `${blocks.join("\n\n")}\n`
    : `${blocks.length ? `${blocks.join("\n\n")}\n\n` : ""}export type Root = ${rootType};\n`;

  const summary: FieldSummary[] = [];
  flatten(root, "", false, 0, summary);

  return {
    schema,
    typescript,
    summary,
    rootType,
    valueCount: root.samples.length,
  };
}
