/**
 * A deliberately small YAML subset checker aimed at CI configuration files.
 * It does not evaluate anchors, tags or full YAML 1.2 semantics. It reports
 * the mistakes that most often break GitHub Actions and GitLab CI files:
 * tab indentation, malformed mappings, unbalanced flow collections, duplicate
 * keys and missing top-level fields.
 */

export type IssueSeverity = "error" | "warning";

export interface YamlIssue {
  line: number;
  column: number;
  severity: IssueSeverity;
  rule: string;
  message: string;
}

export interface YamlReport {
  platform: "github" | "gitlab" | "unknown";
  issues: YamlIssue[];
  topLevelKeys: string[];
  jobCount: number;
  lineCount: number;
}

const GITLAB_RESERVED = new Set([
  "image", "services", "variables", "stages", "types", "before_script",
  "after_script", "cache", "include", "workflow", "default", "pages",
  "inherit", "spec", "anchors",
]);

export const SAMPLE_CI_YAML = [
  "name: Sample CI",
  "on:",
  "  push:",
  "    branches: [main]",
  "jobs:",
  "  build:",
  "    runs-on: ubuntu-latest",
  "    steps:",
  "      - uses: actions/checkout@v4",
  "      - name: Say hello",
  "\t    run: echo \"hello\"",
  "  build:",
  "    runs-on: windows-latest",
  "    steps:",
  "      - run: echo done",
].join("\n");

interface ScanState {
  quote: "\"" | "'" | null;
  flow: string[];
}

function stripComment(text: string): string {
  let quote: "\"" | "'" | null = null;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quote) {
      if (character === quote) {
        if (quote === "\"" && text[index - 1] === "\\") continue;
        if (quote === "'" && text[index + 1] === "'") { index += 1; continue; }
        quote = null;
      }
      continue;
    }
    if (character === "\"" || character === "'") { quote = character; continue; }
    if (character === "#" && (index === 0 || /\s/u.test(text[index - 1]))) {
      return text.slice(0, index);
    }
  }
  return text;
}

/** Update the cross-line quote and flow-collection state. Returns false on a mismatch. */
function updateState(text: string, state: ScanState): boolean {
  let valid = true;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (state.quote) {
      if (state.quote === "\"" && text[index - 1] === "\\") continue;
      if (state.quote === "'" && text[index + 1] === "'") { index += 1; continue; }
      if (character === state.quote) state.quote = null;
      continue;
    }
    if (character === "\"" || character === "'") { state.quote = character; continue; }
    if (character === "[" || character === "{") {
      state.flow.push(character);
    } else if (character === "]" || character === "}") {
      const expected = character === "]" ? "[" : "{";
      if (state.flow[state.flow.length - 1] === expected) state.flow.pop();
      else valid = false;
    }
  }
  return valid;
}

/** Find the first mapping colon that is outside quotes and flow collections. */
function findColon(text: string): number {
  let quote: "\"" | "'" | null = null;
  let flow = 0;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quote) {
      if (character === quote) {
        if (quote === "\"" && text[index - 1] === "\\") continue;
        if (quote === "'" && text[index + 1] === "'") { index += 1; continue; }
        quote = null;
      }
      continue;
    }
    if (character === "\"" || character === "'") { quote = character; continue; }
    if (character === "[" || character === "{") { flow += 1; continue; }
    if (character === "]" || character === "}") { flow = Math.max(0, flow - 1); continue; }
    if (character !== ":" || flow > 0) continue;
    const after = text[index + 1];
    if (after === undefined || /\s/u.test(after)) return index;
  }
  return -1;
}

function unquote(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length >= 2 && trimmed.startsWith("\"") && trimmed.endsWith("\"")) {
    return trimmed.slice(1, -1);
  }
  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/gu, "'");
  }
  return trimmed;
}

