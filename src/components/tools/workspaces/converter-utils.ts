/** Pure helpers shared by the converter workspace prototype. No I/O, no React. */

export type Unit = [string, number];

export const GROUPS: Record<string, Unit[]> = {
  Length: [["mm", 0.001], ["cm", 0.01], ["m", 1], ["km", 1000], ["in", 0.0254], ["ft", 0.3048], ["yd", 0.9144], ["mi", 1609.344]],
  Weight: [["mg", 0.000001], ["g", 0.001], ["kg", 1], ["t", 1000], ["oz", 0.028349523], ["lb", 0.45359237], ["st", 6.35029318]],
  Temperature: [["C", 1], ["F", 1], ["K", 1]],
  Area: [["mm2", 0.000001], ["cm2", 0.0001], ["m2", 1], ["km2", 1000000], ["ft2", 0.09290304], ["mi2", 2589988.11]],
  Speed: [["m/s", 1], ["km/h", 0.277778], ["mph", 0.44704], ["ft/s", 0.3048]],
  Volume: [["ml", 1], ["l", 1000], ["m3", 1000000], ["tsp", 4.92892], ["tbsp", 14.7868], ["cup", 236.588], ["fl oz", 29.5735]],
};

export const toC = (v: number, u: string) => (u === "F" ? ((v - 32) * 5) / 9 : u === "K" ? v - 273.15 : v);
export const fromC = (v: number, u: string) => (u === "F" ? (v * 9) / 5 + 32 : u === "K" ? v + 273.15 : v);

export const STORAGE: Record<string, Unit[]> = {
  binary: [["Bytes", 1], ["KiB", 1024], ["MiB", 1048576], ["GiB", 1073741824], ["TiB", 1099511627776], ["Bits", 0.125]],
  decimal: [["Bytes", 1], ["KB", 1000], ["MB", 1000000], ["GB", 1000000000], ["TB", 1000000000000], ["Bits", 0.125]],
};
export const VOLUME: Unit[] = [["tsp", 4.92892], ["tbsp", 14.78675], ["cup", 236.588], ["fl oz", 29.5735], ["ml", 1], ["l", 1000]];
export const WEIGHT: Unit[] = [["g", 1], ["kg", 1000], ["oz", 28.3495], ["lb", 453.592]];

export const UNIT_LABELS: Record<string, string> = {
  mm: "Millimeters (mm)", cm: "Centimeters (cm)", m: "Meters (m)", km: "Kilometers (km)",
  in: "Inches (in)", ft: "Feet (ft)", yd: "Yards (yd)", mi: "Miles (mi)",
  mg: "Milligrams (mg)", g: "Grams (g)", kg: "Kilograms (kg)", t: "Tonnes (t)",
  oz: "Ounces (oz)", lb: "Pounds (lb)", st: "Stones (st)",
  C: "Celsius (C)", F: "Fahrenheit (F)", K: "Kelvin (K)",
  mm2: "Square millimeters (mm²)", cm2: "Square centimeters (cm²)", m2: "Square meters (m²)",
  km2: "Square kilometers (km²)", ft2: "Square feet (ft²)", mi2: "Square miles (mi²)",
  "m/s": "Meters per second (m/s)", "km/h": "Kilometers per hour (km/h)",
  mph: "Miles per hour (mph)", "ft/s": "Feet per second (ft/s)",
  ml: "Milliliters (ml)", l: "Liters (l)", m3: "Cubic meters (m³)",
  tsp: "Teaspoons (tsp)", tbsp: "Tablespoons (tbsp)", cup: "Cups (cup)", "fl oz": "Fluid ounces (fl oz)",
  Bytes: "Bytes", KiB: "Kibibytes (KiB)", MiB: "Mebibytes (MiB)", GiB: "Gibibytes (GiB)",
  TiB: "Tebibytes (TiB)", Bits: "Bits", KB: "Kilobytes (KB)", MB: "Megabytes (MB)",
  GB: "Gigabytes (GB)", TB: "Terabytes (TB)",
};
export const COOK_LABELS: Record<string, string> = {
  tsp: "Teaspoons (tsp)", tbsp: "Tablespoon (tbsp)", cup: "Cup (US)", "fl oz": "Fluid ounces (fl oz)",
  ml: "Milliliters (ml)", l: "Liters (L)", g: "Grams (g)", kg: "Kilograms (kg)",
  oz: "Ounces (oz)", lb: "Pounds (lb)",
};
export const unitName = (u: string) => (UNIT_LABELS[u] || u).replace(/ \(.*\)$/, "");

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] as string);
export const fmt = (n: number, d = 4) => (Number.isFinite(n) ? String(Number(n.toFixed(d))) : "-");
export const num = (v: string) => {
  const n = parseFloat(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};

const UFRAC: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875 };
const FRACS: Array<[number, string]> = [[0.125, "⅛"], [0.25, "¼"], [1 / 3, "⅓"], [0.375, "⅜"], [0.5, "½"], [0.625, "⅝"], [2 / 3, "⅔"], [0.75, "¾"], [0.875, "⅞"]];
export function frac(n: number): string {
  if (!Number.isFinite(n)) return "-";
  const whole = Math.floor(n), rest = n - whole;
  let best = "", bd = Infinity;
  for (const [v, s] of FRACS) { const d = Math.abs(rest - v); if (d < bd) { bd = d; best = s; } }
  if (bd < 0.04) return (whole ? `${whole} ` : "") + best;
  return String(Number(n.toFixed(2)));
}
export function parseQty(t: string): { n: number; rest: string } | null {
  const s = t.trim();
  let m = s.match(/^(\d+)\s+(½|¼|¾|⅓|⅔|⅛|⅜|⅝|⅞)\b/);
  if (m) return { n: Number(m[1]) + UFRAC[m[2]], rest: s.slice(m[0].length).trim() };
  m = s.match(/^(½|¼|¾|⅓|⅔|⅛|⅜|⅝|⅞)\b/);
  if (m) return { n: UFRAC[m[1]], rest: s.slice(m[0].length).trim() };
  m = s.match(/^(\d+(?:[.,]\d+)?)/);
  if (m) return { n: parseFloat(m[1].replace(",", ".")), rest: s.slice(m[0].length).trim() };
  return null;
}

