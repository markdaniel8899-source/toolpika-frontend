/** Pure, local Content Security Policy parsing and review. */

export type CspSeverity = "high" | "medium" | "low";
export type CspKind = "unsafe" | "wildcard" | "deprecated" | "missing" | "conflict";

export interface CspFinding {
  id: string;
  kind: CspKind;
  title: string;
  severity: CspSeverity;
  directive: string;
  evidence: string;
  detail: string;
}

export interface CspAnalysis {
  directives: number;
  sources: number;
  findings: CspFinding[];
  high: number;
  medium: number;
  low: number;
  normalized: string;
}

export interface CspDirective {
  name: string;
  values: string[];
}

export const MAX_POLICY_LENGTH = 100_000;

export const SEVERITY_LABELS: Readonly<Record<CspSeverity, string>> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const NO_FINDINGS_HINT = "No policy warnings found.";
export const INPUT_PLACEHOLDER = "default-src 'self'; script-src 'self'";
export const DIRECTIVES_LABEL = "Directives";
export const SOURCES_LABEL = "Sources";
export const EMPTY_POLICY_LABEL = "empty";

const SEVERITY_RANK: Readonly<Record<CspSeverity, number>> = { high: 0, medium: 1, low: 2 };

const DEPRECATED: Readonly<Record<string, string>> = {
  "report-uri": "report-uri is deprecated in CSP Level 3. Use report-to instead.",
  "plugin-types": "plugin-types is no longer part of the current CSP specification.",
  "child-src": "child-src is deprecated for frames. Use frame-src and worker-src instead.",
};

/** Split a policy on semicolons or line breaks, then on whitespace. */
export function parsePolicy(input: string): CspDirective[] {
  return input
    .split(/[;\n]+/u)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const tokens = part.split(/\s+/u);
      return { name: tokens[0].toLowerCase(), values: tokens.slice(1) };
    });
}

export function analyzePolicy(input: string): CspAnalysis {
  const directives = parsePolicy(input);
  const byName = new Map<string, CspDirective>();
  for (const directive of directives) {
    if (!byName.has(directive.name)) byName.set(directive.name, directive);
  }

  const findings: CspFinding[] = [];
  let sequence = 0;
  const add = (
    kind: CspKind,
    title: string,
    severity: CspSeverity,
    directive: string,
    evidence: string,
    detail: string,
  ) => {
    sequence += 1;
    findings.push({ id: `${kind}-${sequence}`, kind, title, severity, directive, evidence, detail });
  };

  for (const directive of directives) {
    const note = DEPRECATED[directive.name];
    if (note) add("deprecated", `Deprecated ${directive.name}`, "low", directive.name, directive.name, note);

    for (const value of directive.values) {
      const source = value.toLowerCase();
      if (source === "'unsafe-inline'") {
        add("unsafe", "Unsafe inline source", "medium", directive.name, value, `The ${directive.name} directive allows inline code.`);
      } else if (source === "'unsafe-eval'") {
        add("unsafe", "Unsafe eval source", "high", directive.name, value, `The ${directive.name} directive allows string based code execution.`);
      }

      if (source === "*") {
        add("wildcard", "Wildcard source", "high", directive.name, value, `The ${directive.name} directive allows any origin.`);
      } else if (source === "http:" || source === "https:") {
        add("wildcard", "Scheme wildcard", "medium", directive.name, value, `The ${directive.name} directive allows any host on that scheme.`);
      } else if (source === "data:" && (directive.name === "script-src" || directive.name === "default-src")) {
        add("wildcard", "Data URL source", "medium", directive.name, value, `The ${directive.name} directive allows inline data URLs as code.`);
      }
    }
  }

  if (!byName.has("default-src")) {
    add("missing", "Missing default-src", "high", "default-src", "absent", "Add default-src as a fallback for fetch directives.");
  }
  if (!byName.has("object-src")) {
    add("missing", "Missing object-src", "medium", "object-src", "absent", "Set object-src to 'none' to block plugins.");
  }

  const script = byName.get("script-src");
  if (script) {
    const values = script.values.map((value) => value.toLowerCase());
    const strictDynamic = values.includes("'strict-dynamic'");
    const unsafeInline = values.includes("'unsafe-inline'");
    const hasNonceOrHash = values.some((value) => value.startsWith("'nonce-") || value.startsWith("'sha"));
    if (strictDynamic && unsafeInline) {
      add("conflict", "strict-dynamic with unsafe-inline", "medium", "script-src", "'strict-dynamic'", "Browsers that support strict-dynamic ignore unsafe-inline.");
    }
    if (hasNonceOrHash && unsafeInline) {
      add("conflict", "Nonce or hash with unsafe-inline", "medium", "script-src", "'unsafe-inline'", "Browsers that support nonces or hashes ignore unsafe-inline.");
    }
  }
  if (byName.has("report-uri") && byName.has("report-to")) {
    add("conflict", "Two reporting directives", "low", "report-uri", "report-uri and report-to", "Browsers that support report-to ignore report-uri.");
  }
  if (byName.has("child-src") && byName.has("frame-src")) {
    add("conflict", "child-src with frame-src", "low", "frame-src", "child-src and frame-src", "frame-src takes precedence over child-src for frames.");
  }

  findings.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);

  return {
    directives: directives.length,
    sources: directives.reduce((total, directive) => total + directive.values.length, 0),
    findings,
    high: findings.filter((item) => item.severity === "high").length,
    medium: findings.filter((item) => item.severity === "medium").length,
    low: findings.filter((item) => item.severity === "low").length,
    normalized: directives
      .map((directive) => `${directive.name}${directive.values.length ? ` ${directive.values.join(" ")}` : ""}`)
      .join("; "),
  };
}

export function cspReport(analysis: CspAnalysis): string {
  const lines = [
    "Content Security Policy analysis",
    `Directives: ${analysis.directives}`,
    `Sources: ${analysis.sources}`,
    `Findings: ${analysis.findings.length}`,
    `Severity: ${analysis.high} high, ${analysis.medium} medium, ${analysis.low} low`,
    "",
  ];

  if (analysis.findings.length === 0) lines.push(NO_FINDINGS_HINT);

  analysis.findings.forEach((finding, index) => {
    lines.push(`${index + 1}. ${finding.title} (${SEVERITY_LABELS[finding.severity]})`);
    lines.push(`   Directive: ${finding.directive}`);
    lines.push(`   Value: ${finding.evidence}`);
    lines.push(`   ${finding.detail}`);
    lines.push("");
  });

  lines.push(`Normalized policy: ${analysis.normalized || EMPTY_POLICY_LABEL}`);
  return `${lines.join("\n").trimEnd()}\n`;
}

export const CSP_SAMPLE = `default-src 'self' https: *;
script-src 'self' 'unsafe-inline' 'unsafe-eval' 'strict-dynamic' 'nonce-a1b2c3';
style-src 'self' 'unsafe-inline';
img-src * data: blob:;
report-uri /csp-report;
report-to csp-endpoint;
child-src https://player.example.com;
frame-src https://player.example.com`;
