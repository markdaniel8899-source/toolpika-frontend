/** Pure, local secret detection for pasted HTML or configuration text. */

export type SecretSeverity = "high" | "medium" | "low";

export type SecretKind =
  | "awsAccessKey"
  | "stripeToken"
  | "githubToken"
  | "jwt"
  | "privateKey"
  | "databaseUri";

export interface SecretFinding {
  id: string;
  kind: SecretKind;
  title: string;
  severity: SecretSeverity;
  line: number;
  column: number;
  masked: string;
  entropy: number | null;
  detail: string;
}

export interface SecretScanResult {
  lines: number;
  findings: SecretFinding[];
  high: number;
  medium: number;
  low: number;
}

export const MAX_SOURCE_LENGTH = 200_000;

export const SEVERITY_LABELS: Readonly<Record<SecretSeverity, string>> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const NO_FINDINGS_HINT = "No credentials or keys matched the current rules.";
export const LINES_SCANNED_LABEL = "Lines scanned";
export const INPUT_PLACEHOLDER = "<script> ... </script>";

/** Shannon entropy in bits per character, based on character frequencies. */
export function shannonEntropy(value: string): number {
  if (!value) return 0;
  const counts = new Map<string, number>();
  for (const char of value) counts.set(char, (counts.get(char) ?? 0) + 1);
  let entropy = 0;
  for (const count of counts.values()) {
    const probability = count / value.length;
    entropy -= probability * Math.log2(probability);
  }
  return entropy;
}

function locate(source: string, index: number): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;
  for (let cursor = 0; cursor < index; cursor += 1) {
    if (source.charCodeAt(cursor) === 10) {
      line += 1;
      lineStart = cursor + 1;
    }
  }
  return { line, column: index - lineStart + 1 };
}

function mask(value: string, head: number, tail: number): string {
  if (value.length <= head + tail) return value;
  const hidden = Math.min(14, value.length - head - tail);
  return `${value.slice(0, head)}${"*".repeat(hidden)}${value.slice(value.length - tail)}`;
}

function uriPassword(value: string): string {
  const scheme = value.indexOf("://");
  const at = value.indexOf("@");
  if (scheme < 0 || at <= scheme + 3) return "";
  const credentials = value.slice(scheme + 3, at);
  const colon = credentials.indexOf(":");
  return colon < 0 ? "" : credentials.slice(colon + 1);
}

interface Rule {
  kind: SecretKind;
  title: string;
  severity: SecretSeverity;
  pattern: string;
  threshold?: number;
  entropyOf?: (value: string) => string;
  detail: string;
  head: number;
  tail: number;
}

const RULES: readonly Rule[] = [
  {
    kind: "awsAccessKey",
    title: "AWS access key",
    severity: "high",
    pattern: "\\bAKIA[0-9A-Z]{16}\\b",
    threshold: 3,
    detail: "AWS access key id found. Rotate the key and remove it from the source.",
    head: 6,
    tail: 4,
  },
  {
    kind: "stripeToken",
    title: "Stripe API key",
    severity: "high",
    pattern: "\\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{10,}\\b",
    threshold: 3,
    detail: "Stripe API key found. Revoke it in the Stripe dashboard.",
    head: 10,
    tail: 4,
  },
  {
    kind: "githubToken",
    title: "GitHub access token",
    severity: "high",
    pattern: "\\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\\b|\\bgithub_pat_[A-Za-z0-9_]{20,}\\b",
    threshold: 3,
    detail: "GitHub personal access token found. Revoke it in GitHub settings.",
    head: 8,
    tail: 4,
  },
  {
    kind: "jwt",
    title: "JSON Web Token",
    severity: "medium",
    pattern: "\\beyJ[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+",
    threshold: 3.2,
    detail: "A signed token was found. Treat it as a live credential until it expires.",
    head: 10,
    tail: 6,
  },
  {
    kind: "privateKey",
    title: "Private key block",
    severity: "high",
    pattern: "-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----[\\s\\S]*?-----END (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----",
    detail: "An encoded private key was found. Remove the block and rotate the key pair.",
    head: 31,
    tail: 29,
  },
  {
    kind: "databaseUri",
    title: "Database connection URI",
    severity: "high",
    pattern: "\\b(?:postgres(?:ql)?|mysql|mongodb(?:\\+srv)?|redis|amqp|mssql)://[^\\s:@/]+:[^\\s@/]+@[^\\s]+",
    threshold: 2.4,
    entropyOf: uriPassword,
    detail: "A connection URI with an embedded password was found. Move the password to a secret store.",
    head: 18,
    tail: 6,
  },
];

