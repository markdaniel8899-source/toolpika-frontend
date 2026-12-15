import type { Translate } from "@/lib/tools/translate";
import { NEW_TOOL_QUICK_ANSWERS, REFERENCE_CONTENT } from "@/lib/tools/reference-content";

/**
 * Flexible, module-based content model.
 *
 * A tool page is a list of sections, not a fixed seven-block template. Each
 * tool can include, omit or reorder modules based on what that tool actually
 * needs, which keeps pages from competing for the same generic copy.
 */
export type ContentSectionKind =
  | "definition"
  | "steps"
  | "guidance"
  | "example"
  | "facts"
  | "useCases"
  | "mistakes"
  | "faq";

export interface TextPair {
  title: string;
  body: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export type ContentSection =
  | {
      kind: "definition";
      id: string;
      title: string;
      /** A concise, quotable answer shown before the detail (AEO/GEO). */
      answer: string;
      paragraphs: string[];
    }
  | { kind: "steps"; id: string; title: string; items: string[] }
  | {
      kind: "guidance";
      id: string;
      title: string;
      paragraphs: string[];
    }
  | {
      kind: "example";
      id: string;
      title: string;
      label: string;
      input: string;
      output: string;
      note: string;
    }
  | { kind: "facts"; id: string; title: string; items: TextPair[] }
  | {
      kind: "points";
      id: string;
      title: string;
      items: TextPair[];
      tone?: "warning";
      /** Optional limit list rendered inside the same section. */
      limitsTitle?: string;
      limits?: string[];
    }
  | { kind: "faq"; id: string; title: string; items: FaqItem[] };

/**
 * Short, answer-first line for the Quick facts block. Longer than a label,
 * shorter than the hero lede, so search and answer engines get one clear claim.
 */
function quickAnswerFrom(directAnswer: string): string {
  const firstSentence = directAnswer.split(/\.\s/u)[0] ?? directAnswer;
  if (firstSentence.length <= 88) {
    return firstSentence.replace(/[.,;:]$/u, "") + ".";
  }
  const clipped = firstSentence.slice(0, 88);
  const lastComma = clipped.lastIndexOf(",");
  const base = lastComma > 48
    ? clipped.slice(0, lastComma)
    : clipped.replace(/\s+\S*$/u, "");
  return base.replace(/[.,;:]$/u, "") + ".";
}

export interface ToolPageContent {
  byline: string;
  /** Two to two-and-a-half lines under the page heading. */
  directAnswer: string;
  /** Compact answer-first line used by the Quick facts panel. */
  quickAnswer: string;
  aboutTitle: string;
  contextualLink: string;
  /** Long-tail intents this page is uniquely allowed to target. */
  searchIntents: string[];
  sections: ContentSection[];

