import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const slugs = [
  "image-watermark", "image-blur-redact", "photo-filters", "image-rotate-flip",
  "image-collage-maker", "meme-generator", "favicon-generator", "svg-to-png",
  "svg-to-jpg", "svg-to-webp", "heic-to-jpg", "heic-to-png", "image-upscaler",
  "image-frame-mockup", "image-grid-splitter", "image-metadata-viewer",
  "placeholder-image-generator", "grayscale-duotone", "gif-frame-extractor",
];

const read = (relative) => readFile(join(root, relative), "utf8");

const registry = await read("src/lib/tools/registry.ts");
const workspace = await read("src/components/tools/tool-workspace.tsx");
const content = await read("src/lib/tools/tool-content.ts");
const reference = await read("src/lib/tools/reference-content.ts");
const ribbon = await read("src/lib/tools/tool-ribbon-lines.ts");
const page = await read("src/app/[locale]/tools/[slug]/page.tsx");
const icon = await read("src/components/tools/tool-icon.tsx");
const en = JSON.parse(await read("messages/en.json"));

let failed = false;
const check = (label, source, makePattern) => {
  const missing = slugs.filter((slug) => !makePattern(slug).test(source));
  if (missing.length) {
    failed = true;
    console.log(`[${label}] MISSING: ${missing.join(", ")}`);
  } else {
    console.log(`[${label}] OK (${slugs.length})`);
  }
};

const slugLiteral = (slug) => new RegExp(`["'\`]${slug}["'\`]`);
const slugWord = (slug) => new RegExp(`\\b${slug}\\b`);

check("registry.ts", registry, slugLiteral);
check("tool-workspace.tsx (import map)", workspace, slugLiteral);
check("tool-content.ts", content, slugWord);
check("reference-content.ts", reference, slugWord);
check("tool-ribbon-lines.ts", ribbon, slugWord);
check("page.tsx (related/contextual)", page, slugWord);

const iconNames = new Set(
  [...icon.matchAll(/^\s{2}([A-Z][A-Za-z0-9]+),$/gmu)].map((match) => match[1]),
);
const registryIcons = [...registry.matchAll(/icon: "([A-Za-z0-9]+)"/gu)].map((match) => match[1]);
const missingIcons = registryIcons.filter((name) => !iconNames.has(name));
if (missingIcons.length) {
  failed = true;
  console.log(`[tool-icon.tsx] MISSING ICONS: ${[...new Set(missingIcons)].join(", ")}`);
} else {
  console.log("[tool-icon.tsx] OK");
}

const missingMessages = slugs.filter((slug) => !en.tools?.[slug]);
if (missingMessages.length) {
  failed = true;
  console.log(`[messages/en.json] MISSING: ${missingMessages.join(", ")}`);
} else {
  console.log("[messages/en.json] OK");
}

console.log(failed ? "FAILED" : "ALL 19 IMAGE TOOLS ARE FULLY WIRED");
process.exit(failed ? 1 : 0);
