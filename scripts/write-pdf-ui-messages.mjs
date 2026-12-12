#!/usr/bin/env node
/**
 * Writes the shared PDF studio chrome copy and the per-tool workspace copy
 * into messages/en.json.
 *
 * English is the source of truth for PDF copy. src/i18n/request.ts deep-merges
 * English underneath every other locale, so a key that only exists here still
 * resolves in Arabic, German, Spanish and the rest instead of rendering a raw
 * message path such as "tools.pdf-merger.title".
 *
 * Run: node scripts/write-pdf-ui-messages.mjs
 */

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const messagesPath = resolve(here, "..", "messages", "en.json");

/* -------------------------------------------------------------------------- */
/* Shared PDF chrome                                                           */
/* -------------------------------------------------------------------------- */

const PDF_UI = {
  privacyRibbon:
    "Processed 100% locally in your browser — documents never leave your device",
  trySample: "Try sample",
  clear: "Clear",
  working: "Working…",
  download: "Download",
  addMore: "Add more",
  reading: "Reading…",
  unreadable: "Unreadable",
  documentReady: "Document ready",

  dropTitle: "Drop your document here",
  dropHint: "Choose a local file, a URL, or paste from your clipboard.",
  dropTitleReady: "Document ready",
  dropHintReady: "Your document is loaded locally. Use the controls on the right.",
  maxLabel: "Max 50MB",
  localProcessing: "Local processing",
  chooseFile: "Choose file",
  chooseFiles: "Choose files",
  pasteFileUrl: "Paste file URL",
  pasteFromClipboard: "Paste from clipboard",
  load: "Load",
  urlPlaceholder: "https://example.com/document.pdf",

  generatingSample: "Generating a fresh sample document…",
  sampleLoaded: "Sample loaded. Every control is ready.",
  sampleFailed: "The sample could not be prepared in this browser.",
  invalidUrl: "Enter a complete http or https file URL.",
  unsupportedUrl: "Only http and https file URLs are supported.",
  fetchingFile: "Fetching that file…",
  fileLoadedFromLink: "File loaded from the link.",
  urlBlocked:
    "That host blocked the request. Download the file and use Choose file instead.",
  clipboardBlocked: "Clipboard access was blocked. Press Ctrl+V here instead.",
  clipboardEmpty: "No file was found on the clipboard.",
  clipboardPasted: "File pasted from the clipboard.",
  unsupportedFile: "Use a supported {type} file under {size}.",
  someFilesSkipped:
    "Some files were skipped. Each file must be a supported {type} under {size}.",
  unsupportedRemoteFile: "That link did not return a {type} file.",
  remoteTooLarge: "That file is larger than {size}.",

  pages: "{count, plural, one {# page} other {# pages}}",
  files: "{count, plural, one {# file} other {# files}}",
  images: "{count, plural, one {# image} other {# images}}",
  words: "{count, plural, one {# word} other {# words}}",
  characters: "{count, plural, one {# character} other {# characters}}",
  matches: "{count, plural, one {# match} other {# matches}}",

  moveUp: "Move {name} up",
  moveDown: "Move {name} down",
  removeFile: "Remove {name}",

  errorEncrypted:
    "This PDF is password-protected. Unlock it first, then run this tool.",
  errorDamaged: "This PDF is damaged or uses a format this browser cannot read.",
  errorUnreadable: "This PDF could not be read.",
  errorNoPages: "This PDF does not contain any pages.",
  errorUnknown: "Something went wrong while processing this document.",

  strengthEmpty: "Empty",
  strengthVeryWeak: "Very weak",
  strengthWeak: "Weak",
  strengthFair: "Fair",
  strengthStrong: "Strong",
  strengthVeryStrong: "Very strong",
};

/* -------------------------------------------------------------------------- */
/* Per-tool workspace copy                                                     */
/* -------------------------------------------------------------------------- */

