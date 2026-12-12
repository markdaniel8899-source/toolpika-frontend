import { readFile } from "node:fs/promises";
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

const locales = ["en", "ar", "de", "es", "fr", "hi", "it", "pt-BR", "ru", "tr"];

// ICU MessageFormat hazards: braces open a placeholder, "{" inside a quoted
// argument still needs a matching "}", and ">" terminates a rich-text tag.
function findIcuHazards(value) {
  const problems = [];
  let depth = 0;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char === "'") {
      // Skip a quoted literal ('' is an escaped quote).
      if (value[index + 1] === "'") {
        index += 1;
        continue;
      }
      const close = value.indexOf("'", index + 1);
      if (close === -1) break;
      index = close;
      continue;
    }
    if (char === "{") depth += 1;
    if (char === "}") {
      depth -= 1;
      if (depth < 0) {
        problems.push(`unbalanced } at ${index}`);
        depth = 0;
      }
    }
  }
  if (depth !== 0) problems.push(`${depth} unclosed {`);
  if (/[<>]/u.test(value)) problems.push("contains < or >");
  return problems;
}

function walk(value, path, out) {
  if (typeof value === "string") {
    out.push([path, value]);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, `${path}[${index}]`, out));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      walk(item, path ? `${path}.${key}` : key, out);
    }
  }
}

let failed = false;
for (const locale of locales) {
  const catalogue = JSON.parse(await readFile(join(messagesDir, `${locale}.json`), "utf8"));
  const issues = [];
  for (const slug of slugs) {
    const block = catalogue.tools?.[slug];
    if (!block) {
      issues.push(`${slug}: missing`);
      continue;
    }
    const strings = [];
    walk(block, "", strings);
    for (const [path, text] of strings) {
      const problems = findIcuHazards(text);
      if (problems.length) issues.push(`${slug}.${path}: ${problems.join(", ")}`);
    }
    // The contextual link must carry the slug placeholder exactly once.
    const contextual = block.page?.contextualLink ?? "";
    const count = (contextual.match(/%%TOOL%%/gu) ?? []).length;
    if (count !== 1) issues.push(`${slug}.page.contextualLink: %%TOOL%% count=${count}`);
  }
  if (issues.length) {
    failed = true;
    console.log(`BAD [${locale}]`);
    for (const issue of issues) console.log(`   ${issue}`);
  } else {
    console.log(`OK  [${locale}] no ICU hazards across ${slugs.length} tools`);
  }
}

console.log(failed ? "FAILED" : "ALL LOCALES ARE ICU-SAFE");
process.exit(failed ? 1 : 0);