  // Legacy flat fields are retained for schema builders and older callers.
  whatIsTitle: string;
  whatIsParagraphs: string[];
  howToTitle: string;
  howToSteps: string[];
  guidanceTitle: string;
  guidanceParagraphs: string[];
  exampleTitle: string;
  exampleLabel: string;
  exampleInput: string;
  exampleOutput: string;
  exampleNote: string;
  featuresTitle: string;
  features: TextPair[];
  useCasesTitle: string;
  useCases: TextPair[];
  mistakesTitle: string;
  mistakes: TextPair[];
  limitsTitle: string;
  limits: string[];
  faqTitle: string;
  faqs: FaqItem[];
  trustTitle: string;
  trustBody: string;
}

/** Slugs with a dedicated, hand-written template page. */
const WITH_FULL_CONTENT = new Set([
  "word-counter",
  "case-converter",
  "image-compressor",
  "json-formatter",
  "unit-converter",
  "password-generator",
  "url-encoder",
  "base64-encoder",
  "json-to-csv",
  "markdown-to-html",
  "color-converter",
  "number-base-converter",
  "timestamp-converter",
  "data-storage-converter",
  "slug-generator",
  "yaml-to-json",
  "lorem-ipsum-generator",
  "text-diff-checker",
  "uuid-generator",
  "jwt-decoder",
  "regex-tester",
  "percentage-calculator",
  "aspect-ratio-calculator",
  "utm-builder",
  "hash-generator",
  "image-resizer",
  "remove-duplicate-lines",
  "sort-text-lines",
  "find-and-replace-text",
  "character-frequency-counter",
  "readability-score-checker",
  "html-formatter",
  "css-formatter",
  "css-minifier",
  "js-minifier",
  "sql-formatter",
  "cron-expression-generator",
  "hmac-generator",
  "random-string-generator",
  "meta-tag-generator",
  "keyword-density-checker",
  "open-graph-generator",
  "compound-interest-calculator",
  "loan-emi-calculator",
  "bmi-calculator",
  "pomodoro-timer",
  "coffee-calories-calculator",
  "meal-calories-calculator",
  "water-intake-calculator",
  "sleep-cycle-calculator",
  "tdee-calculator",
  "protein-target-calculator",
  "tip-bill-split-calculator",
  "discount-calculator",
  "profit-margin-calculator",
  "reading-time-calculator",
  "calorie-deficit-calculator",
  "drink-calories-calculator",
  "walking-calories-calculator",
  "recipe-scaler-calculator",
  "freelance-rate-calculator",
  "break-even-calculator",
  "rent-vs-buy-calculator",
  "video-size-calculator",
  "date-countdown-calculator",
  "age-calculator",
  "sales-tax-calculator",
  "savings-goal-calculator",
  "fuel-cost-calculator",
  "cooking-converter",
  "stopwatch-timer",
  "electricity-bill-calculator",
  "due-date-calculator",
  "text-repeater",
  "reverse-text",
  "image-format-converter",
  "image-cropper",
  "image-to-base64",
  "exif-metadata-remover",
  "image-color-picker",
  "json-to-typescript",
  "svg-optimizer",
  "css-shadow-generator",
  "css-gradient-generator",
  "robots-txt-generator",
  "chmod-calculator",
  "url-parser",
  "password-strength-checker",
  "bcrypt-generator",
  "aes-text-encryptor",
  "xml-to-json",
  "html-entity-encoder",
  "roman-numeral-converter",
  "ppi-calculator",
  "unicode-inspector",
  "fancy-text-generator",
  "line-prefix-suffix",
  "gpa-calculator",
  "roi-calculator",
  "timezone-converter",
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
  "pdf-merger",
  "pdf-splitter",
  "pdf-compressor",
  "pdf-to-jpg",
  "pdf-to-png",
  "jpg-to-pdf",
  "pdf-rotate-pages",
  "pdf-delete-reorder",
  "pdf-watermark",
  "pdf-page-numbers",
  "pdf-protect-password",
  "pdf-unlock",
  "pdf-metadata-editor",
  "pdf-text-extractor",
  "avif-to-png",
  "avif-metadata-inspector",
  "icc-profile-checker",
  "print-dpi-validator",
  "ico-icns-generator",
  "exif-gps-viewer",
  "heic-exif-inspector",
  "html-secret-scanner",
  "csp-analyzer",
  "nginx-security-linter",
  "protobuf-raw-decoder",
  "ci-yaml-validator",
  "api-schema-inspector",
  "wcag-contrast-reporter",
  "restaurant-food-cost-calculator",
  "landed-cost-estimator",
  "csv-to-json",
  "json-to-yaml",
  "json-to-xml",
  "ascii-hex-converter",
  "base64-to-image",
  "js-beautifier",
  "html-minifier",
  "sql-minifier",
  "xml-formatter",
  "webp-to-jpg",
  "png-to-webp",
  "image-border-adder",
  "color-blindness-simulator",
  "pdf-signature",
  "pdf-cropper",
  "pdf-grayscale",
  "pdf-to-markdown",
  "pdf-diff-checker",
  "ssl-cert-decoder",
  "sri-hash-generator",
  "ssh-key-inspector",
  "cors-header-generator",
  "markdown-table-generator",
  "whitespace-cleaner",
  "list-randomizer",
  "byte-length-counter",
  "css-unit-converter",
  "salary-hourly-calculator",
  "cagr-calculator",
  "mortgage-calculator",
  "business-days-calculator",
  "audio-trimmer",
  "audio-merger",
  "audio-volume-booster",
  "audio-speed-changer",
  "voice-recorder",
  "audio-converter",
  "audio-fade-editor",
  "audio-channel-splitter",
  "audio-silence-remover",
  "tone-generator",
  "video-to-audio",
  "video-frame-extractor",
  "video-trimmer",
  "video-mute",
  "video-speed-changer",
  "video-metadata-inspector",
  "webcam-tester",
  "screen-recorder",
  "subtitle-converter",
  "video-safe-zone-checker",
]);

/** Tools with an explicit long-tail intent list in their messages. */
const WITH_SEARCH_INTENTS = new Set([
  "word-counter",
  "lorem-ipsum-generator",
  "text-diff-checker",
  "uuid-generator",
  "jwt-decoder",
  "regex-tester",
  "percentage-calculator",
  "aspect-ratio-calculator",
  "utm-builder",
  "hash-generator",
  "image-resizer",
  "remove-duplicate-lines",
  "sort-text-lines",
  "sql-formatter",
  "js-minifier",
  "cron-expression-generator",
  "hmac-generator",
  "random-string-generator",
  "pomodoro-timer",
  "age-calculator",
  "sales-tax-calculator",
  "savings-goal-calculator",
  "fuel-cost-calculator",
  "cooking-converter",
  "stopwatch-timer",
  "electricity-bill-calculator",
  "due-date-calculator",
  "text-repeater",
  "reverse-text",
  // PDF tools ship an explicit long-tail intent list with their editorial copy.
  "pdf-merger",
  "pdf-splitter",
  "pdf-compressor",
  "pdf-to-jpg",
  "pdf-to-png",
  "jpg-to-pdf",
  "pdf-rotate-pages",
  "pdf-delete-reorder",
  "pdf-watermark",
  "pdf-page-numbers",
  "pdf-protect-password",
  "pdf-unlock",
  "pdf-metadata-editor",
  "pdf-text-extractor",
  "avif-to-png",
  "avif-metadata-inspector",
  "icc-profile-checker",
  "print-dpi-validator",
  "ico-icns-generator",
  "exif-gps-viewer",
  "heic-exif-inspector",
  "html-secret-scanner",
  "csp-analyzer",
  "nginx-security-linter",
  "protobuf-raw-decoder",
  "ci-yaml-validator",
  "api-schema-inspector",
  "wcag-contrast-reporter",
  "restaurant-food-cost-calculator",
  "landed-cost-estimator",
  "webp-to-jpg",
  "png-to-webp",
  "image-border-adder",
  "color-blindness-simulator",
  "pdf-signature",
  "pdf-cropper",
  "pdf-grayscale",
  "pdf-to-markdown",
  "pdf-diff-checker",
  "ssl-cert-decoder",
  "sri-hash-generator",
  "ssh-key-inspector",
  "cors-header-generator",
  "markdown-table-generator",
  "whitespace-cleaner",
  "list-randomizer",
  "byte-length-counter",
  "css-unit-converter",
  "salary-hourly-calculator",
  "cagr-calculator",
  "mortgage-calculator",
  "business-days-calculator",
  "audio-trimmer",
  "audio-merger",
  "audio-volume-booster",
  "audio-speed-changer",
  "voice-recorder",
  "audio-converter",
  "audio-fade-editor",
  "audio-channel-splitter",
  "audio-silence-remover",
  "tone-generator",
  "video-to-audio",
  "video-frame-extractor",
  "video-trimmer",
  "video-mute",
  "video-speed-changer",
  "video-metadata-inspector",
  "webcam-tester",
  "screen-recorder",
  "subtitle-converter",
  "video-safe-zone-checker",
]);

/**
 * Default section order. Overrides let a tool drop modules it does not need
 * (for example, a password generator has no meaningful syntax example).
 */
const DEFAULT_PLAN: ContentSectionKind[] = [
  "definition",
  "steps",
  "example",
  "facts",
  "useCases",
  "mistakes",
  "faq",
];

const SECTION_PLANS: Record<string, ContentSectionKind[]> = {
  "word-counter": ["definition", "steps", "example", "facts", "useCases", "mistakes", "faq"],
  "case-converter": ["definition", "steps", "example", "useCases", "mistakes", "faq"],
  "image-compressor": ["definition", "steps", "facts", "useCases", "mistakes", "faq"],
  "json-formatter": ["definition", "steps", "example", "facts", "mistakes", "faq"],
  "unit-converter": ["definition", "steps", "example", "useCases", "mistakes", "faq"],
  "password-generator": ["definition", "steps", "facts", "mistakes", "faq"],
  "url-encoder": ["definition", "steps", "example", "mistakes", "faq"],
  "base64-encoder": ["definition", "steps", "example", "mistakes", "faq"],
  "json-to-csv": ["definition", "steps", "example", "facts", "useCases", "mistakes", "faq"],
  "markdown-to-html": ["definition", "steps", "example", "useCases", "mistakes", "faq"],
  "color-converter": ["definition", "steps", "example", "facts", "mistakes", "faq"],
  "number-base-converter": ["definition", "steps", "example", "mistakes", "faq"],
  "timestamp-converter": ["definition", "steps", "example", "useCases", "mistakes", "faq"],
  "data-storage-converter": ["definition", "steps", "example", "mistakes", "faq"],
  "slug-generator": ["definition", "steps", "example", "useCases", "mistakes", "faq"],
  "yaml-to-json": ["definition", "steps", "example", "facts", "mistakes", "faq"],
  "lorem-ipsum-generator": ["definition", "steps", "example", "mistakes", "faq"],
  "text-diff-checker": ["definition", "example", "steps", "mistakes", "faq"],
  "uuid-generator": ["definition", "facts", "steps", "mistakes", "faq"],
  "jwt-decoder": ["definition", "example", "facts", "mistakes", "faq"],
  "regex-tester": ["definition", "steps", "example", "facts", "mistakes", "faq"],
  "percentage-calculator": ["definition", "example", "steps", "useCases", "mistakes", "faq"],
  "aspect-ratio-calculator": ["definition", "steps", "useCases", "mistakes", "faq"],
  "utm-builder": ["definition", "facts", "steps", "example", "mistakes", "faq"],
  "hash-generator": ["definition", "facts", "example", "mistakes", "faq"],
  "image-resizer": ["definition", "facts", "steps", "mistakes", "faq"],
  "remove-duplicate-lines": ["definition", "steps", "example", "mistakes", "faq"],
  "sort-text-lines": ["definition", "example", "steps", "mistakes", "faq"],
  "find-and-replace-text": ["definition", "steps", "example", "facts", "mistakes", "faq"],
  "character-frequency-counter": ["definition", "facts", "steps", "mistakes", "faq"],
  "readability-score-checker": ["definition", "steps", "useCases", "mistakes", "faq"],
  "html-formatter": ["definition", "example", "steps", "facts", "mistakes", "faq"],
  "css-formatter": ["definition", "steps", "facts", "mistakes", "faq"],
  "css-minifier": ["definition", "facts", "steps", "mistakes", "faq"],
  "js-minifier": ["definition", "steps", "facts", "mistakes", "faq"],
  "sql-formatter": ["definition", "example", "steps", "mistakes", "faq"],
  "cron-expression-generator": ["definition", "facts", "steps", "example", "mistakes", "faq"],
  "hmac-generator": ["definition", "steps", "facts", "mistakes", "faq"],
  "random-string-generator": ["definition", "facts", "steps", "mistakes", "faq"],
  "meta-tag-generator": ["definition", "example", "steps", "facts", "mistakes", "faq"],
  "keyword-density-checker": ["definition", "steps", "useCases", "mistakes", "faq"],
  "open-graph-generator": ["definition", "example", "facts", "mistakes", "faq"],
  "compound-interest-calculator": ["definition", "steps", "example", "useCases", "mistakes", "faq"],
  "loan-emi-calculator": ["definition", "example", "steps", "facts", "mistakes", "faq"],
  "bmi-calculator": ["definition", "steps", "facts", "mistakes", "faq"],
  "pomodoro-timer": ["definition", "useCases", "steps", "mistakes", "faq"],
  "coffee-calories-calculator": ["definition", "example", "guidance", "facts", "faq"],
  "meal-calories-calculator": ["definition", "steps", "guidance", "example", "faq"],
  "water-intake-calculator": ["definition", "steps", "guidance", "facts", "faq"],
  "sleep-cycle-calculator": ["definition", "example", "steps", "guidance", "faq"],
  "tdee-calculator": ["definition", "facts", "steps", "guidance", "faq"],
  "protein-target-calculator": ["definition", "steps", "guidance", "facts", "faq"],
  "tip-bill-split-calculator": ["definition", "steps", "guidance", "example", "faq"],
  "discount-calculator": ["definition", "example", "steps", "guidance", "faq"],
  "profit-margin-calculator": ["definition", "facts", "example", "guidance", "faq"],
  "reading-time-calculator": ["definition", "steps", "guidance", "facts", "faq"],
  "calorie-deficit-calculator": ["definition", "steps", "guidance", "example", "faq"],
  "drink-calories-calculator": ["definition", "facts", "steps", "guidance", "faq"],
  "walking-calories-calculator": ["definition", "steps", "guidance", "facts", "faq"],
  "recipe-scaler-calculator": ["definition", "example", "steps", "guidance", "faq"],
  "freelance-rate-calculator": ["definition", "steps", "guidance", "facts", "faq"],
  "break-even-calculator": ["definition", "example", "guidance", "facts", "faq"],
  "rent-vs-buy-calculator": ["definition", "facts", "example", "guidance", "faq"],
  "video-size-calculator": ["definition", "facts", "steps", "guidance", "faq"],
  "date-countdown-calculator": ["definition", "steps", "guidance", "example", "faq"],
  "age-calculator": ["definition", "steps", "guidance", "example", "facts", "faq"],
  "sales-tax-calculator": ["definition", "example", "steps", "guidance", "facts", "faq"],
  "savings-goal-calculator": ["definition", "steps", "guidance", "example", "useCases", "faq"],
  "fuel-cost-calculator": ["definition", "facts", "steps", "guidance", "example", "faq"],
  "cooking-converter": ["definition", "example", "facts", "guidance", "useCases", "faq"],
  "stopwatch-timer": ["definition", "useCases", "steps", "guidance", "facts", "faq"],
  "electricity-bill-calculator": ["definition", "steps", "guidance", "example", "facts", "faq"],
  "due-date-calculator": ["definition", "facts", "guidance", "steps", "example", "faq"],
  "text-repeater": ["definition", "steps", "example", "guidance", "useCases", "faq"],
  "reverse-text": ["definition", "example", "facts", "guidance", "steps", "faq"],
  "image-format-converter": ["definition", "steps", "guidance", "example", "facts", "useCases", "faq"],
  "image-cropper": ["definition", "steps", "guidance", "example", "facts", "useCases", "faq"],
  "image-to-base64": ["definition", "example", "steps", "guidance", "facts", "faq"],
  "exif-metadata-remover": ["definition", "facts", "steps", "guidance", "example", "faq"],
  "image-color-picker": ["definition", "example", "facts", "guidance", "useCases", "faq"],
  "json-to-typescript": ["definition", "example", "steps", "guidance", "facts", "faq"],
  "svg-optimizer": ["definition", "steps", "example", "guidance", "facts", "faq"],
  "css-shadow-generator": ["definition", "useCases", "steps", "guidance", "example", "faq"],
  "css-gradient-generator": ["definition", "example", "steps", "guidance", "facts", "faq"],
  "robots-txt-generator": ["definition", "steps", "guidance", "example", "useCases", "faq"],
  "chmod-calculator": ["definition", "facts", "example", "guidance", "steps", "faq"],
  "url-parser": ["definition", "steps", "example", "guidance", "facts", "faq"],
  "password-strength-checker": ["definition", "facts", "steps", "guidance", "useCases", "faq"],
  "bcrypt-generator": ["definition", "facts", "guidance", "steps", "example", "faq"],
  "aes-text-encryptor": ["definition", "steps", "guidance", "facts", "example", "faq"],
  "xml-to-json": ["definition", "steps", "example", "guidance", "facts", "faq"],
  "html-entity-encoder": ["definition", "example", "facts", "guidance", "steps", "faq"],
  "roman-numeral-converter": ["definition", "example", "guidance", "facts", "faq"],
  "ppi-calculator": ["definition", "steps", "guidance", "example", "useCases", "faq"],
  "unicode-inspector": ["definition", "facts", "steps", "guidance", "example", "faq"],
  "fancy-text-generator": ["definition", "example", "facts", "guidance", "useCases", "faq"],
  "line-prefix-suffix": ["definition", "steps", "example", "guidance", "useCases", "faq"],
  "gpa-calculator": ["definition", "facts", "steps", "guidance", "example", "faq"],
  "roi-calculator": ["definition", "example", "steps", "guidance", "facts", "faq"],
  "timezone-converter": ["definition", "useCases", "steps", "guidance", "example", "faq"],

  "image-watermark": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "image-blur-redact": ["definition","facts","steps","useCases","mistakes","faq"],
  "photo-filters": ["definition","steps","example","facts","useCases","faq"],
  "image-rotate-flip": ["definition","facts","steps","guidance","mistakes","faq"],
  "image-collage-maker": ["definition","steps","facts","useCases","faq"],
  "meme-generator": ["definition","example","steps","facts","useCases","faq"],
  "favicon-generator": ["definition","facts","steps","guidance","useCases","faq"],
  "svg-to-png": ["definition","steps","example","facts","mistakes","faq"],
  "svg-to-jpg": ["definition","facts","steps","useCases","mistakes","faq"],
  "svg-to-webp": ["definition","guidance","facts","steps","example","faq"],
  "heic-to-jpg": ["definition","steps","facts","useCases","mistakes","faq"],
  "heic-to-png": ["definition","facts","guidance","steps","example","faq"],
  "image-upscaler": ["definition","steps","guidance","facts","useCases","faq"],
  "image-frame-mockup": ["definition","useCases","steps","facts","mistakes","faq"],
  "image-grid-splitter": ["definition","example","steps","facts","useCases","faq"],
  "image-metadata-viewer": ["definition","facts","steps","guidance","example","faq"],
  "placeholder-image-generator": ["definition","example","facts","useCases","steps","faq"],
  "grayscale-duotone": ["definition","steps","guidance","facts","useCases","faq"],
  "gif-frame-extractor": ["definition","steps","example","facts","useCases","mistakes","faq"],

  "pdf-merger": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-splitter": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-compressor": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-to-jpg": ["definition","steps","example","facts","useCases","mistakes","faq"],
  "pdf-to-png": ["definition","steps","example","facts","useCases","mistakes","faq"],
  "jpg-to-pdf": ["definition","steps","example","facts","useCases","mistakes","faq"],
  "pdf-rotate-pages": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-delete-reorder": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-watermark": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-page-numbers": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-protect-password": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-unlock": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-metadata-editor": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-text-extractor": ["definition","steps","example","facts","useCases","mistakes","faq"],
  "avif-to-png": ["definition","steps","guidance","example","facts","useCases","mistakes","faq"],
  "avif-metadata-inspector": ["definition","facts","steps","guidance","useCases","mistakes","faq"],
  "icc-profile-checker": ["definition","facts","steps","guidance","example","useCases","faq"],
  "print-dpi-validator": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "ico-icns-generator": ["definition","steps","example","guidance","facts","useCases","faq"],
  "exif-gps-viewer": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "heic-exif-inspector": ["definition","facts","steps","guidance","example","useCases","faq"],
  "html-secret-scanner": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "csp-analyzer": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "nginx-security-linter": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "protobuf-raw-decoder": ["definition","example","steps","guidance","facts","useCases","faq"],
  "ci-yaml-validator": ["definition","example","steps","guidance","facts","useCases","faq"],
  "api-schema-inspector": ["definition","example","steps","guidance","facts","useCases","faq"],
  "wcag-contrast-reporter": ["definition","example","steps","guidance","facts","useCases","faq"],
  "restaurant-food-cost-calculator": ["definition","example","guidance","facts","useCases","faq"],
  "landed-cost-estimator": ["definition","example","guidance","facts","useCases","faq"],

  "csv-to-json": ["definition","example","steps","facts","useCases","mistakes","faq"],
  "json-to-yaml": ["definition","example","steps","facts","useCases","mistakes","faq"],
  "json-to-xml": ["definition","example","steps","facts","useCases","mistakes","faq"],
  "ascii-hex-converter": ["definition","example","steps","facts","useCases","mistakes","faq"],
  "base64-to-image": ["definition","example","steps","guidance","facts","useCases","faq"],
  "js-beautifier": ["definition","example","steps","facts","useCases","mistakes","faq"],
  "html-minifier": ["definition","example","steps","facts","useCases","mistakes","faq"],
  "sql-minifier": ["definition","example","steps","facts","useCases","mistakes","faq"],
  "xml-formatter": ["definition","example","steps","facts","useCases","mistakes","faq"],
  "webp-to-jpg": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "png-to-webp": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "image-border-adder": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "color-blindness-simulator": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-signature": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-cropper": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-grayscale": ["definition","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-to-markdown": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "pdf-diff-checker": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "ssl-cert-decoder": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "sri-hash-generator": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "ssh-key-inspector": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "cors-header-generator": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "markdown-table-generator": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "whitespace-cleaner": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "list-randomizer": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "byte-length-counter": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "css-unit-converter": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "salary-hourly-calculator": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "cagr-calculator": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "mortgage-calculator": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "business-days-calculator": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "audio-trimmer": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "audio-merger": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "audio-volume-booster": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "audio-speed-changer": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "voice-recorder": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "audio-converter": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "audio-fade-editor": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "audio-channel-splitter": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "audio-silence-remover": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "tone-generator": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "video-to-audio": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "video-frame-extractor": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "video-trimmer": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "video-mute": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "video-speed-changer": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "video-metadata-inspector": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "webcam-tester": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "screen-recorder": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "subtitle-converter": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
  "video-safe-zone-checker": ["definition","example","steps","guidance","facts","useCases","mistakes","faq"],
};

function lines(value: string): string[] {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

function pairs(value: string): TextPair[] {
  return lines(value).map((line) => {
    const split = line.indexOf("::");
    if (split < 0) return { title: line, body: "" };
    return { title: line.slice(0, split).trim(), body: line.slice(split + 2).trim() };
  });
}

function qa(value: string): FaqItem[] {
  return pairs(value).map((item) => ({ question: item.title, answer: item.body }));
}

function buildSections(
  slug: string,
  content: Omit<ToolPageContent, "sections">,
): ContentSection[] {
  const plan = SECTION_PLANS[slug] ?? DEFAULT_PLAN;

  const builders: Record<ContentSectionKind, () => ContentSection | null> = {
    definition: () => ({
      kind: "definition",
      id: "what-is",
      title: content.whatIsTitle,
      answer: content.whatIsParagraphs[0] ?? content.directAnswer,
      paragraphs: content.whatIsParagraphs.slice(1),
    }),
    steps: () => ({
      kind: "steps",
      id: "how-to",
      title: content.howToTitle,
      items: content.howToSteps,
    }),
    guidance: () => ({
      kind: "guidance",
      id: "putting-it-to-work",
      title: content.guidanceTitle,
      paragraphs: content.guidanceParagraphs,
    }),
    example: () => ({
      kind: "example",
      id: "example",
      title: content.exampleTitle,
      label: content.exampleLabel,
      input: content.exampleInput,
      output: content.exampleOutput,
      note: content.exampleNote,
    }),
    facts: () => ({
      kind: "facts",
      id: "features",
      title: content.featuresTitle,
      items: content.features,
    }),
    useCases: () => ({
      kind: "points",
      id: "use-cases",
      title: content.useCasesTitle,
      items: content.useCases,
    }),
    mistakes: () => ({
      kind: "points",
      id: "mistakes",
      title: content.mistakesTitle,
      items: content.mistakes,
      tone: "warning",
      limitsTitle: content.limitsTitle,
      limits: content.limits,
    }),
    faq: () => ({
      kind: "faq",
      id: "faq",
      title: content.faqTitle,
      items: content.faqs,
    }),
  };

  return plan
    .map((kind) => builders[kind]())
    .filter((section): section is ContentSection => section !== null);
}

export function getToolPageContent(t: Translate, slug: string): ToolPageContent | null {
  if (!WITH_FULL_CONTENT.has(slug)) return null;
  const k = (key: string) => `${slug}.page.${key}`;
  const plan = SECTION_PLANS[slug] ?? DEFAULT_PLAN;
  // Request only the modules this tool renders. A tool without an example or
  // use-case module has no such message keys, and asking next-intl for them
  // would log MISSING_MESSAGE during every static build.
  const needs = (kind: ContentSectionKind) => plan.includes(kind);
  const moduleText = (kind: ContentSectionKind, key: string) =>
    needs(kind) ? t(k(key)) : "";

  // Example code contains literal JSON braces, which ICU treats as malformed
  // arguments. Read those messages raw so the sample renders as written.
  const rawText = (key: string) => {
    const raw = t.raw?.(key);
    return typeof raw === "string" ? raw : t(key);
  };

  // Only tools with an explicit searchIntents key should request it. Other
  // tools derive long-tail topics from their own FAQ questions; asking next-intl
  // for a missing key logs noisy MISSING_MESSAGE errors during static builds.
  let intentText = "";
  if (WITH_SEARCH_INTENTS.has(slug)) {
    try {
      intentText = t(k("searchIntents"));
    } catch {
      // Fall back to FAQ questions below.
    }
  }

  const directAnswer = t(k("directAnswer"));
  const base: Omit<ToolPageContent, "sections"> = {
    byline: t(k("byline")),
    directAnswer,
    quickAnswer: NEW_TOOL_QUICK_ANSWERS[slug] ?? REFERENCE_CONTENT[slug]?.quickAnswer ?? quickAnswerFrom(directAnswer),
    aboutTitle: t(k("aboutTitle")),
    // Keep a stable token instead of ICU braces: the string is split around
    // the link later, and formatting `{tool}` without a value throws.
    contextualLink: t(k("contextualLink"), { tool: "%%TOOL%%" }),
    searchIntents: lines(intentText),
    whatIsTitle: t(k("whatIsTitle")),
    whatIsParagraphs: t(k("whatIs")).split(/\n\s*\n/u).map((p) => p.trim()).filter(Boolean),
    howToTitle: moduleText("steps", "howToTitle"),
    howToSteps: lines(moduleText("steps", "howTo")),
    guidanceTitle: moduleText("guidance", "guidanceTitle"),
    guidanceParagraphs: moduleText("guidance", "guidance")
      .split(/\n\s*\n/u).map((p) => p.trim()).filter(Boolean),
    exampleTitle: moduleText("example", "exampleTitle"),
    exampleLabel: moduleText("example", "exampleLabel"),
    exampleInput: needs("example") ? rawText(k("exampleInput")) : "",
    exampleOutput: needs("example") ? rawText(k("exampleOutput")) : "",
    exampleNote: moduleText("example", "exampleNote"),
    featuresTitle: moduleText("facts", "featuresTitle"),
    features: pairs(moduleText("facts", "features")),
    useCasesTitle: moduleText("useCases", "useCasesTitle"),
    useCases: pairs(moduleText("useCases", "useCases")),
    mistakesTitle: moduleText("mistakes", "mistakesTitle"),
    mistakes: pairs(moduleText("mistakes", "mistakes")),
    limitsTitle: moduleText("mistakes", "limitsTitle"),
    limits: lines(moduleText("mistakes", "limits")),
    faqTitle: t(k("faqTitle")),
    faqs: qa(t(k("faqs"))),
    trustTitle: t(k("trustTitle")),
    trustBody: t(k("trustBody")),
  };

  const searchIntents = base.searchIntents.length > 0
    ? base.searchIntents
    : base.faqs.slice(0, 4).map((faq) => faq.question);

  return { ...base, searchIntents, sections: buildSections(slug, base) };
}
