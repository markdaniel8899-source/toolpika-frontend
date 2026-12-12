#!/usr/bin/env node
/**
 * Checks that every registered tool has the English copy its pages read.
 *
 * next-intl renders the message path when a key is missing, so a tool whose
 * copy was never written shows "tools.pdf-merger.title" on its card and in
 * its page body. The build does not fail on that, which is why it has to be
 * checked explicitly.
 *
 * Run from frontend/: node scripts/verify-tool-content.mjs
 */

import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const messages = JSON.parse(await readFile(resolve(root, "messages", "en.json"), "utf8"));
const registry = await readFile(resolve(root, "src", "lib", "tools", "registry.ts"), "utf8");
const content = await readFile(resolve(root, "src", "lib", "tools", "tool-content.ts"), "utf8");

/** Every tool the registry can route to. */
const slugs = [...registry.matchAll(/^\s+slug:\s*"([^"]+)"/gmu)].map((match) => match[1]);

/** The tools that render the long editorial page. */
const fullContent = extractSet(content, "WITH_FULL_CONTENT");
const searchIntents = extractSet(content, "WITH_SEARCH_INTENTS");
const sectionPlans = extractObject(content, "SECTION_PLANS");

const DEFAULT_PLAN = [
  "definition",
  "steps",
  "example",
  "facts",
  "useCases",
  "mistakes",
  "faq",
];

/** Page keys every long-form tool reads, regardless of its section plan. */
const BASE_PAGE_KEYS = [
  "byline",
  "directAnswer",
  "aboutTitle",
  "contextualLink",
  "whatIsTitle",
  "whatIs",
  "faqTitle",
  "faqs",
  "trustTitle",
  "trustBody",
];

const PLAN_KEYS = {
  steps: ["howToTitle", "howTo"],
  guidance: ["guidanceTitle", "guidance"],
  example: ["exampleTitle", "exampleLabel", "exampleInput", "exampleOutput", "exampleNote"],
  facts: ["featuresTitle", "features"],
  useCases: ["useCasesTitle", "useCases"],
  mistakes: ["mistakesTitle", "mistakes", "limitsTitle", "limits"],
  faq: [],
  definition: [],
};

/** Read a `new Set([...])` literal out of a TypeScript source file. */
function extractSet(source, name) {
  const start = source.indexOf(`const ${name} = new Set([`);
  if (start < 0) return new Set();
  const open = source.indexOf("[", start);
  const close = source.indexOf("]);", open);
  const body = source.slice(open + 1, close);
  return new Set(
    [...body.matchAll(/"([^"]+)"/gu)].map((match) => match[1]),
  );
}

/** Read a plain object literal out of a TypeScript source file. */
function extractObject(source, name) {
  const marker = `const ${name}`;
  const start = source.indexOf(marker);
  if (start < 0) return {};
  const open = source.indexOf("{", start);
  const close = source.indexOf("\n};", open);
  const body = source.slice(open, close + 2);
  // The literal is plain data, so it can be evaluated safely.
  return new Function(`return ${body};`)();
}

const problems = [];
const missing = (path) => {
  const parts = path.split(".");
  let node = messages;
  for (const part of parts) {
    if (!node || typeof node !== "object") return true;
    node = node[part];
  }
  return node === undefined || node === null || node === "";
};

for (const slug of slugs) {
  // The card reads the title and the short description.
  for (const key of ["title", "shortDesc"]) {
    if (missing(`tools.${slug}.${key}`)) {
      problems.push(`tools.${slug}.${key} is missing`);
    }
  }
  // The page head reads the SEO pair.
  for (const key of ["title", "description"]) {
    if (missing(`tools.${slug}.seo.${key}`)) {
      problems.push(`tools.${slug}.seo.${key} is missing`);
    }
  }

  if (!fullContent.has(slug)) continue;

  const plan = sectionPlans[slug] ?? DEFAULT_PLAN;
  const pageKeys = [...BASE_PAGE_KEYS];
  for (const kind of plan) {
    pageKeys.push(...(PLAN_KEYS[kind] ?? []));
  }
  if (searchIntents.has(slug)) pageKeys.push("searchIntents");

  for (const key of pageKeys) {
    if (missing(`tools.${slug}.page.${key}`)) {
      problems.push(`tools.${slug}.page.${key} is missing`);
    }
  }
}

if (problems.length > 0) {
  console.error(`FAIL: ${problems.length} missing message(s)`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

console.log(
  `OK: ${slugs.length} tools, ${fullContent.size} with a long page — all copy present`,
);
