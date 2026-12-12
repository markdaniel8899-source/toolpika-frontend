#!/usr/bin/env node
/**
 * Toolpika — check-locale-keys.js
 *
 * Compares every locale file in messages/ against en.json.
 *
 * `src/i18n/request.ts` deep-merges en.json under every locale, so a key that
 * is missing from a locale file renders the English text instead of a raw
 * message path. A missing key is therefore a translation gap to schedule, not
 * a broken build, and the command reports it instead of failing on it.
 *
 * The command also reports (without failing):
 *   - keys a locale defines that en.json does not
 *   - values still byte-identical to English, grouped into seo/page/UI
 *   - protected-token mismatches (%%TOOL%%, {placeholders}, ICU, <markup>)
 *   - stray ">>" / ">" / unmatched quotes
 *
 * One namespace is deliberately English-only: the PDF tools keep their copy in
 * en.json alone. Keeping the PDF copy in one place means there is a single
 * string to edit and no half-translated control where the label changes
 * language but the sentence beside it does not.
 *
 * Usage (run from the frontend repo root):
 *   node scripts/check-locale-keys.js
 *
 * Exit code 0 = the report was produced. Every anomaly is a warning: the
 * request config falls back to English for a missing key, and a locale can
 * legitimately hold copy for a tool that is not in the registry yet.
 */

import { readdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  extractTokens,
  sameTokens,
  hasStraySymbols,
  englishSummary,
  formatSummary,
} from "./localization-utils.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MESSAGES_DIR = resolve(__dirname, "..", "messages");

/** The PDF tools whose copy lives in en.json only. */
const PDF_SLUGS = [
  "pdf-merger", "pdf-splitter", "pdf-compressor", "pdf-to-jpg", "pdf-to-png",
  "jpg-to-pdf", "pdf-rotate-pages", "pdf-delete-reorder", "pdf-watermark",
  "pdf-page-numbers", "pdf-protect-password", "pdf-unlock",
  "pdf-metadata-editor", "pdf-text-extractor",
];

/**
 * Key prefixes that are allowed to be absent from a locale file because the
 * English text is merged in at request time.
 */
const ENGLISH_ONLY_PREFIXES = [
  "toolUi.pdf.",
  ...PDF_SLUGS.map((slug) => `tools.${slug}.`),
];

function isEnglishOnly(key) {
  return ENGLISH_ONLY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/** Flatten { a: { b: "x" } } -> { "a.b": "x" } */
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

async function main() {
  const files = await readdir(MESSAGES_DIR);
  const localeFiles = files.filter(
    (file) => file.endsWith(".json") && file !== "admin.json",
  );

  const en = JSON.parse(await readFile(join(MESSAGES_DIR, "en.json"), "utf8"));
  const enFlat = flatten(en);
  const enKeys = Object.keys(enFlat).sort();

  let warningCount = 0;

  for (const file of localeFiles.sort()) {
    const locale = file.replace(/\.json$/, "");
    const json = JSON.parse(await readFile(join(MESSAGES_DIR, file), "utf8"));
    const flat = flatten(json);
    const keys = Object.keys(flat).sort();

    const missing = enKeys.filter((key) => !(key in flat));
    const extra = keys.filter((key) => !(key in enFlat));

    // PDF copy is authored in en.json only; the request config merges it in.
    const englishOnly = missing.filter(isEnglishOnly);
    const fallback = missing.filter((key) => !isEnglishOnly(key));

    if (extra.length === 0) {
      console.log(`[${locale}] keys OK (${keys.length})`);
    } else {
      // A locale can hold copy for a tool that is not in the registry yet, so
      // an extra key is a warning rather than a failure: it is either work
      // waiting for its tool or a typo, and only a human can tell which.
      warningCount += extra.length;
      console.log(`[${locale}] ${extra.length} key(s) not in en.json`);
      console.log(`  extra:   ${extra.join(", ")}`);
    }

    if (fallback.length > 0) {
      console.log(
        `  [${locale}] ${fallback.length} key(s) fall back to the English text`,
      );
    }
    if (englishOnly.length > 0) {
      console.log(
        `  [${locale}] ${englishOnly.length} PDF key(s) use the English fallback`,
      );
    }

    if (locale !== "en") {
      const summary = englishSummary(enFlat, flat);
      console.log(`  [${locale}] English-identical values — ${formatSummary(summary)}`);

      for (const key of enKeys) {
        const source = enFlat[key];
        const translated = flat[key];
        if (typeof source !== "string" || typeof translated !== "string") continue;

        if (extractTokens(source).length > 0 && !sameTokens(source, translated)) {
          warningCount += 1;
          console.log(
            `  [${locale}] TOKEN MISMATCH ${key}: en=${JSON.stringify(source).slice(0, 100)} / ${locale}=${JSON.stringify(translated).slice(0, 100)}`,
          );
        }
        if (hasStraySymbols(translated)) {
          warningCount += 1;
          console.log(`  [${locale}] STRAY SYMBOL ${key}: ${JSON.stringify(translated).slice(0, 100)}`);
        }
      }
    }
  }

  if (warningCount > 0) {
    console.log(`\n${warningCount} localization warning(s) — review before shipping.`);
  }

  console.log("\nAll locale files resolve against en.json.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
