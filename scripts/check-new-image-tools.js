import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const messagesDir = join(root, "messages");
const slugs = [
  "image-watermark", "image-blur-redact", "photo-filters", "image-rotate-flip",
  "image-collage-maker", "meme-generator", "favicon-generator", "svg-to-png",
  "svg-to-jpg", "svg-to-webp", "heic-to-jpg", "heic-to-png", "image-upscaler",
  "image-frame-mockup", "image-grid-splitter", "image-metadata-viewer",
  "placeholder-image-generator", "grayscale-duotone", "gif-frame-extractor",
];

function flatten(object, prefix = "") {
  const result = {};
  for (const [key, value] of Object.entries(object)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(result, flatten(value, path));
    } else {
      result[path] = value;
    }
  }
  return result;
}

const files = (await readdir(messagesDir)).filter((file) => file.endsWith(".json") && file !== "admin.json");
const en = flatten(JSON.parse(await readFile(join(messagesDir, "en.json"), "utf8")));
const enKeys = Object.keys(en).filter((key) => slugs.some((slug) => key.startsWith(`tools.${slug}.`))).sort();
let failed = false;
for (const file of files) {
  const locale = file.replace(/\.json$/u, "");
  const flat = flatten(JSON.parse(await readFile(join(messagesDir, file), "utf8")));
  const missing = enKeys.filter((key) => !(key in flat));
  const extra = Object.keys(flat).filter((key) => slugs.some((slug) => key.startsWith(`tools.${slug}.`)) && !enKeys.includes(key));
  if (missing.length || extra.length) {
    failed = true;
    console.log(`[${locale}] MISMATCH missing=${missing.length} extra=${extra.length}`);
    if (missing.length) console.log(`  missing: ${missing.slice(0, 5).join(", ")}`);
  } else {
    console.log(`[${locale}] new image tools OK (${enKeys.length} keys)`);
  }
}
console.log(failed ? "FAILED" : "ALL LOCALES CONSISTENT FOR THE 19 NEW TOOLS");
process.exit(failed ? 1 : 0);
