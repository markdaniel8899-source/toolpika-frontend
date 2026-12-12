import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (p) => readFile(join(root, p), "utf8");

const SLUGS = [
  "image-watermark", "image-blur-redact", "photo-filters", "image-rotate-flip",
  "image-collage-maker", "meme-generator", "favicon-generator", "svg-to-png",
  "svg-to-jpg", "svg-to-webp", "heic-to-jpg", "heic-to-png", "image-upscaler",
  "image-frame-mockup", "image-grid-splitter", "image-metadata-viewer",
  "placeholder-image-generator", "grayscale-duotone", "gif-frame-extractor",
];

const LOCALES = ["en", "ar", "de", "es", "fr", "hi", "it", "pt-BR", "ru", "tr"];

// Keys every tool page renders, whatever its section plan is.
const ALWAYS = [
  "byline", "directAnswer", "aboutTitle", "contextualLink", "whatIsTitle",
  "whatIs", "faqTitle", "faqs", "trustTitle", "trustBody",
];

// Extra keys pulled in by each section kind in SECTION_PLANS.
const BY_SECTION = {
  steps: ["howToTitle", "howTo"],
  guidance: ["guidanceTitle", "guidance"],
  example: ["exampleTitle", "exampleLabel", "exampleInput", "exampleOutput", "exampleNote"],
  facts: ["featuresTitle", "features"],
  useCases: ["useCasesTitle", "useCases"],
  mistakes: ["mistakesTitle", "mistakes", "limitsTitle", "limits"],
  faq: [],
};

// Text that must never survive into a published tool page.
const PLACEHOLDER = [
  /\blorem ipsum\b/iu,
  /\bipsum\b/iu,
  /\bTODO\b/u,
  /\bTBD\b/u,
  /\bFIXME\b/u,
  /\bXXX\b/u,
  /\bplaceholder text\b/iu,
  /\bcoming soon\b/iu,
  /\bto be added\b/iu,
  /\bdummy text\b/iu,
  /\bN\/A\b/u,
  /\?\?\?/u,
  /%%[A-Z_]+%%/u,
  /<[a-z]+>[^<]*<\/[a-z]+>/iu,
  /\bundefined\b/u,
  /\bNaN\b/u,
];

// The placeholder generator demonstrates its own output, so the sample label
// really is called "Coming Soon". That phrase is legitimate in these fields.
const ALLOWED_PHRASES = {
  "placeholder-image-generator": new Set(["exampleInput", "exampleOutput", "exampleNote"]),
};
const phraseAllowed = (slug, key, pattern) =>
  pattern.source.includes("coming soon") && ALLOWED_PHRASES[slug]?.has(key);

const registrySource = await read("src/lib/tools/registry.ts");
const registrySlugs = new Set(
  [...registrySource.matchAll(/slug:\s*"([a-z0-9-]+)"/gu)].map((m) => m[1]),
);

const contentSource = await read("src/lib/tools/tool-content.ts");
const planBlock = contentSource.slice(contentSource.indexOf("const SECTION_PLANS"));
const plans = new Map();
for (const match of planBlock.matchAll(/"([a-z0-9-]+)":\s*\[([^\]]*)\]/gu)) {
  plans.set(match[1], [...match[2].matchAll(/"([a-zA-Z]+)"/gu)].map((m) => m[1]));
}

const intentsBlock = contentSource.slice(contentSource.indexOf("const WITH_SEARCH_INTENTS"));
const searchIntentSlugs = new Set(
  [...intentsBlock.slice(0, intentsBlock.indexOf("]);"))
    .matchAll(/"([a-z0-9-]+)"/gu)].map((m) => m[1]),
);

const pageSource = await read("src/app/[locale]/tools/[slug]/page.tsx");
const curatedBlock = pageSource.slice(pageSource.indexOf("const CURATED_RELATED"));
const contextualBlock = pageSource.slice(pageSource.indexOf("const CONTEXTUAL_TOOL"));
const curated = new Map();
for (const match of curatedBlock.matchAll(/"([a-z0-9-]+)":\s*\[([^\]]*)\]/gu)) {
  curated.set(match[1], [...match[2].matchAll(/"([a-z0-9-]+)"/gu)].map((m) => m[1]));
}
const contextual = new Map();
for (const match of contextualBlock.matchAll(/"([a-z0-9-]+)":\s*"([a-z0-9-]+)"/gu)) {
  contextual.set(match[1], match[2]);
}

let failures = 0;
const fail = (message) => {
  failures += 1;
  console.log(`  BAD  ${message}`);
};
const lines = (value) => String(value ?? "").split("\n").map((line) => line.trim()).filter(Boolean);

