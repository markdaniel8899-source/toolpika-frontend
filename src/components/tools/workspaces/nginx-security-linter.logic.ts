/** Pure, local nginx configuration linting. No shell access and no uploads. */

export type NginxSeverity = "high" | "medium" | "low";

export interface NginxFinding {
  id: string;
  title: string;
  severity: NginxSeverity;
  line: number;
  evidence: string;
  detail: string;
}

export interface NginxLintResult {
  lines: number;
  serverBlocks: number;
  findings: NginxFinding[];
  high: number;
  medium: number;
  low: number;
}

export const MAX_CONFIG_LENGTH = 100_000;

export const SEVERITY_LABELS: Readonly<Record<NginxSeverity, string>> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const NO_FINDINGS_HINT = "No security findings in this configuration.";
export const INPUT_PLACEHOLDER = "server { ... }";
export const LINES_LABEL = "Lines";
export const SERVERS_LABEL = "Server blocks";

const SEVERITY_RANK: Readonly<Record<NginxSeverity, number>> = { high: 0, medium: 1, low: 2 };

const REQUIRED_HEADERS: ReadonlyArray<{
  name: string;
  severity: NginxSeverity;
  detail: string;
}> = [
  {
    name: "Strict-Transport-Security",
    severity: "high",
    detail: "Add an HSTS header so browsers prefer HTTPS connections.",
  },
  {
    name: "X-Frame-Options",
    severity: "medium",
    detail: "Add X-Frame-Options or a frame-ancestors policy to block clickjacking.",
  },
  {
    name: "Content-Security-Policy",
    severity: "medium",
    detail: "Add a Content-Security-Policy header to restrict loaded resources.",
  },
];

export function lintNginxConfig(input: string): NginxLintResult {
  const lines = input.split(/\r?\n/u);
  const cleaned = lines.map((line) => line.replace(/#.*$/u, ""));
  const findings: NginxFinding[] = [];
  let sequence = 0;
  const add = (
    title: string,
    severity: NginxSeverity,
    line: number,
    evidence: string,
    detail: string,
  ) => {
    sequence += 1;
    findings.push({ id: `nginx-${sequence}`, title, severity, line, evidence, detail });
  };

  let serverLine = 1;
  let serverBlocks = 0;
  let hasServerTokens = false;
  const headerNames = new Set<string>();

  cleaned.forEach((raw, index) => {
    const lineNumber = index + 1;
    const line = raw.trim();

    if (/^server\s*\{/iu.test(line)) {
      serverBlocks += 1;
      if (serverBlocks === 1) serverLine = lineNumber;
    }

    const header = /^add_header\s+([A-Za-z0-9-]+)/iu.exec(line);
    if (header) headerNames.add(header[1].toLowerCase());

    if (/^server_tokens\s+/iu.test(line)) {
      hasServerTokens = true;
      if (/^server_tokens\s+on\s*;/iu.test(line)) {
        add("server_tokens is on", "medium", lineNumber, "server_tokens on;", "Disable version disclosure with server_tokens off.");
      }
    }

    const protocols = /^ssl_protocols\s+([^;]+);/iu.exec(line);
    if (protocols) {
      const legacy = protocols[1].trim().split(/\s+/u).filter((token) => token === "TLSv1" || token === "TLSv1.1");
      if (legacy.length > 0) {
        add("Legacy TLS protocol", "high", lineNumber, legacy.join(", "), "TLSv1 and TLSv1.1 are deprecated. Allow TLSv1.2 and TLSv1.3 only.");
      }
    }

    if (/^autoindex\s+on\s*;/iu.test(line)) {
      add("Directory listing enabled", "medium", lineNumber, "autoindex on;", "Turn autoindex off so directory contents stay private.");
    }
  });

  for (const header of REQUIRED_HEADERS) {
    if (!headerNames.has(header.name.toLowerCase())) {
      add(`Missing ${header.name}`, header.severity, serverLine, "absent", header.detail);
    }
  }

  if (!hasServerTokens) {
    add("server_tokens not disabled", "low", serverLine, "absent", "Set server_tokens off to hide the nginx version.");
  }

  findings.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.line - b.line);

  return {
    lines: lines.length,
    serverBlocks,
    findings,
    high: findings.filter((item) => item.severity === "high").length,
    medium: findings.filter((item) => item.severity === "medium").length,
    low: findings.filter((item) => item.severity === "low").length,
  };
}

export function nginxLintReport(result: NginxLintResult): string {
  const lines = [
    "nginx security lint",
    `Lines: ${result.lines}`,
    `Server blocks: ${result.serverBlocks}`,
    `Findings: ${result.findings.length}`,
    `Severity: ${result.high} high, ${result.medium} medium, ${result.low} low`,
    "",
  ];

  if (result.findings.length === 0) lines.push(NO_FINDINGS_HINT);

  result.findings.forEach((finding, index) => {
    lines.push(`${index + 1}. ${finding.title} (${SEVERITY_LABELS[finding.severity]})`);
    lines.push(`   Line: ${finding.line}`);
    lines.push(`   Value: ${finding.evidence}`);
    lines.push(`   ${finding.detail}`);
    lines.push("");
  });

  return `${lines.join("\n").trimEnd()}\n`;
}

export const NGINX_SAMPLE = `server {
    listen 443 ssl;
    server_name example.com;

    ssl_certificate /etc/ssl/example.crt;
    ssl_certificate_key /etc/ssl/example.key;
    ssl_protocols TLSv1 TLSv1.1 TLSv1.2 TLSv1.3;

    location /assets/ {
        autoindex on;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:8080;
    }
}`;
