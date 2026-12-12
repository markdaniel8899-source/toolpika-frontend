const slugs = [
  "image-watermark", "image-blur-redact", "photo-filters", "image-rotate-flip",
  "image-collage-maker", "meme-generator", "favicon-generator", "svg-to-png",
  "svg-to-jpg", "svg-to-webp", "heic-to-jpg", "heic-to-png", "image-upscaler",
  "image-frame-mockup", "image-grid-splitter", "image-metadata-viewer",
  "placeholder-image-generator", "grayscale-duotone", "gif-frame-extractor",
];

const base = "http://localhost:3000";
let failed = false;

for (const slug of slugs) {
  const url = `${base}/en/tools/${slug}`;
  try {
    const response = await fetch(url);
    const html = await response.text();
    const hasH1 = /<h1[^>]*>/u.test(html);
    const hasFaqLd = html.includes('"@type":"FAQPage"');
    const hasQuickAnswer = html.includes("Quick answer") || html.includes("quick-answer") || html.includes("Quick facts");
    const length = html.length;
    const ok = response.status === 200 && hasH1 && length > 20000;
    if (!ok) failed = true;
    console.log(
      `${ok ? "OK  " : "BAD "}${slug.padEnd(28)} status=${response.status} bytes=${String(length).padEnd(8)} h1=${hasH1 ? "Y" : "n"} faqLd=${hasFaqLd ? "Y" : "n"} quick=${hasQuickAnswer ? "Y" : "n"}`,
    );
  } catch (error) {
    failed = true;
    console.log(`BAD ${slug.padEnd(28)} ${error.message}`);
  }
}

console.log(failed ? "FAILED" : "ALL 19 TOOL PAGES RENDER");
process.exit(failed ? 1 : 0);
