#!/usr/bin/env node
/**
 * Compile every PDF message with intl-messageformat.
 *
 * next-intl only parses a message when it is rendered, so a broken ICU
 * expression in the PDF copy stays invisible until somebody opens the tool.
 * Compiling the catalogue up front turns that into a build-time failure.
 *
 * Run from frontend/: node scripts/check-pdf-icu.mjs
 */

import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const IntlMessageFormat = require("intl-messageformat").default;

const SLUGS = [
  "pdf-merger", "pdf-splitter", "pdf-compressor", "pdf-to-jpg", "pdf-to-png",
  "jpg-to-pdf", "pdf-rotate-pages", "pdf-delete-reorder", "pdf-watermark",
  "pdf-page-numbers", "pdf-protect-password", "pdf-unlock",
  "pdf-metadata-editor", "pdf-text-extractor",
];

const messages = JSON.parse(fs.readFileSync("messages/en.json", "utf8"));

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

const catalogue = [];
walk({ pdf: messages.toolUi?.pdf }, "toolUi.pdf", catalogue);
for (const slug of SLUGS) {
  walk(messages.tools?.[slug]?.ui, `tools.${slug}.ui`, catalogue);
}

let problems = 0;
for (const [path, text] of catalogue) {
  try {
    // The example blocks contain literal JSON braces, which ICU reads as
    // arguments. They are read raw at render time for the same reason.
    if (path.endsWith(".exampleInput") || path.endsWith(".exampleOutput")) continue;
    new IntlMessageFormat(text);
  } catch (error) {
    console.log(`BAD ${path}: ${error.message}`);
    problems += 1;
  }
}

console.log(
  problems === 0
    ? `OK: ${catalogue.length} PDF messages compile`
    : `${problems} broken message(s)`,
);
process.exit(problems === 0 ? 0 : 1);