const TOOL_UI = {
  "pdf-merger": {
    paneTitle: "Documents",
    dropTitle: "Drop PDFs to merge",
    dropHint: "Add two or more PDFs, then drag them into the order you want.",
    addMore: "Add more PDFs",
    outputOrder: "Output order",
    outputOrderHint:
      "Drag a card or use the arrows. Pages are merged in the order shown.",
    filesLabel: "Files",
    totalPagesLabel: "Total pages",
    totalSizeLabel: "Total size",
    readingCounts: "Reading page counts…",
    unreadable: "One file could not be read. Remove it to continue.",
    needTwo: "Add at least two PDFs to merge.",
    needOneMore: "Add one more PDF to enable merging.",
    action: "Merge & download",
    success: "Merged {pages} pages in queue order → merged.pdf.",
    error: "Could not merge these PDFs. Check that every file is readable.",
  },

  "pdf-splitter": {
    paneTitle: "Pages",
    dropTitle: "Drop a PDF to split",
    dropHint:
      "Pick pages, type a range, or split every N pages. All work stays local.",
    modeLabel: "Split mode",
    modeSelected: "Selected",
    modeRange: "Range",
    modeEvery: "Every N",
    selectedLabel: "Selected pages",
    selectedHint: "{selected} of {total} pages chosen for the output PDF.",
    selectAll: "Select all",
    clearSelection: "Clear selection",
    rangeLabel: "Page ranges",
    rangeHint: "{count} pages matched. Example: 1-3, 5, 8-10.",
    everyLabel: "Pages per file",
    everyHint: "{count} PDFs will be bundled into one ZIP.",
    outputLabel: "Output",
    sourceLabel: "Source",
    pageLabel: "Page {page}",
    groupLabel: "Group {group}",
    selectPage: "Select page {page}",
    rendering: "Rendering page previews…",
    actionPdf: "Download PDF",
    actionZip: "Download ZIP",
    successPdf: "Saved {count} pages as a PDF.",
    successZip: "Downloaded {count} PDFs in one ZIP.",
    errorNoPages: "Choose at least one page.",
    errorFailed: "The split failed. Try a different selection.",
    needFile: "Load a PDF to choose how it is split.",
  },

  "pdf-compressor": {
    paneTitle: "Document",
    dropTitle: "Drop a PDF to compress",
    dropHint: "Re-render pages at a lower resolution to make the file smaller.",
    levelLabel: "Compression level",
    levelScreen: "Screen · 72 DPI",
    levelEbook: "eBook · 150 DPI",
    levelPrinter: "Printer · 300 DPI",
    estimatedLabel: "Estimated result",
    estimatedHint:
      "Estimate only — the actual size depends on your document.",
    actualLabel: "Actual result",
    resultLabel: "Result",
    changeLabel: "Change",
    atLabel: "At",
    reading: "Reading page count…",
    rendering: "Rendering pages…",
    rebuilding: "Rebuilding PDF…",
    renderingPage: "Rendering page {done} of {total}…",
    action: "Compress & download",
    success:
      "Downloaded compressed.pdf · {dpi} DPI raster, {relation} than the source.",
    relationLarger: "larger",
    relationSmaller: "smaller",
    error: "Compression failed. Try a lower resolution preset.",
    warning:
      "Compression re-renders every page as JPEG, so text becomes an image. The downloadable PDF is lossy — it is not suitable when you need selectable text.",
    needFile: "Load a PDF to choose a resolution preset.",
  },

  "pdf-to-jpg": {
    paneTitle: "Rendered pages",
    dropTitle: "Drop a PDF to convert",
    dropHint:
      "Each page becomes a separate JPEG image, rendered entirely in your browser.",
    scaleLabel: "Scale",
    scale1: "1× · 72 DPI",
    scale2: "2× · 144 DPI",
    scale3: "3× · 216 DPI",
    qualityLabel: "JPEG quality",
    outputLabel: "Output",
    outputHint:
      "JPEG is lossy: smaller files at lower quality, with no transparency.",
    pagesLabel: "Pages",
    sizeLabel: "JPG size",
    reading: "Reading page count…",
    renderingFirst: "Rendering page 1…",
    renderingPage: "Rendering page {done} of {total}…",
    actionRender: "Render pages",
    actionRerender: "Re-render pages",
    actionZip: "Download all ({count} JPGs · ZIP)",
    success:
      "Rendered {count} JPG pages. Download them individually or as a ZIP.",
    successZip: "Downloaded {count} JPGs in one ZIP.",
    errorRender: "Rendering failed. Try a smaller scale.",
    errorZip: "The ZIP could not be prepared.",
    pageAlt: "Page {page} as JPG",
    pageLabel: "Page {page}",
    downloadOne: "Download",
    emptyHint: "Choose a scale and quality, then render the pages.",
    needFile: "Load a PDF to render its pages as images.",
  },

  "pdf-to-png": {
    paneTitle: "Rendered pages",
    dropTitle: "Drop a PDF to convert",
    dropHint:
      "Each page becomes a lossless PNG image, rendered entirely in your browser.",
    scaleLabel: "Scale",
    scale1: "1× · 72 DPI",
    scale2: "2× · 144 DPI",
    scale3: "3× · 216 DPI",
    outputLabel: "Output",
    outputHint: "PNG is lossless: exact pixels, larger files than JPEG.",
    pagesLabel: "Pages",
    sizeLabel: "PNG size",
    reading: "Reading page count…",
    renderingFirst: "Rendering page 1…",
    renderingPage: "Rendering page {done} of {total}…",
    actionRender: "Render pages",
    actionRerender: "Re-render pages",
    actionZip: "Download all ({count} PNGs · ZIP)",
    success:
      "Rendered {count} PNG pages. Download them individually or as a ZIP.",
    successZip: "Downloaded {count} PNGs in one ZIP.",
    errorRender: "Rendering failed. Try a smaller scale.",
    errorZip: "The ZIP could not be prepared.",
    pageAlt: "Page {page} as PNG",
    pageLabel: "Page {page}",
    downloadOne: "Download",
    emptyHint: "Choose a scale, then render the pages.",
    needFile: "Load a PDF to render its pages as images.",
  },

  "jpg-to-pdf": {
    paneTitle: "Images",
    dropTitle: "Drop your images here",
    dropHint: "Add JPG, PNG or WebP files — each image becomes one page.",
    chooseImages: "Choose images",
    addMore: "Add more images",
    sizeLabel: "Page size",
    sizeA4: "A4",
    sizeLetter: "US Letter",
    sizeFit: "Fit to Image",
    orientationLabel: "Orientation",
    orientationPortrait: "Portrait",
    orientationLandscape: "Landscape",
    marginLabel: "Margin",
    marginNone: "None",
    marginSmall: "Small",
    marginWide: "Wide",
    noteFit: "Each page matches its image at 72 points per inch.",
    noteFixed: "Images are centred and scaled to fit each page.",
    pageName: "Page {page} · {name}",
    totalLabel: "Total {size}",
    action: "Download PDF",
    success: "Saved {count, plural, one {# page} other {# pages}} as images.pdf.",
    error: "The PDF could not be created from these images.",
  },

  "pdf-rotate-pages": {
    paneTitle: "Pages",
    dropTitle: "Drop a PDF here",
    dropHint: "Rotate individual pages or the whole document.",
    allPagesLabel: "All pages",
    rotateAllLeft: "Rotate all left",
    rotateAllRight: "Rotate all right",
    rotate180: "Rotate 180°",
    note: "Rotations build on each page's existing orientation and are kept in 90° steps.",
    rotateLeft: "Rotate left",
    rotateRight: "Rotate right",
    rotatePageLeft: "Rotate page {page} left",
    rotatePageRight: "Rotate page {page} right",
    pageLabel: "Page {page}",
    rotated: "{count} rotated",
    rendering: "Rendering previews…",
    action: "Download PDF",
    success: "Rotated PDF saved as rotated.pdf.",
    error: "The rotated PDF could not be saved.",
  },

  "pdf-delete-reorder": {
    paneTitle: "Pages",
    dropTitle: "Drop a PDF here",
    dropHint: "Drag pages to reorder, delete pages, or insert blanks.",
    documentLabel: "Document",
    addBlankEnd: "Add blank at end",
    undo: "Undo last change",
    note: "Blank pages copy the size of the nearest page, or A4 for an empty document. Drag a card to move it.",
    blankPage: "Blank page",
    blankLabel: "Blank",
    originalLabel: "Original {page}",
    moveLeft: "Move left",
    moveRight: "Move right",
    insertBlank: "Insert blank after",
    deletePage: "Delete page",
    movePageLeft: "Move page {page} left",
    movePageRight: "Move page {page} right",
    insertBlankAfter: "Insert blank page after page {page}",
    deletePageNumber: "Delete page {page}",
    pageLabel: "Page {page}",
    removed: "{count} removed",
    blankCount: "{count} blank",
    rendering: "Rendering previews…",
    action: "Download PDF",
    success: "Saved {count} pages as organized.pdf.",
    error: "The organised PDF could not be saved.",
  },

  "pdf-watermark": {
    paneTitle: "Document",
    dropTitle: "Drop your document here",
    dropTitleReady: "Document ready",
    dropHint: "Choose a local file, a URL, or paste from your clipboard.",
    dropHintReady:
      "Your PDF is loaded locally. Apply the watermark from the right.",
    textLabel: "Watermark text",
    fontLabel: "Font style",
    fontHelvetica: "Helvetica",
    fontHelveticaBold: "Helvetica Bold",
    fontTimes: "Times",
    fontCourier: "Courier",
    colorLabel: "Text colour",
    sizeLabel: "Text size",
    opacityLabel: "Opacity",
    anchorLabel: "Anchor point",
    anchorGroupLabel: "Watermark position",
    anchorTopLeft: "Top left",
    anchorTopCentre: "Top centre",
    anchorTopRight: "Top right",
    anchorMiddleLeft: "Middle left",
    anchorCentre: "Centre",
    anchorMiddleRight: "Middle right",
    anchorBottomLeft: "Bottom left",
    anchorBottomCentre: "Bottom centre",
    anchorBottomRight: "Bottom right",
    tiledLabel: "Diagonal Tile",
    tiledHint: "Anchor is ignored while Diagonal Tile is on.",
    pagesLabel: "Pages",
    rangeAll: "All",
    rangeOdd: "Odd",
    rangeEven: "Even",
    action: "Apply watermark",
    success: "Watermark applied. Your download has started.",
    error: "The watermark could not be applied to this PDF.",
    errorEmpty: "Enter the text you want to stamp on the pages.",
  },

  "pdf-page-numbers": {
    paneTitle: "Document",
    dropTitle: "Drop your document here",
    dropTitleReady: "Document ready",
    dropHint: "Choose a local file, a URL, or paste from your clipboard.",
    dropHintReady:
      "Your PDF is loaded locally. Choose a position and add the numbers.",
    positionLabel: "Position",
    positionBottomCentre: "Bottom centre",
    positionBottomRight: "Bottom right",
    positionBottomLeft: "Bottom left",
    positionTopRight: "Top right",
    formatLabel: "Format",
    formatSimple: "1, 2, 3",
    formatPageOf: "Page 1 of N",
    formatFraction: "1 / N",
    pageOf: "Page {number} of {total}",
    startLabel: "Start number",
    startHint: "The first page receives this number.",
    sizeLabel: "Font size",
    colorLabel: "Text colour",
    action: "Add page numbers",
    success: "Page numbers added. Your download has started.",
    error: "The page numbers could not be added to this PDF.",
  },

  "pdf-protect-password": {
    paneTitle: "Document",
    dropTitle: "Drop your document here",
    dropTitleReady: "Document ready",
    dropHint: "Choose a local file, a URL, or paste from your clipboard.",
    dropHintReady: "Your PDF is loaded locally. Set a password to encrypt it.",
    userLabel: "User password",
    userHint: "Required to open the file.",
    ownerLabel: "Owner password",
    ownerHint: "Allows changes. Leave blank to reuse the user password.",
    ownerPlaceholder: "Same as user password",
    strengthLabel: "Password strength",
    show: "Show",
    hide: "Hide",
    permissionsLabel: "Permissions",
    allowPrint: "Allow printing",
    allowCopy: "Allow copying text",
    allowEdit: "Allow editing",
    note: "PDF permissions depend on the reader respecting them. They are a convenience, not a guarantee against someone who has the file.",
    action: "Protect PDF",
    success: "PDF encrypted with AES-256. Your download has started.",
    error: "This PDF could not be encrypted. Try another document.",
    errorNoPassword: "Enter a user password to open the protected PDF.",
  },

  "pdf-unlock": {
    paneTitle: "Document",
    dropTitle: "Drop your document here",
    dropTitleReady: "Document ready",
    dropHint: "Choose a local file, a URL, or paste from your clipboard.",
    dropHintReady:
      "Your PDF is loaded locally. Enter its password to unlock it.",
    passwordLabel: "Current PDF password",
    passwordHint: "The password needed to open this document.",
    show: "Show",
    hide: "Hide",
    note: "This removes restrictions locally in your browser. Only unlock documents you own or are authorised to modify.",
    action: "Unlock PDF",
    success: "Restrictions removed. Your download has started.",
    errorWrong: "That password did not unlock the PDF. Check it and try again.",
    errorGeneric:
      "This PDF could not be unlocked. It may be damaged or use unsupported encryption.",
  },

  "pdf-metadata-editor": {
    paneTitle: "Document",
    dropTitle: "Drop your document here",
    dropTitleReady: "Document ready",
    dropHint: "Choose a local file, a URL, or paste from your clipboard.",
    dropHintReady:
      "Your PDF is loaded locally. Its current fields are filled in on the right.",
    fieldTitle: "Title",
    fieldAuthor: "Author",
    fieldSubject: "Subject",
    fieldKeywords: "Keywords",
    fieldCreator: "Creator",
    fieldProducer: "Producer",
    presentSuffix: " · present",
    presentHint: "Was set in the original document.",
    fieldsFound: "Fields found in the original:",
    fieldsNone: "none",
    fieldsReading: "(reading…)",
    stripAll: "Strip All Metadata (Privacy Wipe)",
    stripHint:
      "Clears every field and removes XMP on save. Editing a field afterwards cancels the wipe.",
    wipeActive: "Privacy wipe is active for this download.",
    action: "Save metadata",
    success: "Metadata updated. Your download has started.",
    error: "The metadata could not be written to this PDF.",
    errorRead:
      "Existing metadata could not be read; you can still enter new values.",
    cleared: "Fields cleared. XMP metadata will be removed when you save.",
  },

  "pdf-text-extractor": {
    paneTitle: "Document",
    dropTitle: "Drop a PDF here",
    dropHint:
      "Pull selectable text from every page into one plain-text document.",
    extracting: "Extracting text…",
    noText:
      "No selectable text found. Scanned PDFs need OCR before extraction works.",
    outputAria: "Extracted text preview",
    findLabel: "Find in text",
    findHint:
      "Highlights matches in the preview only. Copied and downloaded text stays exact.",
    findPlaceholder: "Search extracted text",
    matches: "{count, plural, one {# match} other {# matches}} for “{term}”",
    pageMarker: "--- Page N ---",
    pageMarkerPattern: "--- Page {page} ---",
    pageMarkerNote: "Pages are separated by {marker} markers.",
    copyAll: "Copy all text",
    copied: "Copied to clipboard",
    downloadTxt: "Download .txt",
    error: "Text could not be extracted from this PDF.",
    errorClipboard:
      "Clipboard access was blocked. Select the text to copy it.",
  },
};