export function b64enc(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
}
export function b64dec(s: string): string {
  const bin = atob(String(s).trim());
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
export const decodeEnt = (s: string) => {
  const el = document.createElement("textarea");
  el.innerHTML = s;
  return el.value;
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

const mdInline = (s: string) =>
  esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, "<code>$1</code>").replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>');
export function mdToHtml(src: string, safe: boolean, gfm: boolean): string {
  const lines = String(src).split("\n");
  let h = "", list = false, code = false;
  for (const raw of lines) {
    const l = raw.trim();
    if (/^```/.test(l)) { h += code ? "</code></pre>" : "<pre><code>"; code = !code; continue; }
    if (code) { h += (safe ? esc(raw) : raw) + "\n"; continue; }
    if (!l) { if (list) { h += "</ul>"; list = false; } continue; }
    if (gfm) {
      const task = l.match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
      if (task) { if (!list) { h += "<ul>"; list = true; } h += `<li><input type="checkbox" ${task[1] !== " " ? "checked " : ""}disabled> ${mdInline(task[2])}</li>`; continue; }
    }
    const hd = l.match(/^(#{1,4})\s+(.*)$/);
    if (hd) { if (list) { h += "</ul>"; list = false; } h += `<h${hd[1].length}>${mdInline(hd[2])}</h${hd[1].length}>`; continue; }
    const li = l.match(/^[-*]\s+(.*)$/);
    if (li) { if (!list) { h += "<ul>"; list = true; } h += `<li>${mdInline(li[1])}</li>`; continue; }
    h += `<p>${mdInline(l)}</p>`;
  }
  if (list) h += "</ul>";
  if (code) h += "</code></pre>";
  return h;
}

function parseScalar(s: string): unknown {
  const v = String(s).trim().replace(/^["'](.*)["']$/, "$1");
  if (v === "true" || v === "True") return true;
  if (v === "false" || v === "False") return false;
  if (v === "null" || v === "~") return null;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
}
export function yamlToObj(src: string): Record<string, unknown> {
  const lines = String(src).split("\n").filter((l) => l.trim() && !l.trim().startsWith("#"));
  const root: Record<string, unknown> = {};
  const stack: Array<{ ind: number; val: Record<string, unknown> | unknown[] }> = [{ ind: -1, val: root }];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i++], ind = line.length - line.trimStart().length, t = line.trim();
    while (stack.length > 1 && ind <= stack[stack.length - 1].ind) stack.pop();
    const cur = stack[stack.length - 1].val;
    if (t.startsWith("- ")) { if (Array.isArray(cur)) cur.push(parseScalar(t.slice(2))); continue; }
    const idx = t.indexOf(":");
    if (idx < 0) continue;
    const key = t.slice(0, idx).trim().replace(/^["'](.*)["']$/, "$1"), rest = t.slice(idx + 1).trim();
    if (!rest) {
      const next = lines[i] || "";
      const child: Record<string, unknown> | unknown[] = next.trim().startsWith("- ") ? [] : {};
      (cur as Record<string, unknown>)[key] = child;
      stack.push({ ind, val: child });
    } else (cur as Record<string, unknown>)[key] = parseScalar(rest);
  }
  return root;
}
export function objToYaml(o: unknown, ind: number): string {
  const out: string[] = [];
  const walk = (v: unknown, n: number) => {
    const p = " ".repeat(n);
    if (Array.isArray(v)) {
      v.forEach((x) => { if (x && typeof x === "object") { out.push(p + "-"); walk(x, n + ind); } else out.push(p + "- " + String(x)); });
    } else if (v && typeof v === "object") {
      Object.keys(v as Record<string, unknown>).forEach((k) => {
        const x = (v as Record<string, unknown>)[k];
        if (x && typeof x === "object") { out.push(p + k + ":"); walk(x, n + ind); } else out.push(p + k + ": " + String(x));
      });
    } else out.push(p + String(v));
  };
  walk(o, 0);
  return out.join("\n");
}
export function xmlNode(node: Element, attrs: boolean): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  if (attrs) Array.from(node.attributes || []).forEach((a) => { o["@" + a.name] = a.value; });
  for (const child of Array.from(node.children || [])) {
    const simple = child.children.length === 0;
    const value = simple ? child.textContent.trim() : xmlNode(child, attrs);
    const key = child.tagName;
    if (Object.prototype.hasOwnProperty.call(o, key)) {
      if (!Array.isArray(o[key])) o[key] = [o[key]];
      (o[key] as unknown[]).push(value);
    } else o[key] = value;
  }
  return o;
}

export function toRoman(n: number): string {
  if (!Number.isFinite(n) || n < 1 || n > 3999 || Math.floor(n) !== n) return "";
  const map: Array<[number, string]> = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let left = n, out = "";
  for (const [v, s] of map) { while (left >= v) { out += s; left -= v; } }
  return out;
}
export function fromRoman(str: string): number | null {
  const s = String(str || "").trim().toUpperCase();
  if (!/^[MDCLXVI]+$/.test(s)) return null;
  const map: Record<string, number> = { M: 1000, D: 500, C: 100, L: 50, X: 10, V: 5, I: 1 };
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const cur = map[s[i]], next = map[s[i + 1]] || 0;
    total += cur < next ? -cur : cur;
  }
  return toRoman(total) === s ? total : null;
}

export type RGB = [number, number, number];
export function hexToRgb(h: string): RGB | null {
  let s = String(h).trim().replace("#", "");
  if (/^[0-9a-f]{3}$/i.test(s)) s = s.split("").map((x) => x + x).join("");
  if (!/^[0-9a-f]{6}$/i.test(s)) return null;
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}
export const rgbHex = (r: RGB) => "#" + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
export function rgbHsl([r, g, b]: RGB): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255, mx = Math.max(rn, gn, bn), mn = Math.min(rn, gn, bn), d = mx - mn;
  let h = 0;
  if (d) { if (mx === rn) h = ((gn - bn) / d) % 6; else if (mx === gn) h = (bn - rn) / d + 2; else h = (rn - gn) / d + 4; h = Math.round(h * 60); if (h < 0) h += 360; }
  const l = (mx + mn) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  return [h, Math.round(s * 100), Math.round(l * 100)];
}
export function hslRgb(h: number, s: number, l: number): RGB {
  s /= 100; l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}
export function rgbOklch([r, g, b]: RGB): [number, number, number] {
  const f = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  const lr = f(r), lg = f(g), lb = f(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [Math.round(L * 1000) / 10, Math.round(Math.sqrt(a * a + bb * bb) * 1000) / 1000, Math.round((Math.atan2(bb, a) * 180) / Math.PI)];
}
export function oklchRgb(L: number, C: number, H: number): RGB {
  const h = (H * Math.PI) / 180, a = C * Math.cos(h), b = C * Math.sin(h);
  const l = Math.pow(L / 100 + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m = Math.pow(L / 100 - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s = Math.pow(L / 100 - 0.0894841775 * a - 1.291485548 * b, 3);
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return lin.map((v) => { const x = Math.max(0, Math.min(1, v)); return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055); }) as RGB;
}
export function rgbCmyk([r, g, b]: RGB): [number, number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255, k = 1 - Math.max(rn, gn, bn);
  if (k >= 1) return [0, 0, 0, 100];
  return [Math.round(((1 - rn - k) / (1 - k)) * 100), Math.round(((1 - gn - k) / (1 - k)) * 100), Math.round(((1 - bn - k) / (1 - k)) * 100), Math.round(k * 100)];
}
export function cmykRgb(c: number, m: number, y: number, k: number): RGB {
  c /= 100; m /= 100; y /= 100; k /= 100;
  return [(1 - c) * (1 - k) * 255, (1 - m) * (1 - k) * 255, (1 - y) * (1 - k) * 255];
}
export function contrast(rgb: RGB): number {
  const lum = rgb.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
  const L = 0.2126 * lum[0] + 0.7152 * lum[1] + 0.0722 * lum[2];
  return 1.05 / (L + 0.05);
}
export const mix = (rgb: RGB, to: RGB, t: number): RGB => rgb.map((v, i) => v + (to[i] - v) * t) as RGB;
