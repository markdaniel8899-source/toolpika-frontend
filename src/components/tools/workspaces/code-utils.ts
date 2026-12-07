/** Pure helpers shared by the code workspace prototype. No React, no network. */

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] as string);
export const fmt = (n: number, d = 2) => (Number.isFinite(n) ? String(Number(n.toFixed(d))) : "-");
export const num = (v: string) => {
  const n = parseFloat(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};

export function downloadText(text: string, filename: string) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatHtml(s: string): string {
  let out = "", depth = 0;
  s.replace(/>\s*</g, ">\n<").split("\n").forEach((line) => {
    const t = line.trim();
    if (!t) return;
    if (/^<\//.test(t)) depth = Math.max(0, depth - 1);
    out += "  ".repeat(depth) + t + "\n";
    if (/^<[^/!?]/.test(t) && !/^<(input|br|img|hr|meta|link)\b/i.test(t) && !/\/>$/.test(t)) depth++;
  });
  return out.trim();
}

export function formatCss(s: string): string {
  let out = "", depth = 0;
  s.replace(/\s*([{};])\s*/g, "$1\n").split("\n").forEach((line) => {
    const t = line.trim();
    if (!t) return;
    if (t === "}") depth = Math.max(0, depth - 1);
    out += "  ".repeat(depth) + t + "\n";
    if (t.endsWith("{")) depth++;
  });
  return out.trim();
}

export function minify(s: string): string {
  return s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")
    .replace(/\s+/g, " ").replace(/\s*([{};:,=<>])\s*/g, "$1").trim();
}

export function formatSql(s: string): string {
  const kw = ["SELECT", "FROM", "WHERE", "AND", "OR", "GROUP BY", "ORDER BY", "HAVING", "LIMIT", "JOIN", "ON", "INSERT INTO", "VALUES", "UPDATE", "SET", "DELETE FROM"];
  let out = s.trim();
  kw.forEach((k) => { out = out.replace(new RegExp(`\\b${k}\\b`, "gi"), `\n${k.toUpperCase()}`); });
  return out.split("\n").map((x) => x.trim()).filter(Boolean).join("\n");
}

function tsType(v: unknown): string {
  if (v === null) return "null";
  if (Array.isArray(v)) return v.length ? `${tsType(v[0])}[]` : "unknown[]";
  if (typeof v === "object") return "Record<string, unknown>";
  return typeof v;
}
export function jsonToTs(obj: unknown, name = "Root"): string {
  const record = obj && typeof obj === "object" ? obj as Record<string, unknown> : {};
  let out = `export interface ${name} {\n`;
  Object.keys(record).forEach((k) => { out += `  ${k}: ${tsType(record[k])};\n`; });
  return out + "}";
}

export function jsonTree(v: unknown, key: string, depth = 0): string {
  const pad = "  ".repeat(depth);
  if (v && typeof v === "object") {
    const isArr = Array.isArray(v), keys = Object.keys(v as Record<string, unknown>);
    if (!depth) return keys.map((k) => jsonTree((v as Record<string, unknown>)[k], k, depth + 1)).join("\n");
    return `${pad}<details${depth < 3 ? " open" : ""}><summary>${esc(key || (isArr ? `[${keys.length}]` : `{${keys.length}}`))}</summary>\n${keys.map((k) => jsonTree((v as Record<string, unknown>)[k], k, depth + 1)).join("\n")}\n${pad}</details>`;
  }
  return `${pad}<div><span>${esc(key)}: </span><b>${esc(String(v))}</b></div>`;
}

export function highlightJson(text: string): string {
  return esc(text).replace(/"([^"\\]*(?:\\.[^"\\]*)*)"(\s*:)?/g, (all, content: string, colon: string | undefined) =>
    colon ? `<span class="hl-key">"${content}"</span>${colon}` : `<span class="hl-str">"${content}"</span>`)
    .replace(/\b(true|false|null)\b/g, '<span class="hl-key">$1</span>')
    .replace(/(:\s*)(-?\d+(?:\.\d+)?)/g, '$1<span class="hl-num">$2</span>');
}