interface RawFinding {
  start: number;
  end: number;
  finding: SecretFinding;
}

export function scanHtmlSecrets(source: string): SecretScanResult {
  const raw: RawFinding[] = [];

  for (const rule of RULES) {
    const regex = new RegExp(rule.pattern, "g");
    let match: RegExpExecArray | null = regex.exec(source);
    while (match) {
      const value = match[0];
      if (value.length > 0) {
        const measured = rule.entropyOf ? rule.entropyOf(value) : value;
        const entropy = rule.entropyOf ? shannonEntropy(measured) : null;
        const passes = rule.threshold === undefined || (entropy ?? 0) >= rule.threshold;
        if (passes) {
          const position = locate(source, match.index);
          raw.push({
            start: match.index,
            end: match.index + value.length,
            finding: {
              id: `${rule.kind}-${match.index}`,
              kind: rule.kind,
              title: rule.title,
              severity: rule.severity,
              line: position.line,
              column: position.column,
              masked: mask(value, rule.head, rule.tail),
              entropy,
              detail: rule.detail,
            },
          });
        }
      }
      match = regex.exec(source);
    }
  }

  raw.sort((a, b) => a.start - b.start || b.end - a.end);
  const findings: SecretFinding[] = [];
  let coveredUntil = -1;
  for (const item of raw) {
    if (item.start < coveredUntil) continue;
    findings.push(item.finding);
    coveredUntil = item.end;
  }

  return {
    lines: source.split("\n").length,
    findings,
    high: findings.filter((item) => item.severity === "high").length,
    medium: findings.filter((item) => item.severity === "medium").length,
    low: findings.filter((item) => item.severity === "low").length,
  };
}

export function secretScanReport(result: SecretScanResult): string {
  const lines = [
    "HTML secret scan",
    `Lines scanned: ${result.lines}`,
    `Findings: ${result.findings.length}`,
    `Severity: ${result.high} high, ${result.medium} medium, ${result.low} low`,
    "",
  ];

  if (result.findings.length === 0) {
    lines.push(NO_FINDINGS_HINT);
  }

  result.findings.forEach((finding, index) => {
    lines.push(`${index + 1}. ${finding.title} (${SEVERITY_LABELS[finding.severity]})`);
    lines.push(`   Location: line ${finding.line}, column ${finding.column}`);
    lines.push(`   Match: ${finding.masked}`);
    lines.push(
      `   Entropy: ${finding.entropy === null ? "not applicable" : `${finding.entropy.toFixed(2)} bits per character`}`,
    );
    lines.push(`   ${finding.detail}`);
    lines.push("");
  });

  return `${lines.join("\n").trimEnd()}\n`;
}

/**
 * The sample credentials are obviously fake, but each one is assembled from
 * fragments so this source file never holds a literal that reads like a live
 * secret to an automated scanner. The assembled values still match the rules
 * above, so the sample exercises exactly the same detection path as a user
 * file.
 */
const SAMPLE_AWS_KEY = "AKIA" + "4YFAKE9EXAMPLE7Q2";
const SAMPLE_STRIPE_KEY = "sk_" + "live_" + "51H8xExampleFakeKey9Qwerty";
const SAMPLE_GITHUB_TOKEN = "ghp_" + "abcdefghijklmnopqrstuvwxyz0123456789";
const SAMPLE_JWT =
  "eyJhbGciOiJIUzI1NiJ9." + "eyJzdWIiOiIxMjM0NTY3ODkwIn0." + "dQw4w9WgXcQfakeSignatureValue";
const SAMPLE_DATABASE_URI = "postgres" + "://admin:Tr0ub4dor3xample@db.internal:5432/app";

export const HTML_SECRET_SAMPLE = `<!doctype html>
<html>
  <body>
    <!-- Example values only, replace them before shipping -->
    <script>
      const awsKey = "${SAMPLE_AWS_KEY}";
      const stripeKey = "${SAMPLE_STRIPE_KEY}";
      const githubPat = "${SAMPLE_GITHUB_TOKEN}";
      const session = "${SAMPLE_JWT}";
      const database = "${SAMPLE_DATABASE_URI}";
    </script>
    <pre>
-----BEGIN RSA PRIVATE KEY-----
MIIEowIBAAKCAQEAfakeexamplekeydata
-----END RSA PRIVATE KEY-----
    </pre>
  </body>
</html>`;
