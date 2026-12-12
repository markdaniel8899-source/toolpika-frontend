import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const en = JSON.parse(await readFile(join(root, "messages/en.json"), "utf8"));

const slugs = [
  "image-watermark", "image-blur-redact", "photo-filters", "image-rotate-flip",
  "image-collage-maker", "meme-generator", "favicon-generator", "svg-to-png",
  "svg-to-jpg", "svg-to-webp", "heic-to-jpg", "heic-to-png", "image-upscaler",
  "image-frame-mockup", "image-grid-splitter", "image-metadata-viewer",
  "placeholder-image-generator", "grayscale-duotone", "gif-frame-extractor",
];

const referenceSource = await readFile(join(root, "src/lib/tools/reference-content.ts"), "utf8");

const lines = (value) => String(value ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
const pairs = (value) => lines(value).map((line) => {
  const split = line.indexOf("::");
  return split < 0 ? { title: line, body: "" } : { title: line.slice(0, split).trim(), body: line.slice(split + 2).trim() };
});

const PLANS = {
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
  "heic-to-png": ["definition", "steps", "guidance", "facts", "example", "faq"],
  "image-upscaler": ["definition", "steps", "guidance", "facts", "useCases", "faq"],
  "image-frame-mockup": ["definition", "useCases", "steps", "facts", "mistakes", "faq"],
  "image-grid-splitter": ["definition", "example", "steps", "facts", "useCases", "faq"],
  "image-metadata-viewer": ["definition", "facts", "steps", "guidance", "example", "faq"],
  "placeholder-image-generator": ["definition", "example", "facts", "useCases", "steps", "faq"],
  "grayscale-duotone": ["definition", "steps", "guidance", "facts", "useCases", "faq"],
  "gif-frame-extractor": ["definition", "steps", "example", "facts", "useCases", "mistakes", "faq"],
};

let failed = false;

for (const slug of slugs) {
  const page = en.tools?.[slug]?.page;
  if (!page) {
    failed = true;
    console.log(`[${slug}] MISSING page block`);
    continue;
  }
  const plan = PLANS[slug] ?? [];
  // Map each message key to the section kind that pulls it in.
  const KEY_SECTION = {
    howTo: "steps",
    guidance: "guidance",
    exampleInput: "example",
    features: "facts",
    useCases: "useCases",
    mistakes: "mistakes",
    limits: "mistakes",
  };
  const needs = (key) => plan.includes(KEY_SECTION[key] ?? "faq");
  const text = (key) => (needs(key) ? String(page[key] ?? "") : "");

  const whatIs = String(page.whatIs ?? "").split(/\n\s*\n/u).map((part) => part.trim()).filter(Boolean);
  const guidance = text("guidance").split(/\n\s*\n/u).map((part) => part.trim()).filter(Boolean);
  const howTo = lines(text("howTo"));
  const features = pairs(text("features"));
  const useCases = pairs(text("useCases"));
  const mistakes = pairs(text("mistakes"));
  const limits = lines(text("limits"));
  const faqs = pairs(text("faqs"));
  const example = needs("exampleInput")
    ? [page.exampleInput, page.exampleOutput, page.exampleNote].join(" ")
    : "";

  const bodyWords = [
    ...whatIs, ...guidance, ...howTo, ...features.flatMap((p) => [p.title, p.body]),
    ...useCases.flatMap((p) => [p.title, p.body]), ...mistakes.flatMap((p) => [p.title, p.body]),
    ...limits, ...faqs.flatMap((p) => [p.title, p.body]), example,
    page.directAnswer ?? "", page.trustBody ?? "",
  ].join(" ").split(/\s+/u).filter(Boolean).length;

  const hasContextual = typeof page.contextualLink === "string" && page.contextualLink.includes("%%TOOL%%");
  const contextualCount = (page.contextualLink?.match(/%%TOOL%%/gu) ?? []).length;
  const hasQuickAnswer = new RegExp(`"${slug}"\\s*:\\s*\\{[^}]*quickAnswer`, "su").test(referenceSource);
  const braces = /[{}]/.test(JSON.stringify(page)) && /(^|[^\\])[{}]/u.test(
    [page.whatIs, page.guidance, page.exampleInput, page.exampleOutput].join(" "),
  );

  const problems = [];
  if (bodyWords < 650) problems.push(`words=${bodyWords}<650`);
  if (bodyWords > 1400) problems.push(`words=${bodyWords}>1400`);
  if (faqs.length !== 5) problems.push(`faqs=${faqs.length}`);
  if (features.length < 3) problems.push(`features=${features.length}`);
  if (needs("useCases") && useCases.length < 3) problems.push(`useCases=${useCases.length}`);
  if (needs("mistakes") && mistakes.length < 3) problems.push(`mistakes=${mistakes.length}`);
  if (!hasContextual || contextualCount !== 1) problems.push(`contextualLink(${contextualCount})`);
  if (!hasQuickAnswer) problems.push("noQuickAnswer");
  if (braces) problems.push("rawBraces");

  if (problems.length) failed = true;
  console.log(
    `${problems.length ? "BAD " : "OK  "}${slug.padEnd(28)} words=${String(bodyWords).padEnd(5)} faq=${faqs.length} feat=${features.length} use=${useCases.length} mis=${mistakes.length}${problems.length ? "  -> " + problems.join(", ") : ""}`,
  );
}

console.log(failed ? "FAILED" : "ALL 19 TOOLS HAVE RICH, VALID CONTENT");
process.exit(failed ? 1 : 0);
