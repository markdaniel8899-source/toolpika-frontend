#!/usr/bin/env node
/** Merge the four hand-written content parts into Toolpika's app data. */
import { readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const partsDir = join(root, "content-parts");
const messagesDir = join(root, "messages");
const toolsDir = join(root, "src", "lib", "tools");

const parts = await Promise.all(
  [1, 2, 3, 4].map(async (index) => JSON.parse(await readFile(join(partsDir, `part${index}.json`), "utf8"))),
);
const messages = Object.assign({}, ...parts.map((part) => part.messages));
const references = Object.assign({}, ...parts.map((part) => part.reference));
const slugs = Object.keys(messages);

/* 1. English + locale message catalogues (English fallback until translated). */
const localeFiles = (await readdir(messagesDir)).filter(
  (file) => file.endsWith(".json") && file !== "admin.json",
);
for (const file of localeFiles) {
  const path = join(messagesDir, file);
  const data = JSON.parse(await readFile(path, "utf8"));
  data.tools = { ...(data.tools ?? {}), ...messages };
  await writeFile(path, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

/* 2. Reference content (Quick Answer / comparison table / FAQs). */
const referencePath = join(toolsDir, "reference-content.ts");
let referenceSource = await readFile(referencePath, "utf8");
const referenceLines = slugs.map((slug) => {
  if (referenceSource.includes(`${JSON.stringify(slug)}: {`)) return null;
  const entry = references[slug];
  return `  ${JSON.stringify(slug)}: {\n` +
    `    question: ${JSON.stringify(entry.question)},\n` +
    `    quickAnswer: ${JSON.stringify(entry.quickAnswer)},\n` +
    `    facts: ${JSON.stringify(entry.facts)},\n` +
    `    faqs: ${JSON.stringify(entry.faqs)},\n` +
    `  },`;
}).filter(Boolean);
const endOfReference = referenceSource.lastIndexOf("\n};");
referenceSource = `${referenceSource.slice(0, endOfReference)}\n${referenceLines.join("\n")}${referenceSource.slice(endOfReference)}`;
await writeFile(referencePath, referenceSource, "utf8");

/* 3. Content allowlist + per-tool section plans (varied on purpose). */
const plans = {
  "image-watermark": ["definition", "steps", "guidance", "facts", "useCases", "mistakes", "faq"],
  "image-blur-redact": ["definition", "facts", "steps", "useCases", "mistakes", "faq"],
  "photo-filters": ["definition", "steps", "example", "facts", "useCases", "faq"],
  "image-rotate-flip": ["definition", "facts", "steps", "guidance", "mistakes", "faq"],
  "image-collage-maker": ["definition", "steps", "facts", "useCases", "faq"],
  "meme-generator": ["definition", "example", "steps", "facts", "useCases", "faq"],
  "favicon-generator": ["definition", "facts", "steps", "guidance", "useCases", "faq"],
  "svg-to-png": ["definition", "steps", "example", "facts", "mistakes", "faq"],
  "svg-to-jpg": ["definition", "facts", "steps", "useCases", "mistakes", "faq"],
  "svg-to-webp": ["definition", "guidance", "facts", "steps", "example", "faq"],
  "heic-to-jpg": ["definition", "steps", "facts", "useCases", "mistakes", "faq"],
  "heic-to-png": ["definition", "facts", "guidance", "steps", "example", "faq"],
  "image-upscaler": ["definition", "steps", "guidance", "facts", "useCases", "faq"],
  "image-frame-mockup": ["definition", "useCases", "steps", "facts", "mistakes", "faq"],
  "image-grid-splitter": ["definition", "example", "steps", "facts", "useCases", "faq"],
  "image-metadata-viewer": ["definition", "facts", "steps", "guidance", "example", "faq"],
  "placeholder-image-generator": ["definition", "example", "facts", "useCases", "steps", "faq"],
  "grayscale-duotone": ["definition", "steps", "guidance", "facts", "useCases", "faq"],
  "gif-frame-extractor": ["definition", "steps", "example", "facts", "useCases", "mistakes", "faq"],
};

const contentPath = join(toolsDir, "tool-content.ts");
let contentSource = await readFile(contentPath, "utf8");
const freshSlugs = slugs.filter((slug) => !contentSource.includes(`  ${JSON.stringify(slug)},`));
const allowlist = freshSlugs.map((slug) => `  ${JSON.stringify(slug)},`).join("\n");
const allowlistMarker = '  "timezone-converter",\n]);';
if (allowlist && !contentSource.includes(allowlistMarker)) throw new Error("WITH_FULL_CONTENT marker not found");
if (allowlist) contentSource = contentSource.replace(allowlistMarker, `  "timezone-converter",\n${allowlist}\n]);`);
const newPlanSlugs = slugs.filter((slug) => !contentSource.includes(`  ${JSON.stringify(slug)}: [`));
const planLines = newPlanSlugs.map((slug) => `  ${JSON.stringify(slug)}: ${JSON.stringify(plans[slug])},`).join("\n");
const planMarker = '  "timezone-converter": ["definition", "useCases", "steps", "guidance", "example", "faq"],\n};';
if (planLines && !contentSource.includes(planMarker)) throw new Error("SECTION_PLANS marker not found");
if (planLines) contentSource = contentSource.replace(planMarker, `${planMarker.slice(0, -2)}\n${planLines}\n};`);
await writeFile(contentPath, contentSource, "utf8");

/* 4. Related tools (mutual edges) and contextual %%TOOL%% links. */
const related = {
  "image-watermark": ["image-blur-redact", "meme-generator", "photo-filters", "image-compressor", "exif-metadata-remover"],
  "image-blur-redact": ["image-watermark", "exif-metadata-remover", "photo-filters", "image-cropper"],
  "photo-filters": ["grayscale-duotone", "image-color-picker", "image-upscaler", "image-watermark", "image-format-converter"],
  "image-rotate-flip": ["image-cropper", "image-resizer", "aspect-ratio-calculator", "image-upscaler"],
  "image-collage-maker": ["image-grid-splitter", "image-frame-mockup", "image-resizer", "placeholder-image-generator"],
  "meme-generator": ["image-watermark", "photo-filters", "image-frame-mockup", "image-cropper"],
  "favicon-generator": ["svg-to-png", "svg-to-webp", "image-resizer", "image-format-converter"],
  "svg-to-png": ["svg-to-jpg", "svg-to-webp", "favicon-generator", "image-format-converter"],
  "svg-to-jpg": ["svg-to-png", "svg-to-webp", "image-compressor"],
  "svg-to-webp": ["svg-to-png", "svg-to-jpg", "favicon-generator", "image-format-converter"],
  "heic-to-jpg": ["heic-to-png", "image-format-converter", "image-compressor"],
  "heic-to-png": ["heic-to-jpg", "image-format-converter", "image-resizer"],
  "image-upscaler": ["image-resizer", "photo-filters", "image-compressor"],
  "image-frame-mockup": ["image-collage-maker", "image-grid-splitter", "image-resizer"],
  "image-grid-splitter": ["image-cropper", "image-collage-maker", "image-resizer"],
  "image-metadata-viewer": ["exif-metadata-remover", "ppi-calculator", "image-format-converter"],
  "placeholder-image-generator": ["image-collage-maker", "favicon-generator", "color-converter"],
  "grayscale-duotone": ["photo-filters", "image-color-picker", "image-format-converter"],
  "gif-frame-extractor": ["image-format-converter", "image-resizer", "image-grid-splitter"],
};
const contextual = {
  "image-watermark": "word-counter",
  "image-blur-redact": "exif-metadata-remover",
  "photo-filters": "image-color-picker",
  "image-rotate-flip": "aspect-ratio-calculator",
  "image-collage-maker": "image-resizer",
  "meme-generator": "image-watermark",
  "favicon-generator": "svg-to-png",
  "svg-to-png": "svg-to-webp",
  "svg-to-jpg": "svg-to-png",
  "svg-to-webp": "favicon-generator",
  "heic-to-jpg": "image-format-converter",
  "heic-to-png": "heic-to-jpg",
  "image-upscaler": "image-resizer",
  "image-frame-mockup": "image-collage-maker",
  "image-grid-splitter": "image-cropper",
  "image-metadata-viewer": "exif-metadata-remover",
  "placeholder-image-generator": "image-collage-maker",
  "grayscale-duotone": "photo-filters",
  "gif-frame-extractor": "image-format-converter",
};
const pagePath = join(root, "src", "app", "[locale]", "tools", "[slug]", "page.tsx");
let pageSource = await readFile(pagePath, "utf8");
const newRelated = slugs.filter((slug) => !pageSource.includes(`  ${JSON.stringify(slug)}: [`));
const relatedLines = newRelated.map((slug) => `  ${JSON.stringify(slug)}: ${JSON.stringify(related[slug])},`).join("\n");
const relatedMarker = '  "timezone-converter": ["date-countdown-calculator","age-calculator","pomodoro-timer"],\n};';
if (relatedLines && !pageSource.includes(relatedMarker)) throw new Error("CURATED_RELATED marker not found");
if (relatedLines) {
  pageSource = pageSource.replace(
    relatedMarker,
    `${relatedMarker.slice(0, -2)}\n${relatedLines}\n};`,
  );
}
const newContextual = slugs.filter((slug) => !pageSource.includes(`  ${JSON.stringify(slug)}: "${contextual[slug]}",`));
const contextualLines = newContextual.map((slug) => `  ${JSON.stringify(slug)}: ${JSON.stringify(contextual[slug])},`).join("\n");
const contextualMarker = '  "timezone-converter": "date-countdown-calculator",\n};';
if (contextualLines && !pageSource.includes(contextualMarker)) throw new Error("CONTEXTUAL_TOOL marker not found");
if (contextualLines) {
  pageSource = pageSource.replace(
    contextualMarker,
    `${contextualMarker.slice(0, -2)}\n${contextualLines}\n};`,
  );
}
await writeFile(pagePath, pageSource, "utf8");

console.log(`Integrated ${slugs.length} tools into ${localeFiles.length} locales, reference content, section plans and related links.`);
