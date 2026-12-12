#!/usr/bin/env node
/**
 * Verify the PDF editorial copy.
 *
 * The PDF tools used to share one template, which made every card and every
 * page read the same. This checks the three things that have to hold:
 *
 *   1. every PDF tool has the full page block its section plan asks for
 *   2. no two PDF tools share the same headline, answer or body copy
 *   3. every PDF tool has a reference entry with its own quick answer
 *
 * Run from frontend/: node scripts/verify-pdf-content.mjs
 */

import fs from "node:fs";

const SLUGS = [
  "pdf-merger", "pdf-splitter", "pdf-compressor", "pdf-to-jpg", "pdf-to-png",
  "jpg-to-pdf", "pdf-rotate-pages", "pdf-delete-reorder", "pdf-watermark",
  "pdf-page-numbers", "pdf-protect-password", "pdf-unlock",
  "pdf-metadata-editor", "pdf-text-extractor",
];

const PAGE_KEYS = [
  "byline", "directAnswer", "aboutTitle", "contextualLink", "whatIsTitle",
  "whatIs", "howToTitle", "howTo", "guidanceTitle", "guidance",
  "featuresTitle", "features", "useCasesTitle", "useCases", "mistakesTitle",
  "mistakes", "limitsTitle", "limits", "faqTitle", "faqs", "trustTitle",
  "trustBody", "searchIntents",
];

const EXAMPLE_KEYS = ["exampleTitle", "exampleLabel", "exampleInput", "exampleOutput", "exampleNote"];
const WITH_EXAMPLE = new Set([
  "pdf-to-jpg", "pdf-to-png", "jpg-to-pdf", "pdf-text-extractor",
]);

const messages = JSON.parse(fs.readFileSync("messages/en.json", "utf8"));
const reference = fs.readFileSync("src/lib/tools/reference-content.ts", "utf8");

let problems = 0;

/** 1. Every page block is complete. */
for (const slug of SLUGS) {
  const page = messages.tools?.[slug]?.page;
  if (!page) {
    console.log(`MISSING page for ${slug}`);
    problems += 1;
    continue;
  }
  const required = [...PAGE_KEYS];
  if (WITH_EXAMPLE.has(slug)) required.push(...EXAMPLE_KEYS);
  for (const key of required) {
    const value = page[key];
    if (typeof value !== "string" || value.trim() === "") {
      console.log(`EMPTY ${slug}.page.${key}`);
      problems += 1;
    }
  }
  // The contextual link is split around the token later, so it has to appear
  // exactly once.
  const token = (page.contextualLink?.match(/%%TOOL%%/gu) ?? []).length;
  if (token !== 1) {
    console.log(`TOKEN ${slug}.page.contextualLink: %%TOOL%% count=${token}`);
    problems += 1;
  }
  // The card reads the title and the short description.
  for (const key of ["title", "shortDesc"]) {
    if (!messages.tools?.[slug]?.[key]) {
      console.log(`EMPTY tools.${slug}.${key}`);
      problems += 1;
    }
  }
  for (const key of ["title", "description"]) {
    if (!messages.tools?.[slug]?.seo?.[key]) {
      console.log(`EMPTY tools.${slug}.seo.${key}`);
      problems += 1;
    }
  }
}

/** 2. No two tools share the same copy. */
for (const key of ["title", "shortDesc"]) {
  const seen = new Map();
  for (const slug of SLUGS) {
    const value = messages.tools?.[slug]?.[key];
    if (!value) continue;
    const owner = seen.get(value);
    if (owner) {
      console.log(`DUPLICATE ${key}: ${owner} and ${slug} share the same text`);
      problems += 1;
    } else {
      seen.set(value, slug);
    }
  }
}
for (const key of ["directAnswer", "whatIs", "howTo", "guidance", "features"]) {
  const seen = new Map();
  for (const slug of SLUGS) {
    const value = messages.tools?.[slug]?.page?.[key];
    if (!value) continue;
    const owner = seen.get(value);
    if (owner) {
      console.log(`DUPLICATE page.${key}: ${owner} and ${slug} share the same text`);
      problems += 1;
    } else {
      seen.set(value, slug);
    }
  }
}

/** 3. Every tool has its own reference entry. */
const quickAnswers = new Map();
for (const slug of SLUGS) {
  if (!reference.includes(`"${slug}": {`)) {
    console.log(`MISSING reference for ${slug}`);
    problems += 1;
    continue;
  }
  const start = reference.indexOf(`"${slug}": {`);
  const slice = reference.slice(start, start + 1200);
  const quick = /quickAnswer:\s*"((?:[^"\\]|\\.)*)"/u.exec(slice)?.[1];
  if (!quick) {
    console.log(`MISSING quickAnswer for ${slug}`);
    problems += 1;
    continue;
  }
  const owner = quickAnswers.get(quick);
  if (owner) {
    console.log(`DUPLICATE quickAnswer: ${owner} and ${slug}`);
    problems += 1;
  } else {
    quickAnswers.set(quick, slug);
  }
}

console.log(
  problems === 0
    ? `OK: ${SLUGS.length} PDF tools, complete and distinct`
    : `${problems} problem(s)`,
);
process.exit(problems === 0 ? 0 : 1);
