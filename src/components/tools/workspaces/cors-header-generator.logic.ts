/**
 * Cross origin resource sharing configuration.
 *
 * The browser enforces CORS, so the server has to send a set of headers that
 * say which origin may read the response. This module turns a small set of
 * choices into the configuration for five common servers, and flags the
 * combinations that the browser will refuse.
 */

export type CorsTarget = "nginx" | "apache" | "cloudflare" | "express" | "nextjs";

export interface CorsOptions {
  /** The origin that may read the response, or a star for any origin. */
  origin: string;
  /** The HTTP methods the browser is allowed to use. */
  methods: string[];
  /** The request headers the browser is allowed to send. */
  headers: string[];
  /** The response headers the browser is allowed to read. */
  exposeHeaders: string[];
  /** Whether cookies and authorisation headers may be sent. */
  credentials: boolean;
  /** How long the browser may cache a preflight result, in seconds. */
  maxAge: number;
  /** Whether a preflight handler should be generated. */
  preflight: boolean;
  /** The server the configuration is written for. */
  target: CorsTarget;
}

export const DEFAULT_METHODS = ["GET", "POST", "OPTIONS"];
export const DEFAULT_HEADERS = ["Content-Type", "Authorization"];

export const CORS_TARGETS: { value: CorsTarget; label: string }[] = [
  { value: "nginx", label: "Nginx" },
  { value: "apache", label: "Apache" },
  { value: "cloudflare", label: "Cloudflare Workers" },
  { value: "express", label: "Express" },
  { value: "nextjs", label: "Next.js middleware" },
];

export type WarningSeverity = "danger" | "warning" | "info";

export interface CorsWarning {
  id: string;
  severity: WarningSeverity;
  message: string;
}

/** True when the origin is the wildcard. */
export function isWildcard(origin: string): boolean {
  return origin.trim() === "*";
}

/**
 * Checks the choices against what a browser will actually accept.
 */
export function corsWarnings(options: CorsOptions): CorsWarning[] {
  const warnings: CorsWarning[] = [];
  const origin = options.origin.trim();

  if (!origin) {
    warnings.push({
      id: "no-origin",
      severity: "warning",
      message: "Set an allowed origin. An empty value makes the browser block every cross origin request.",
    });
  }

  if (isWildcard(origin)) {
    warnings.push({
      id: "wildcard",
      severity: "warning",
      message: "A wildcard origin lets any site read the response. Use a real origin for anything that is not public data.",
    });
    if (options.credentials) {
      warnings.push({
        id: "wildcard-credentials",
        severity: "danger",
        message: "A wildcard origin with credentials is rejected by the browser. List the exact origin instead.",
      });
    }
    const asksForAuth = options.headers.some((header) => header.trim().toLowerCase() === "authorization");
    if (asksForAuth) {
      warnings.push({
        id: "wildcard-authorization",
        severity: "danger",
        message: "An Authorization header cannot be sent with a wildcard origin. The browser will not attach it.",
      });
    }
  }

  if (origin && !isWildcard(origin) && !/^https?:\/\//iu.test(origin)) {
    warnings.push({
      id: "bad-origin",
      severity: "warning",
      message: "An origin needs a scheme, for example https://app.example.com. A bare domain is not accepted.",
    });
  }

  if (origin.endsWith("/")) {
    warnings.push({
      id: "trailing-slash",
      severity: "warning",
      message: "An origin never ends with a slash. The browser sends the origin without one.",
    });
  }

  if (!options.methods.some((method) => method.trim().toUpperCase() === "OPTIONS")) {
    warnings.push({
      id: "no-options",
      severity: "warning",
      message: "Add OPTIONS to the allowed methods, or the browser cannot finish a preflight request.",
    });
  }

  if (!options.preflight) {
    warnings.push({
      id: "no-preflight",
      severity: "info",
      message: "Without a preflight handler the browser sends a real request first, which shows up as an error in the log.",
    });
  }

  if (options.maxAge > 86_400) {
    warnings.push({
      id: "long-max-age",
      severity: "info",
      message: "A max age above 86400 seconds keeps a preflight cached for more than a day, so a policy change takes a long time to apply.",
    });
  }

  if (options.credentials && !isWildcard(origin) && origin) {
    warnings.push({
      id: "credentials-needs-exact-origin",
      severity: "info",
      message: "With credentials on, the allowed origin has to be the exact value the browser sends, including the scheme.",
    });
  }

  return warnings;
}