console.log("== registry ==");
for (const slug of SLUGS) {
  if (!registrySlugs.has(slug)) fail(`tool not in registry: ${slug}`);
}
console.log(`  registry holds ${registrySlugs.size} tools`);

console.log("== related + contextual links ==");
for (const slug of SLUGS) {
  const related = curated.get(slug);
  if (!related?.length) fail(`no curated related tools for ${slug}`);
  for (const target of related ?? []) {
    if (!registrySlugs.has(target)) fail(`${slug} -> related "${target}" is not a registered tool`);
  }
  const target = contextual.get(slug);
  if (!target) fail(`no contextual tool for ${slug}`);
  else if (!registrySlugs.has(target)) fail(`${slug} -> contextual "${target}" is not a registered tool`);
}
console.log(`  checked ${SLUGS.length} curated lists and ${SLUGS.length} contextual links`);

console.log("== editorial copy ==");
for (const locale of LOCALES) {
  const messages = JSON.parse(await read(`messages/${locale}.json`));
  for (const slug of SLUGS) {
    const page = messages.tools?.[slug]?.page;
    if (!page) {
      fail(`[${locale}] ${slug}: missing page copy`);
      continue;
    }
    const plan = plans.get(slug) ?? [];
    const required = [...ALWAYS];
    for (const section of plan) required.push(...(BY_SECTION[section] ?? []));
    if (searchIntentSlugs.has(slug)) required.push("searchIntents");

    for (const key of required) {
      const value = page[key];
      if (value === undefined || value === null || String(value).trim() === "") {
        fail(`[${locale}] ${slug}: empty section "${key}"`);
      }
    }

    const faqLines = lines(page.faqs);
    if (faqLines.length < 5) fail(`[${locale}] ${slug}: only ${faqLines.length} FAQ entries`);
    for (const line of faqLines) {
      if (!line.includes("::")) fail(`[${locale}] ${slug}: FAQ entry without a question/answer separator`);
    }
    if (plan.includes("steps")) {
      const howTo = lines(page.howTo);
      if (howTo.length < 3) fail(`[${locale}] ${slug}: only ${howTo.length} how-to steps`);
    }
    for (const key of ["features", "useCases", "mistakes"]) {
      if (!plan.some((section) => (BY_SECTION[section] ?? []).includes(key))) continue;
      for (const line of lines(page[key])) {
        if (!line.includes("::")) fail(`[${locale}] ${slug}: ${key} entry without a title separator`);
      }
    }
    if (plan.includes("definition")) {
      const paragraphs = String(page.whatIs ?? "").split(/\n\s*\n/u).filter((part) => part.trim());
      if (paragraphs.length < 2) fail(`[${locale}] ${slug}: whatIs has ${paragraphs.length} paragraphs`);
    }

    for (const [key, value] of Object.entries(page)) {
      if (typeof value !== "string" || !value.trim()) continue;
      // The contextual link carries a deliberate %%TOOL%% marker.
      const text = key === "contextualLink" ? value.replace(/%%TOOL%%/gu, "") : value;
      for (const pattern of PLACEHOLDER) {
        if (phraseAllowed(slug, key, pattern)) continue;
        if (pattern.test(text)) {
          fail(`[${locale}] ${slug}: placeholder text in "${key}" (${pattern})`);
          break;
        }
      }
    }

    const hrefs = [...String(page.contextualLink ?? "").matchAll(/\/tools\/([a-z0-9-]+)/gu)].map((m) => m[1]);
    for (const href of hrefs) {
      if (!registrySlugs.has(href)) fail(`[${locale}] ${slug}: broken internal link /tools/${href}`);
    }
    const markers = (String(page.contextualLink ?? "").match(/%%TOOL%%/gu) ?? []).length;
    if (markers !== 1) fail(`[${locale}] ${slug}: contextualLink has ${markers} %%TOOL%% markers`);
  }
}
console.log(`  swept ${LOCALES.length} locales x ${SLUGS.length} tools`);

