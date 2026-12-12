#!/usr/bin/env node
/**
 * Checks that every message key the PDF workspaces read exists in
 * messages/en.json.
 *
 * A missing key does not fail the build: next-intl renders the message path
 * instead, so "tools.pdf-merger.ui.dropTitle" quietly appears in the UI.
 * This script turns that into a hard error.
 *
 * Run: node scripts/verify-pdf-ui-messages.mjs
 */

import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const messagesPath = resolve(root, "messages", "en.json");
const workspacesPath = resolve(root, "src", "components", "tools", "workspaces");

const messages = JSON.parse(await readFile(messagesPath, "utf8"));

/** Every key the shared PDF chrome exposes. */
const CHROME_KEYS = new Set([
  "dropTitle", "dropHint", "dropTitleReady", "dropHintReady", "maxLabel",
  "localProcessing", "chooseFile", "chooseFiles", "pasteFileUrl",
  "pasteFromClipboard", "load", "urlPlaceholder", "generatingSample",
  "sampleLoaded", "sampleFailed", "invalidUrl", "unsupportedUrl",
  "fetchingFile", "fileLoadedFromLink", "urlBlocked", "clipboardBlocked",
  "clipboardEmpty", "clipboardPasted", "trySample", "clear", "working",
  "download", "addMore", "reading", "unreadable", "documentReady",
  "errorEncrypted", "errorDamaged", "errorUnreadable", "errorNoPages",
  "errorUnknown", "privacyRibbon",
]);

/** Helper members on the chrome object that take arguments. */
const CHROME_METHODS = new Set([
  "unsupportedFile", "someFilesSkipped", "unsupportedRemoteFile",
  "remoteTooLarge", "moveUp", "moveDown", "removeFile", "pages", "files",
  "images", "words", "characters", "matches", "strength", "t",
]);

/** Chrome members that are methods rather than plain message keys. */
const CHROME_COMPUTED = new Set(["strength", "t"]);

const PDF_FILES = [
  "pdf-merger.tsx", "pdf-splitter.tsx", "pdf-compressor.tsx", "pdf-to-jpg.tsx",
  "pdf-to-png.tsx", "jpg-to-pdf.tsx", "pdf-rotate-pages.tsx",
  "pdf-delete-reorder.tsx", "pdf-watermark.tsx", "pdf-page-numbers.tsx",
  "pdf-protect-password.tsx", "pdf-unlock.tsx", "pdf-metadata-editor.tsx",
  "pdf-text-extractor.tsx",
];

const problems = [];

function slugOf(file) {
  return file.replace(/\.tsx$/u, "");
}

for (const file of PDF_FILES) {
  const slug = slugOf(file);
  const source = await readFile(resolve(workspacesPath, file), "utf8");
  const block = messages.tools?.[slug]?.ui;
  if (!block) {
    problems.push(`${file}: tools.${slug}.ui is missing from en.json`);
    continue;
  }

  // ui.t("key") and ui.t("key", {...})
  const toolKeys = [...source.matchAll(/\bui\.t\("([^"]+)"/gu)].map((match) => match[1]);
  for (const key of new Set(toolKeys)) {
    if (!(key in block)) problems.push(`${file}: tools.${slug}.ui.${key} is missing`);
  }

  // chrome.<member>
  const chromeMembers = [...source.matchAll(/\bchrome\.([A-Za-z][A-Za-z0-9]*)/gu)].map((match) => match[1]);
  for (const member of new Set(chromeMembers)) {
    if (CHROME_METHODS.has(member) || CHROME_KEYS.has(member)) continue;
    problems.push(`${file}: chrome.${member} is not a known PDF chrome member`);
  }

  // The title comes from the tools namespace.
  const titleKey = slug;
  if (!messages.tools?.[titleKey]?.title) {
    problems.push(`${file}: tools.${titleKey}.title is missing`);
  }
}

/** Every chrome key the shared shell and controller read. */
const chromeBlock = messages.toolUi?.pdf;
if (!chromeBlock) {
  problems.push("toolUi.pdf is missing from en.json");
} else {
  for (const key of CHROME_KEYS) {
    if (!(key in chromeBlock)) problems.push(`toolUi.pdf.${key} is missing`);
  }
  for (const key of CHROME_METHODS) {
    if (CHROME_COMPUTED.has(key)) continue;
    if (!(key in chromeBlock)) problems.push(`toolUi.pdf.${key} is missing`);
  }
  for (const key of ["strengthEmpty", "strengthVeryWeak", "strengthWeak", "strengthFair", "strengthStrong", "strengthVeryStrong"]) {
    if (!(key in chromeBlock)) problems.push(`toolUi.pdf.${key} is missing`);
  }
}

/** Every locale must fall back to English rather than carry its own copy. */
const localeFiles = (await readdir(resolve(root, "messages")))
  .filter((name) => name.endsWith(".json") && name !== "en.json");
for (const name of localeFiles) {
  const locale = JSON.parse(await readFile(resolve(root, "messages", name), "utf8"));
  if (locale.toolUi?.pdf) {
    problems.push(`${name}: PDF copy should stay in en.json so English can be the fallback`);
  }
  for (const file of PDF_FILES) {
    const slug = slugOf(file);
    if (locale.tools?.[slug]?.ui) {
      problems.push(`${name}: tools.${slug}.ui should stay in en.json`);
    }
  }
}

if (problems.length > 0) {
  console.error(`FAIL: ${problems.length} problem(s)`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

console.log(`OK: ${PDF_FILES.length} PDF workspaces, all message keys present`);