/** Joins a list of values into the comma separated form a header expects. */
function headerList(values: string[]): string {
  return values.map((value) => value.trim()).filter(Boolean).join(", ");
}

function quote(value: string): string {
  return `"${value.replace(/"/gu, '\\"')}"`;
}

/**
 * Builds the configuration for the chosen server.
 */
export function buildCorsConfig(options: CorsOptions): string {
  const origin = options.origin.trim() || "*";
  const methods = headerList(options.methods);
  const headers = headerList(options.headers);
  const expose = headerList(options.exposeHeaders);
  const maxAge = Math.max(0, Math.round(options.maxAge));

  switch (options.target) {
    case "nginx":
      return nginxConfig(origin, methods, headers, expose, options.credentials, maxAge, options.preflight);
    case "apache":
      return apacheConfig(origin, methods, headers, expose, options.credentials, maxAge, options.preflight);
    case "cloudflare":
      return cloudflareConfig(origin, methods, headers, expose, options.credentials, maxAge, options.preflight);
    case "express":
      return expressConfig(origin, options);
    case "nextjs":
    default:
      return nextjsConfig(origin, methods, headers, expose, options.credentials, maxAge);
  }
}

function nginxConfig(
  origin: string,
  methods: string,
  headers: string,
  expose: string,
  credentials: boolean,
  maxAge: number,
  preflight: boolean,
): string {
  const lines = [
    "# Add these headers inside the location block that serves the API.",
    `add_header Access-Control-Allow-Origin ${quote(origin)} always;`,
    `add_header Access-Control-Allow-Methods ${quote(methods)} always;`,
  ];
  if (headers) lines.push(`add_header Access-Control-Allow-Headers ${quote(headers)} always;`);
  if (expose) lines.push(`add_header Access-Control-Expose-Headers ${quote(expose)} always;`);
  if (credentials) lines.push(`add_header Access-Control-Allow-Credentials "true" always;`);
  lines.push(`add_header Access-Control-Max-Age ${quote(String(maxAge))} always;`);
  if (preflight) {
    lines.push(
      "",
      "# Answer the preflight request and stop before it reaches the handler.",
      "if ($request_method = OPTIONS) {",
      `    add_header Access-Control-Allow-Origin ${quote(origin)} always;`,
      `    add_header Access-Control-Allow-Methods ${quote(methods)} always;`,
    );
    if (headers) lines.push(`    add_header Access-Control-Allow-Headers ${quote(headers)} always;`);
    lines.push(`    add_header Access-Control-Max-Age ${quote(String(maxAge))} always;`, "    return 204;", "}");
  }
  return lines.join("\n");
}

function apacheConfig(
  origin: string,
  methods: string,
  headers: string,
  expose: string,
  credentials: boolean,
  maxAge: number,
  preflight: boolean,
): string {
  const lines = ["<IfModule mod_headers.c>"];
  lines.push(`    Header always set Access-Control-Allow-Origin ${quote(origin)}`);
  lines.push(`    Header always set Access-Control-Allow-Methods ${quote(methods)}`);
  if (headers) lines.push(`    Header always set Access-Control-Allow-Headers ${quote(headers)}`);
  if (expose) lines.push(`    Header always set Access-Control-Expose-Headers ${quote(expose)}`);
  if (credentials) lines.push(`    Header always set Access-Control-Allow-Credentials "true"`);
  lines.push(`    Header always set Access-Control-Max-Age ${quote(String(maxAge))}`);
  lines.push("</IfModule>");
  if (preflight) {
    lines.push(
      "",
      "# Answer the preflight request before the application runs.",
      "<IfModule mod_headers.c>",
      "    SetEnvIf Request_Method OPTIONS CORS_DO_PREFLIGHT=1",
      "</IfModule>",
      "",
      "<IfModule mod_headers.c>",
      "    <If \"%{ENV:CORS_DO_PREFLIGHT}\" == \"1\">",
      `        Header always set Access-Control-Allow-Origin ${quote(origin)}`,
      `        Header always set Access-Control-Allow-Methods ${quote(methods)}`,
    );
    if (headers) lines.push(`        Header always set Access-Control-Allow-Headers ${quote(headers)}`);
    lines.push(`        Header always set Access-Control-Max-Age ${quote(String(maxAge))}`, "    </If>", "</IfModule>");
  }
  return lines.join("\n");
}