console.log("== reference content ==");
const referenceSource = await read("src/lib/tools/reference-content.ts");
for (const slug of SLUGS) {
  const start = referenceSource.indexOf(`"${slug}": {`);
  if (start === -1) {
    fail(`reference entry missing for ${slug}`);
    continue;
  }
  const slice = referenceSource.slice(start, start + 6000);
  for (const key of ["question", "quickAnswer", "facts", "faqs"]) {
    if (!new RegExp(`${key}\\s*:`, "u").test(slice)) fail(`${slug}: reference content missing "${key}"`);
  }
  if (!/"?kind"?\s*:\s*"table"/u.test(slice)) fail(`${slug}: reference facts are not a comparison table`);
  if (!/"rows"\s*:\s*\[/u.test(slice)) fail(`${slug}: reference comparison table has no rows`);
  const quick = slice.match(/quickAnswer:\s*"([\s\S]*?)",\n/u)?.[1] ?? "";
  if (quick.split(/\s+/u).filter(Boolean).length < 25) fail(`${slug}: quick answer is too short`);
  for (const pattern of PLACEHOLDER) {
    if (pattern.test(quick)) {
      fail(`${slug}: placeholder text in the quick answer`);
      break;
    }
  }
}
console.log(`  checked ${SLUGS.length} reference entries`);

/* -------------------------------------------------------------------------- */
/* Claims vs implementation                                                    */
/*                                                                            */
/* The editorial copy may only promise a feature when the workspace really    */
/* implements it. Each claim lists the source markers that prove the feature  */
/* exists, so a future refactor that drops the feature also breaks the copy.  */
/* -------------------------------------------------------------------------- */

const workspaceSource = new Map();
for (const slug of SLUGS) {
  workspaceSource.set(slug, await read(`src/components/tools/workspaces/${slug}.tsx`));
}
const studioKit = await read("src/components/tools/workspaces/image-studio-ui.tsx");
const studioUtils = await read("src/components/tools/workspaces/image-studio-utils.ts");
const studioFonts = await read("src/components/tools/workspaces/image-studio-fonts.ts");

/**
 * Copy patterns that are only allowed when the code markers are present.
 *
 * `code`   markers must appear in the tool's own workspace file.
 * `shared` markers must appear in the workspace file *and* in the shared kit,
 *          so the tool really uses the shared component it advertises.
 * `kit`    markers must appear in the shared kit only.
 */
const CAPABILITY_CLAIMS = {
  "image-watermark": [
    { pattern: /\bPNG or JPG\b/giu, code: ["saveStudioCanvas"], shared: ["StudioFormatToggle"] },
    { pattern: /\bnine[- ]point\b/giu, code: ["AnchorGrid"] },
    { pattern: /\btiled\b/giu, code: ["tiled"] },
  ],
  "image-blur-redact": [
    { pattern: /\bPNG or JPG\b/giu, code: ["saveStudioCanvas"], shared: ["StudioFormatToggle"] },
    { pattern: /\brectangle\b/giu, code: ["\"rect\""] },
    { pattern: /\bcircle\b/giu, code: ["\"circle\""] },
    { pattern: /\bbrush stroke\b/giu, code: ["\"brush\""] },
  ],
  "photo-filters": [
    { pattern: /\bPNG or JPG\b/giu, code: ["saveStudioCanvas"], shared: ["StudioFormatToggle"] },
    { pattern: /\bstops\b/giu, code: ["applyHighlights", "applyWarmth"] },
    { pattern: /\bhighlights\b/giu, code: ["applyHighlights"] },
    { pattern: /\bwarmth\b/giu, code: ["applyWarmth"] },
    { pattern: /\bsplit view\b/giu, shared: ["StudioCompareStage"] },
  ],
  "image-rotate-flip": [
    { pattern: /\bPNG or JPG\b/giu, code: ["saveStudioCanvas"], shared: ["StudioFormatToggle"] },
    { pattern: /\bautomatic crop\b/giu, code: ["inscribed"] },
  ],
  "image-collage-maker": [
    { pattern: /\bPNG or JPG\b/giu, code: ["saveStudioCanvas"], shared: ["StudioFormatToggle"] },
    { pattern: /\bseveral photos\b/giu, code: ["addPhotos", "extras"] },
    { pattern: /\b1080 by 1350\b/giu, code: ["width: 1080", "height: 1350"] },
    { pattern: /\bfocal point\b/giu, code: ["focals", "setFocalFromPointer"] },
  ],
  "meme-generator": [
    { pattern: /\bPNG or JPG\b/giu, code: ["saveStudioCanvas"], shared: ["StudioFormatToggle"] },
    { pattern: /\btransparent background\b/giu, code: ["transparent"] },
    { pattern: /\b1, 2 or 4\b/giu, code: ["SCALE_OPTIONS"] },
    { pattern: /\boutline width\b/giu, code: ["strokeWidth"] },
    { pattern: /\bpaint order\b/giu, code: ["PAINT_ORDER_OPTIONS"] },
    { pattern: /\bGeorgia\b/giu, kit: ["id: \"georgia\""], kitFiles: ["fonts"] },
  ],
  "favicon-generator": [
    { pattern: /\bICO\b/giu, code: ["buildIco", "favicon.ico"] },
    { pattern: /\bapple-touch-icon\b/giu, code: ["apple-touch-icon.png"] },
    { pattern: /\b192\b/giu, code: ["favicon-192.png"] },
    { pattern: /\b512\b/giu, code: ["favicon-512.png"] },
    { pattern: /\blink tags\b/giu, code: ["head.html"] },
  ],
  "image-upscaler": [
    { pattern: /\bsplit view\b/giu, shared: ["StudioCompareStage"] },
    { pattern: /\b2×\b/giu, code: ["\"2\""] },
    { pattern: /\b4×\b/giu, code: ["\"4\""] },
  ],
  "placeholder-image-generator": [
    { pattern: /\bcustom (?:width and height|size)s?\b/giu, code: ["StudioNumber"] },
    { pattern: /\bdata URL\b/giu, code: ["Copy Data URL"] },
  ],
  "gif-frame-extractor": [
    { pattern: /\bevery 1st\b/giu, code: ["min={1}"] },
    { pattern: /\bPNG or JPG\b/giu, code: ["image/jpeg", "image/png"] },
  ],
  "image-frame-mockup": [
    { pattern: /\bdrop shadow\b/giu, code: ["shadowBlur"] },
    { pattern: /\bgradient backdrop\b/giu, code: ["createLinearGradient"] },
  ],
  "image-grid-splitter": [
    { pattern: /\bJPG or PNG\b/giu, code: ["image/jpeg", "image/png"] },
  ],
  "image-metadata-viewer": [
    { pattern: /\bEXIF\b/giu, code: ["EXIF_TAGS"] },
    { pattern: /\bXMP\b/giu, code: ["xmpmeta"] },
    { pattern: /\bIPTC\b/giu, code: ["IPTC_TAGS"] },
  ],
  "svg-to-png": [
    { pattern: /\btransparent\b/giu, code: ["\"transparent\""] },
    { pattern: /\bwhite\b/giu, code: ["\"white\""] },
    { pattern: /\bcustom\b/giu, code: ["\"custom\""] },
  ],
};

/** Claims no tool may ever make, because the feature was never built. */
const FORBIDDEN_CLAIMS = {
  "image-blur-redact": [/\bfeather(?:ing|ed|s)?\b/giu],
  "image-upscaler": [/\bloupe\b/giu, /\bbicubic\b/giu],
  "image-frame-mockup": [/\bexport as CSS\b/giu, /\beditable CSS\b/giu, /\bCSS export\b/giu],
  "image-rotate-flip": [/\bauto-crop scale fill\b/giu, /\benable auto-crop\b/giu],
  "placeholder-image-generator": [
    /Custom sizes beyond the three presets are not supported/giu,
  ],
  "photo-filters": [/\bwarmth and tone\b/giu],
};

console.log("== claims vs implementation ==");
for (const locale of LOCALES) {
  const messages = JSON.parse(await read(`messages/${locale}.json`));
  for (const slug of SLUGS) {
    const page = messages.tools?.[slug]?.page;
    if (!page) continue;
    const text = Object.values(page)
      .filter((value) => typeof value === "string")
      .join("\n");

    for (const claim of CAPABILITY_CLAIMS[slug] ?? []) {
      const own = workspaceSource.get(slug);
      const kitFiles = claim.kitFiles ?? ["kit", "utils"];
      const kit = kitFiles
        .map((name) => (name === "fonts" ? studioFonts : name === "utils" ? studioUtils : studioKit))
        .join("\n");
      const implemented =
        (claim.code ?? []).every((marker) => own.includes(marker)) &&
        (claim.shared ?? []).every((marker) => own.includes(marker) && kit.includes(marker)) &&
        (claim.kit ?? []).every((marker) => kit.includes(marker));
      if (implemented) continue;
      for (const hit of text.matchAll(claim.pattern)) {
        fail(`[${locale}] ${slug}: copy claims "${hit[0]}" but the workspace has no such feature`);
        break;
      }
    }

    for (const pattern of FORBIDDEN_CLAIMS[slug] ?? []) {
      for (const hit of text.matchAll(pattern)) {
        fail(`[${locale}] ${slug}: copy claims an unimplemented feature ("${hit[0]}")`);
        break;
      }
    }
  }
}
console.log(`  checked ${SLUGS.length} tools x ${LOCALES.length} locales against the workspaces`);

console.log(failures ? `\nFAILED: ${failures} problem(s)` : "\nEDITORIAL AUDIT PASSED");
process.exit(failures ? 1 : 0);