export function validateYaml(source: string): YamlReport {
  const lines = source.split(/\r?\n/u);
  const issues: YamlIssue[] = [];
  const scopes = new Map<number, Set<string>>();
  const topLevelKeys: string[] = [];
  const state: ScanState = { quote: null, flow: [] };
  let blockScalarIndent: number | null = null;
  let inJobs = false;
  let githubJobCount = 0;

  const add = (
    line: number,
    column: number,
    severity: IssueSeverity,
    rule: string,
    message: string,
  ) => {
    issues.push({ line, column, severity, rule, message });
  };

  for (let index = 0; index < lines.length; index += 1) {
    const lineNumber = index + 1;
    const raw = lines[index];
    const leading = /^[\t ]*/u.exec(raw)?.[0] ?? "";
    const tabAt = leading.indexOf("\t");
    if (tabAt >= 0) {
      add(lineNumber, tabAt + 1, "error", "tab-indentation", "Tab indentation is not allowed in YAML. Use spaces.");
    }

    const indent = leading.replace(/\t/gu, "  ").length;
    const content = raw.slice(leading.length);
    const trimmed = content.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    if (blockScalarIndent !== null && indent > blockScalarIndent) {
      updateState(stripComment(content), state);
      continue;
    }
    blockScalarIndent = null;

    const stripped = stripComment(content);
    if (!stripped.trim()) continue;

    const continuation = state.quote !== null || state.flow.length > 0;
    if (!updateState(stripped, state)) {
      add(lineNumber, indent + 1, "error", "flow-collection", "Unmatched closing bracket or brace.");
    }
    if (continuation) continue;

    const isList = stripped.trimStart().startsWith("-") &&
      (stripped.trimStart() === "-" || /^-\s/u.test(stripped.trimStart()));
    const body = isList ? stripped.trimStart().slice(1).trimStart() : stripped.trimStart();

    if (!body) {
      if (isList && indent === 0) add(lineNumber, indent + 1, "error", "list-structure", "A list item cannot start a CI file at column 1.");
      continue;
    }

    if (!isList && (body.startsWith("&") || body.startsWith("*"))) {
      // Anchors and aliases are outside this subset, but a mapping may follow.
      add(lineNumber, indent + 1, "warning", "yaml-subset", "Anchors and aliases are not checked by this tool.");
    }

    const colon = findColon(body);
    if (colon < 0) {
      add(lineNumber, indent + leading.length - content.trimStart().length + 1, "error", "mapping-syntax", "Expected a key with a colon, or a list item.");
      continue;
    }
    if (colon === 0) {
      add(lineNumber, indent + 1, "error", "missing-key", "A colon appears before any key.");
      continue;
    }

    const key = unquote(body.slice(0, colon));
    const value = body.slice(colon + 1).trim();
    const effectiveIndent = isList ? indent + 2 : indent;

    for (const scope of [...scopes.keys()]) {
      if (scope > effectiveIndent) scopes.delete(scope);
    }
    const scope = scopes.get(effectiveIndent) ?? new Set<string>();
    if (scope.has(key)) {
      add(lineNumber, indent + 1, "error", "duplicate-key", `Duplicate key "${key}" at this level.`);
    } else {
      scope.add(key);
      scopes.set(effectiveIndent, scope);
    }

    if (/^[|>][+-]?\d?/u.test(value)) blockScalarIndent = indent;
    if (indent === 0) {
      inJobs = key === "jobs";
      topLevelKeys.push(key);
    } else if (inJobs && indent === 2 && !isList) {
      githubJobCount += 1;
    }
  }

  if (state.quote !== null) {
    add(lines.length, 1, "error", "unclosed-quote", "A quoted scalar is not closed by the end of the file.");
  }
  if (state.flow.length > 0) {
    add(lines.length, 1, "error", "flow-collection", "A flow collection is not closed by the end of the file.");
  }

  const keys = new Set(topLevelKeys);
  let platform: YamlReport["platform"] = "unknown";
  if (keys.has("jobs")) platform = "github";
  else if (keys.has("stages") || keys.has("image") || keys.has("before_script") || keys.has("after_script")) {
    platform = "gitlab";
  }

  const gitlabJobCount = topLevelKeys.filter((key) => !GITLAB_RESERVED.has(key)).length;
  const jobCount = platform === "github" ? githubJobCount : gitlabJobCount;

  if (platform === "github") {
    const required = ["name", "on", "jobs"];
    for (const field of required) {
      if (!keys.has(field)) {
        add(1, 1, "error", "missing-field", `Missing required workflow field "${field}".`);
      }
    }
  } else if (platform === "gitlab") {
    if (gitlabJobCount === 0) {
      add(1, 1, "error", "missing-job", "No job is defined. Add at least one top-level job.");
    }
    if (!keys.has("stages")) {
      add(1, 1, "warning", "missing-stages", "No stages list found. Jobs still run, but ordering is implicit.");
    }
  } else {
    add(1, 1, "warning", "platform", "Could not detect the CI platform. Use jobs for GitHub Actions or define a job for GitLab CI.");
  }

  issues.sort((left, right) => left.line - right.line || left.column - right.column);
  return { platform, issues, topLevelKeys, jobCount, lineCount: lines.length };
}

export function formatYamlReport(report: YamlReport): string {
  const errors = report.issues.filter((issue) => issue.severity === "error").length;
  const warnings = report.issues.length - errors;
  const platform = report.platform === "github"
    ? "GitHub Actions"
    : report.platform === "gitlab"
      ? "GitLab CI"
      : "Not detected";

  const lines = [
    "CI YAML validation report",
    `Platform: ${platform}`,
    `Lines: ${report.lineCount}`,
    `Errors: ${errors}`,
    `Warnings: ${warnings}`,
    "",
  ];

  if (report.issues.length === 0) {
    lines.push("No issues found.");
  } else {
    for (const issue of report.issues) {
      lines.push(`Line ${issue.line}, column ${issue.column}: ${issue.message} (${issue.rule})`);
    }
  }

  lines.push("");
  lines.push(`Top-level keys: ${report.topLevelKeys.length ? report.topLevelKeys.join(", ") : "none"}`);
  lines.push(`Jobs detected: ${report.jobCount}`);
  return lines.join("\n");
}
