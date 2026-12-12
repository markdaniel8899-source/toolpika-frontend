const slugs = [
  "image-watermark",
  "image-blur-redact",
  "photo-filters",
  "image-rotate-flip",
  "image-collage-maker",
  "meme-generator",
  "favicon-generator",
  "svg-to-png",
  "svg-to-jpg",
  "svg-to-webp",
  "heic-to-jpg",
  "heic-to-png",
  "image-upscaler",
  "image-frame-mockup",
  "image-grid-splitter",
  "image-metadata-viewer",
  "placeholder-image-generator",
  "grayscale-duotone",
  "gif-frame-extractor",
];

// The placeholder generator builds images from scratch, so it has no drop zone.
const noDropZone = new Set(["placeholder-image-generator"]);

const base = "http://localhost:3000";
let failed = false;

for (const slug of slugs) {
  const response = await fetch(`${base}/en/tools/${slug}`);
  const html = await response.text();
  const hasDrop = html.includes("tp-image-stage-drop");
  const hasStage = html.includes("tp-image-stage");
  const hasSample = html.includes("Try sample") || html.includes("Try Sample");
  const expectsDrop = !noDropZone.has(slug);
  const ok = response.status === 200 && hasStage && hasSample && (!expectsDrop || hasDrop);
  if (!ok) failed = true;
  console.log(
    `${ok ? "OK  " : "BAD "}${slug.padEnd(28)} status=${response.status} stage=${hasStage ? "Y" : "n"} drop=${hasDrop ? "Y" : "n"} sample=${hasSample ? "Y" : "n"}`,
  );
}

const locales = ["ar", "de", "es", "fr", "hi", "it", "pt-BR", "ru", "tr"];
for (const locale of locales) {
  const statuses = [];
  for (const slug of slugs) {
    const response = await fetch(`${base}/${locale}/tools/${slug}`);
    statuses.push(response.status);
  }
  const bad = statuses.filter((status) => status !== 200);
  if (bad.length) failed = true;
  console.log(
    `${bad.length ? "BAD " : "OK  "}[${locale.padEnd(6)}] ${slugs.length} pages, non-200: ${bad.length ? bad.join(",") : "none"}`,
  );
}

console.log(failed ? "FAILED" : "ALL WORKSPACES RENDER IN EVERY LOCALE");
process.exit(failed ? 1 : 0);