/* -------------------------------------------------------------------------- */
/* Editorial example blocks for the tools that render an example section      */
/* -------------------------------------------------------------------------- */

const PAGE_EXAMPLES = {
  "pdf-to-jpg": {
    exampleTitle: "Worked example",
    exampleLabel: "A 4-page A4 PDF at 2×",
    exampleInput: "A 4-page A4 PDF, scale 2× (144 DPI), JPEG quality 85",
    exampleOutput: "4 JPG images, 1191 × 1684 px each, about 120 KB per page",
    exampleNote:
      "Two PDF points become one pixel, so an A4 page of 595.28 × 841.89 pt renders at 1191 × 1684 px.",
  },
  "pdf-to-png": {
    exampleTitle: "Worked example",
    exampleLabel: "The same PDF exported as PNG",
    exampleInput: "A 4-page A4 PDF, scale 2× (144 DPI), lossless PNG",
    exampleOutput: "4 PNG images, 1191 × 1684 px each, 5 to 10 times larger than JPG",
    exampleNote:
      "PNG keeps every pixel exactly. Use it for diagrams and line art, JPG for photographs.",
  },
  "jpg-to-pdf": {
    exampleTitle: "Worked example",
    exampleLabel: "Three photos on A4 pages",
    exampleInput: "3 JPG files, 4032 × 3024 px each, A4 portrait, no margin",
    exampleOutput: "A 3-page PDF where each photo is centred and scaled to fit",
    exampleNote:
      "Images are scaled to fit inside the page rather than cropped, so no photo is stretched.",
  },
  "pdf-text-extractor": {
    exampleTitle: "Worked example",
    exampleLabel: "Reading a two-page invoice",
    exampleInput: "A 2-page invoice PDF with selectable text",
    exampleOutput:
      "Plain text with 318 words, a page marker between the pages, and highlights for any search term",
    exampleNote:
      "Scanned pages contain only pixels, so they need OCR before any text can be extracted.",
  },
};

/* -------------------------------------------------------------------------- */

async function main() {
  const raw = await readFile(messagesPath, "utf8");
  const messages = JSON.parse(raw);

  messages.toolUi = messages.toolUi ?? {};
  messages.toolUi.pdf = PDF_UI;

  for (const [slug, ui] of Object.entries(TOOL_UI)) {
    const entry = messages.tools?.[slug];
    if (!entry) {
      throw new Error(`messages/en.json has no tools.${slug} entry`);
    }
    entry.ui = ui;
  }

  for (const [slug, page] of Object.entries(PAGE_EXAMPLES)) {
    const entry = messages.tools?.[slug];
    if (!entry?.page) {
      throw new Error(`messages/en.json has no tools.${slug}.page entry`);
    }
    Object.assign(entry.page, page);
  }

  await writeFile(messagesPath, `${JSON.stringify(messages, null, 2)}\n`, "utf8");

  console.log(
    `OK: toolUi.pdf (${Object.keys(PDF_UI).length} keys), ` +
      `${Object.keys(TOOL_UI).length} tool ui blocks, ` +
      `${Object.keys(PAGE_EXAMPLES).length} example blocks`,
  );
}

await main();
