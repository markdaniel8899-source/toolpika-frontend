import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const source = await readFile(join(root, "src/lib/tools/reference-content.ts"), "utf8");

const slugs = [
  "image-watermark", "image-blur-redact", "photo-filters", "image-rotate-flip",
  "image-collage-maker", "meme-generator", "favicon-generator", "svg-to-png",
  "svg-to-jpg", "svg-to-webp", "heic-to-jpg", "heic-to-png", "image-upscaler",
  "image-frame-mockup", "image-grid-splitter", "image-metadata-viewer",
  "placeholder-image-generator", "grayscale-duotone", "gif-frame-extractor",
];

let failed = false;
for (const slug of slugs) {
  const start = source.indexOf(`  ${JSON.stringify(slug)}: {`);
  if (start < 0) {
    failed = true;
    console.log(`${slug.padEnd(28)} MISSING`);
    continue;
  }
  const end = source.indexOf("\n  },", start);
  const block = source.slice(start, end);
  const hasTable = block.includes('"kind":"table"');
  const head = block.match(/"head":\[(.*?)\]/u)?.[1] ?? "";
  const headColumns = (head.match(/"/gu) ?? []).length / 2;
  const rows = (block.match(/\["/gu) ?? []).length;
  const faqCount = (block.match(/\{"question":/gu) ?? []).length;
  const quick = block.match(/quickAnswer: "(.*?)",\n/u)?.[1] ?? "";
  const quickWords = quick.split(/\s+/u).filter(Boolean).length;
  const problems = [];
  if (!hasTable) problems.push("noComparisonTable");
  if (hasTable && headColumns !== 2) problems.push(`headColumns=${headColumns}`);
  if (faqCount < 3) problems.push(`faqs=${faqCount}`);
  if (quickWords < 25) problems.push(`quickWords=${quickWords}`);
  if (problems.length) failed = true;
  console.log(
    `${problems.length ? "BAD " : "OK  "}${slug.padEnd(28)} table=${hasTable ? "Y" : "n"} rows=${rows} faqs=${faqCount} quickWords=${quickWords}${problems.length ? " -> " + problems.join(", ") : ""}`,
  );
}
console.log(failed ? "FAILED" : "ALL 19 REFERENCE ENTRIES HAVE QUICK ANSWER + COMPARISON TABLE + FAQS");
process.exit(failed ? 1 : 0);