function cloudflareConfig(
  origin: string,
  methods: string,
  headers: string,
  expose: string,
  credentials: boolean,
  maxAge: number,
  preflight: boolean,
): string {
  const entries = [
    `  "Access-Control-Allow-Origin": ${quote(origin)},`,
    `  "Access-Control-Allow-Methods": ${quote(methods)},`,
  ];
  if (headers) entries.push(`  "Access-Control-Allow-Headers": ${quote(headers)},`);
  if (expose) entries.push(`  "Access-Control-Expose-Headers": ${quote(expose)},`);
  if (credentials) entries.push(`  "Access-Control-Allow-Credentials": "true",`);
  entries.push(`  "Access-Control-Max-Age": ${quote(String(maxAge))},`);
  const block = entries.join("\n");
  const preflightBlock = preflight
    ? [
        "    if (request.method === \"OPTIONS\") {",
        "      return new Response(null, { status: 204, headers: corsHeaders });",
        "    }",
        "",
      ].join("\n")
    : "";
  return [
    "const corsHeaders = {",
    block,
    "};",
    "",
    "export default {",
    "  async fetch(request, env, ctx) {",
    preflightBlock,
    "    const response = await fetch(request);",
    "    const headers = new Headers(response.headers);",
    "    for (const [key, value] of Object.entries(corsHeaders)) {",
    "      headers.set(key, value);",
    "    }",
    "    return new Response(response.body, { status: response.status, headers });",
    "  },",
    "};",
  ].join("\n");
}

function expressConfig(origin: string, options: CorsOptions): string {
  const methods = options.methods.map((method) => method.trim()).filter(Boolean);
  const headers = options.headers.map((header) => header.trim()).filter(Boolean);
  const expose = options.exposeHeaders.map((header) => header.trim()).filter(Boolean);
  return [
    'import cors from "cors";',
    "",
    "const allowedOrigin = " + quote(origin.trim() || "*") + ";",
    "",
    "app.use(",
    "  cors({",
    "    origin: allowedOrigin,",
    `    methods: ${JSON.stringify(methods)},`,
    `    allowedHeaders: ${JSON.stringify(headers)},`,
    `    exposedHeaders: ${JSON.stringify(expose)},`,
    `    credentials: ${options.credentials ? "true" : "false"},`,
    `    maxAge: ${Math.max(0, Math.round(options.maxAge))},`,
    "  }),",
    ");",
  ].join("\n");
}

function nextjsConfig(
  origin: string,
  methods: string,
  headers: string,
  expose: string,
  credentials: boolean,
  maxAge: number,
): string {
  const lines = [
    'import { NextResponse } from "next/server";',
    "",
    "export function middleware(request) {",
    "  const response = NextResponse.next();",
    `  response.headers.set("Access-Control-Allow-Origin", ${quote(origin)});`,
    `  response.headers.set("Access-Control-Allow-Methods", ${quote(methods)});`,
  ];
  if (headers) lines.push(`  response.headers.set("Access-Control-Allow-Headers", ${quote(headers)});`);
  if (expose) lines.push(`  response.headers.set("Access-Control-Expose-Headers", ${quote(expose)});`);
  if (credentials) lines.push('  response.headers.set("Access-Control-Allow-Credentials", "true");');
  lines.push(
    `  response.headers.set("Access-Control-Max-Age", ${quote(String(maxAge))});`,
    "  return response;",
    "}",
    "",
    "export const config = {",
    '  matcher: "/api/:path*",',
    "};",
  );
  return lines.join("\n");
}

/** A short summary of what the current configuration allows. */
export function corsSummary(options: CorsOptions): string {
  const origin = options.origin.trim() || "*";
  return `${isWildcard(origin) ? "Any origin" : origin} | ${headerList(options.methods) || "no methods"} | ${
    options.credentials ? "with credentials" : "without credentials"
  }`;
}
