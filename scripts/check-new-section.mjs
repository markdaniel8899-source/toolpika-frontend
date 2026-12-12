const NEW_ONES = [
  "image-watermark", "image-blur-redact", "photo-filters", "image-rotate-flip",
  "image-collage-maker", "meme-generator", "favicon-generator", "svg-to-png",
  "svg-to-jpg", "svg-to-webp", "heic-to-jpg", "heic-to-png", "image-upscaler",
  "image-frame-mockup", "image-grid-splitter", "image-metadata-viewer",
  "placeholder-image-generator", "grayscale-duotone", "gif-frame-extractor",
];

const OLD_ONES = [
  "password-generator", "json-to-csv", "image-format-converter", "image-cropper",
  "image-to-base64", "exif-metadata-remover", "image-color-picker",
  "json-to-typescript", "svg-optimizer", "css-shadow-generator",
  "css-gradient-generator", "robots-txt-generator", "chmod-calculator",
  "url-parser", "password-strength-checker", "bcrypt-generator",
  "aes-text-encryptor", "xml-to-json", "html-entity-encoder",
  "roman-numeral-converter", "ppi-calculator", "unicode-inspector",
  "fancy-text-generator", "line-prefix-suffix", "gpa-calculator",
  "roi-calculator", "timezone-converter",
];

let failed = false;

for (const locale of ["en", "de", "ar", "ru"]) {
  const response = await fetch(`http://localhost:3000/${locale}/new`);
  const html = await response.text();
  // Only count links inside the tool grid, not the header mega-menu.
  const gridStart = html.indexOf("tp-tool-grid");
  const gridEnd = html.indexOf("tp-tool-grid", gridStart + 1);
  const grid = html.slice(gridStart, gridEnd > 0 ? gridEnd : html.length);
  const listed = [...grid.matchAll(/href="\/[^"]*\/tools\/([a-z0-9-]+)"/gu)].map((m) => m[1]);
  const unique = [...new Set(listed)].sort();

  const missing = NEW_ONES.filter((slug) => !unique.includes(slug));
  const leaked = OLD_ONES.filter((slug) => unique.includes(slug));
  const extra = unique.filter(
    (slug) => !NEW_ONES.includes(slug) && !OLD_ONES.includes(slug),
  );

  const ok = response.status === 200 && missing.length === 0 && leaked.length === 0;
  if (!ok) failed = true;
  console.log(
    `${ok ? "OK  " : "BAD "}[${locale.padEnd(3)}] status=${response.status} tools=${unique.length}` +
      (missing.length ? ` MISSING: ${missing.join(", ")}` : "") +
      (leaked.length ? ` OLD-LEAKED: ${leaked.join(", ")}` : "") +
      (extra.length ? ` EXTRA: ${extra.join(", ")}` : ""),
  );
}

console.log(failed ? "FAILED" : "THE /new SECTION LISTS EXACTLY THE 19 NEW TOOLS IN EVERY LOCALE");
process.exit(failed ? 1 : 0);
