import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSiteUrl } from "@/lib/site-url";
import {
  getLiveTools,
  toolTitleKey,
  toolSeoTitleKey,
  toolSeoDescriptionKey,
} from "@/lib/tools/registry";
import {
  getVisibleTool,
  getVisibleTools,
  getVisibleToolsByCategory,
} from "@/lib/tools/visibility";
import { getToolPageContent } from "@/lib/tools/tool-content";
import { buildToolSchemas } from "@/lib/tools/tool-schema";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { FullToolPage } from "@/components/tools/full-tool-page";

const LOCALES = [
  "en", "de", "fr", "es", "pt-BR", "ru", "tr", "it", "ar", "hi",
] as const;

const OG_LOCALES: Record<string, string> = {
  en: "en_US",
  de: "de_DE",
  fr: "fr_FR",
  es: "es_ES",
  "pt-BR": "pt_BR",
  ru: "ru_RU",
  tr: "tr_TR",
  it: "it_IT",
  ar: "ar_AE",
  hi: "hi_IN",
};

/**
 * Tools a reader would realistically use next to the current task.
 * Every edge is mutual: if A lists B, B also lists A.
 */
const CURATED_RELATED: Record<string, string[]> = {
  "avif-to-png": ["avif-metadata-inspector","image-format-converter","heic-to-png","svg-to-png","image-compressor","print-dpi-validator"],
  "avif-metadata-inspector": ["avif-to-png","image-metadata-viewer","heic-exif-inspector","icc-profile-checker","exif-metadata-remover","exif-gps-viewer"],
  "icc-profile-checker": ["image-color-picker","color-converter","avif-metadata-inspector","print-dpi-validator","image-metadata-viewer"],
  "print-dpi-validator": ["ppi-calculator","image-resizer","aspect-ratio-calculator","icc-profile-checker","avif-to-png"],
  "ico-icns-generator": ["favicon-generator","svg-optimizer","image-resizer","placeholder-image-generator"],
  "exif-gps-viewer": ["heic-exif-inspector","image-metadata-viewer","exif-metadata-remover","avif-metadata-inspector"],
  "heic-exif-inspector": ["heic-to-jpg","heic-to-png","exif-gps-viewer","image-metadata-viewer","avif-metadata-inspector"],
  "html-secret-scanner": ["jwt-decoder","password-strength-checker","url-parser","base64-encoder","hash-generator","csp-analyzer","nginx-security-linter","sri-hash-generator","cors-header-generator"],
  "csp-analyzer": ["nginx-security-linter","html-secret-scanner","robots-txt-generator","meta-tag-generator","cors-header-generator","sri-hash-generator"],
  "nginx-security-linter": ["csp-analyzer","html-secret-scanner","url-parser","robots-txt-generator","cors-header-generator","sri-hash-generator"],
  "protobuf-raw-decoder": ["base64-encoder","number-base-converter","json-formatter","jwt-decoder","api-schema-inspector"],
  "ci-yaml-validator": ["yaml-to-json","json-formatter","cron-expression-generator","api-schema-inspector"],
  "api-schema-inspector": ["json-to-typescript","json-formatter","yaml-to-json","ci-yaml-validator","protobuf-raw-decoder"],
  "wcag-contrast-reporter": ["color-converter","html-formatter","image-color-picker","css-gradient-generator","color-blindness-simulator"],
  "restaurant-food-cost-calculator": ["profit-margin-calculator","percentage-calculator","recipe-scaler-calculator","break-even-calculator","landed-cost-estimator"],
  "landed-cost-estimator": ["sales-tax-calculator","profit-margin-calculator","restaurant-food-cost-calculator","percentage-calculator"],
  "word-counter": ["text-diff-checker","case-converter","lorem-ipsum-generator","markdown-to-html","url-encoder","reading-time-calculator","text-repeater","reverse-text","json-formatter","image-compressor","image-watermark","readability-score-checker","byte-length-counter"],
  "case-converter": ["slug-generator","word-counter","markdown-to-html","json-formatter","text-repeater","reverse-text","fancy-text-generator","base64-encoder","unit-converter","password-generator"],
  "image-compressor": ["image-resizer","base64-encoder","color-converter","percentage-calculator","aspect-ratio-calculator","video-size-calculator","image-format-converter","exif-metadata-remover","avif-to-png","word-counter"],
  "json-formatter": ["json-to-csv","yaml-to-json","case-converter","regex-tester","base64-encoder","timestamp-converter","json-to-typescript","xml-to-json","protobuf-raw-decoder","ci-yaml-validator","api-schema-inspector","word-counter"],
  "unit-converter": ["percentage-calculator","number-base-converter","data-storage-converter","color-converter","fuel-cost-calculator","cooking-converter","electricity-bill-calculator","case-converter","css-unit-converter"],
  "password-generator": ["hash-generator","jwt-decoder","uuid-generator","chmod-calculator","password-strength-checker","bcrypt-generator","case-converter"],
  "url-encoder": ["utm-builder","word-counter","slug-generator","base64-encoder","url-parser","html-entity-encoder"],
  "base64-encoder": ["image-compressor","json-formatter","json-to-csv","url-encoder","image-to-base64","html-secret-scanner","protobuf-raw-decoder","case-converter","number-base-converter","timestamp-converter"],
  "json-to-csv": ["json-formatter","yaml-to-json","markdown-to-html","base64-encoder","csv-to-json"],
  "markdown-to-html": ["lorem-ipsum-generator","slug-generator","word-counter","case-converter","json-to-csv","text-diff-checker","pdf-to-markdown","markdown-table-generator"],
  "color-converter": ["number-base-converter","unit-converter","image-compressor","image-resizer","image-color-picker","icc-profile-checker","wcag-contrast-reporter","aspect-ratio-calculator"],
  "number-base-converter": ["color-converter","unit-converter","data-storage-converter","uuid-generator","jwt-decoder","hash-generator","roman-numeral-converter","protobuf-raw-decoder","base64-encoder","ascii-hex-converter"],
  "timestamp-converter": ["data-storage-converter","jwt-decoder","regex-tester","json-formatter","base64-encoder"],
  "data-storage-converter": ["timestamp-converter","unit-converter","number-base-converter","image-resizer","video-size-calculator","image-format-converter"],
  "slug-generator": ["case-converter","url-encoder","markdown-to-html","utm-builder"],
  "yaml-to-json": ["regex-tester","json-formatter","json-to-csv","ci-yaml-validator","api-schema-inspector","json-to-yaml"],
  "lorem-ipsum-generator": ["markdown-to-html","word-counter"],
  "text-diff-checker": ["word-counter","markdown-to-html","regex-tester","utm-builder","pdf-diff-checker","whitespace-cleaner","markdown-table-generator"],
  "uuid-generator": ["jwt-decoder","password-generator","number-base-converter","regex-tester","list-randomizer"],
  "jwt-decoder": ["uuid-generator","timestamp-converter","password-generator","hash-generator","regex-tester","number-base-converter","html-secret-scanner","protobuf-raw-decoder","ssl-cert-decoder","ssh-key-inspector"],
  "regex-tester": ["yaml-to-json","text-diff-checker","json-formatter","timestamp-converter","jwt-decoder","uuid-generator"],
  "percentage-calculator": ["unit-converter","aspect-ratio-calculator","image-compressor","fuel-cost-calculator","electricity-bill-calculator","restaurant-food-cost-calculator","landed-cost-estimator","css-unit-converter","salary-hourly-calculator"],
  "aspect-ratio-calculator": ["image-resizer","image-compressor","percentage-calculator","ppi-calculator","print-dpi-validator","color-converter","image-rotate-flip","css-unit-converter"],
  "utm-builder": ["url-encoder","slug-generator","text-diff-checker"],
  "hash-generator": ["password-generator","jwt-decoder","number-base-converter","html-secret-scanner","sri-hash-generator","ssh-key-inspector"],
  "image-resizer": ["aspect-ratio-calculator","image-compressor","color-converter","data-storage-converter","image-format-converter","image-cropper","print-dpi-validator","ico-icns-generator","image-collage-maker","image-upscaler"],
  "remove-duplicate-lines": ["sort-text-lines","find-and-replace-text","character-frequency-counter","readability-score-checker","whitespace-cleaner","list-randomizer"],
  "sort-text-lines": ["remove-duplicate-lines","find-and-replace-text","character-frequency-counter"],
  "find-and-replace-text": ["remove-duplicate-lines","sort-text-lines","character-frequency-counter","readability-score-checker","text-repeater","line-prefix-suffix","whitespace-cleaner"],
  "character-frequency-counter": ["remove-duplicate-lines","sort-text-lines","find-and-replace-text","readability-score-checker","reading-time-calculator","unicode-inspector","byte-length-counter","list-randomizer"],
  "readability-score-checker": ["find-and-replace-text","character-frequency-counter","remove-duplicate-lines","word-counter","byte-length-counter"],
  "html-formatter": ["css-formatter","sql-formatter","css-minifier","svg-optimizer","wcag-contrast-reporter","html-minifier","xml-formatter"],
  "css-formatter": ["html-formatter","js-minifier","css-minifier","sql-formatter","css-unit-converter"],
  "css-minifier": ["css-formatter","js-minifier","html-formatter","svg-optimizer"],
  "js-minifier": ["css-minifier","css-formatter","sql-formatter","js-beautifier"],
  "sql-formatter": ["js-minifier","html-formatter","css-formatter","sql-minifier"],
  "cron-expression-generator": ["pomodoro-timer","open-graph-generator","hmac-generator","ci-yaml-validator"],
  "pomodoro-timer": ["cron-expression-generator","bmi-calculator","random-string-generator","compound-interest-calculator","loan-emi-calculator","stopwatch-timer","timezone-converter"],
  "hmac-generator": ["random-string-generator","meta-tag-generator","cron-expression-generator","aes-text-encryptor"],
  "random-string-generator": ["hmac-generator","pomodoro-timer","open-graph-generator","list-randomizer"],
  "meta-tag-generator": ["open-graph-generator","keyword-density-checker","hmac-generator","robots-txt-generator","csp-analyzer","byte-length-counter"],
  "open-graph-generator": ["meta-tag-generator","keyword-density-checker","cron-expression-generator","random-string-generator"],
  "keyword-density-checker": ["meta-tag-generator","open-graph-generator","bmi-calculator"],
  "bmi-calculator": ["keyword-density-checker","pomodoro-timer","compound-interest-calculator","loan-emi-calculator","protein-target-calculator","calorie-deficit-calculator"],
  "compound-interest-calculator": ["loan-emi-calculator","rent-vs-buy-calculator","tdee-calculator","pomodoro-timer","bmi-calculator","savings-goal-calculator","electricity-bill-calculator","gpa-calculator","roi-calculator","cagr-calculator","mortgage-calculator"],
  "loan-emi-calculator": ["compound-interest-calculator","bmi-calculator","pomodoro-timer","savings-goal-calculator","gpa-calculator","mortgage-calculator","cagr-calculator"],
  "fancy-font-generator": ["case-converter","slug-generator","lorem-ipsum-generator","reverse-text"],
  "five-letter-word-finder": ["word-counter","lorem-ipsum-generator","reading-time-calculator","recipe-scaler-calculator"],
  "random-choice-picker": ["password-generator","lorem-ipsum-generator"],
  "word-scramble-solver": ["lorem-ipsum-generator","recipe-scaler-calculator"],
  "personality-quiz": ["password-generator"],
  "coffee-calories-calculator": ["drink-calories-calculator","meal-calories-calculator","water-intake-calculator","cooking-converter"],
  "drink-calories-calculator": ["coffee-calories-calculator","water-intake-calculator","walking-calories-calculator"],
  "meal-calories-calculator": ["coffee-calories-calculator","protein-target-calculator","recipe-scaler-calculator","cooking-converter"],
  "protein-target-calculator": ["meal-calories-calculator","tdee-calculator","bmi-calculator"],
  "recipe-scaler-calculator": ["meal-calories-calculator","cooking-converter","restaurant-food-cost-calculator"],
  "water-intake-calculator": ["coffee-calories-calculator","sleep-cycle-calculator","walking-calories-calculator","calorie-deficit-calculator","drink-calories-calculator","date-countdown-calculator","due-date-calculator"],
  "walking-calories-calculator": ["water-intake-calculator","drink-calories-calculator","calorie-deficit-calculator"],
  "sleep-cycle-calculator": ["water-intake-calculator","date-countdown-calculator","tdee-calculator","age-calculator","stopwatch-timer","due-date-calculator"],
  "date-countdown-calculator": ["sleep-cycle-calculator","reading-time-calculator","water-intake-calculator","age-calculator","due-date-calculator","stopwatch-timer","timezone-converter","business-days-calculator"],
  "tdee-calculator": ["protein-target-calculator","calorie-deficit-calculator","sleep-cycle-calculator","freelance-rate-calculator","compound-interest-calculator"],
  "calorie-deficit-calculator": ["tdee-calculator","bmi-calculator","water-intake-calculator","walking-calories-calculator"],
  "tip-bill-split-calculator": ["discount-calculator","profit-margin-calculator","freelance-rate-calculator","sales-tax-calculator"],
  "discount-calculator": ["tip-bill-split-calculator","break-even-calculator","profit-margin-calculator","sales-tax-calculator"],
  "profit-margin-calculator": ["tip-bill-split-calculator","discount-calculator","break-even-calculator","freelance-rate-calculator","sales-tax-calculator","restaurant-food-cost-calculator","landed-cost-estimator","salary-hourly-calculator"],
  "break-even-calculator": ["profit-margin-calculator","freelance-rate-calculator","discount-calculator","rent-vs-buy-calculator","savings-goal-calculator","roi-calculator","restaurant-food-cost-calculator"],
  "freelance-rate-calculator": ["profit-margin-calculator","break-even-calculator","tdee-calculator","tip-bill-split-calculator","sales-tax-calculator","salary-hourly-calculator"],
  "reading-time-calculator": ["character-frequency-counter","date-countdown-calculator","word-counter","age-calculator","stopwatch-timer","text-repeater","reverse-text"],
  "rent-vs-buy-calculator": ["break-even-calculator","compound-interest-calculator","video-size-calculator","savings-goal-calculator","mortgage-calculator"],
  "video-size-calculator": ["data-storage-converter","rent-vs-buy-calculator","image-compressor","fuel-cost-calculator","image-format-converter"],
  "age-calculator": ["date-countdown-calculator","due-date-calculator","sleep-cycle-calculator","reading-time-calculator","timezone-converter","business-days-calculator"],
  "sales-tax-calculator": ["tip-bill-split-calculator","discount-calculator","profit-margin-calculator","freelance-rate-calculator","landed-cost-estimator"],
  "savings-goal-calculator": ["compound-interest-calculator","loan-emi-calculator","break-even-calculator","rent-vs-buy-calculator","cagr-calculator"],
  "fuel-cost-calculator": ["electricity-bill-calculator","unit-converter","percentage-calculator","video-size-calculator"],
  "cooking-converter": ["recipe-scaler-calculator","unit-converter","coffee-calories-calculator","meal-calories-calculator"],
  "stopwatch-timer": ["pomodoro-timer","date-countdown-calculator","reading-time-calculator","sleep-cycle-calculator"],
  "electricity-bill-calculator": ["fuel-cost-calculator","compound-interest-calculator","unit-converter","percentage-calculator"],
  "due-date-calculator": ["date-countdown-calculator","age-calculator","sleep-cycle-calculator","water-intake-calculator","business-days-calculator"],
  "text-repeater": ["reverse-text","word-counter","case-converter","find-and-replace-text","line-prefix-suffix"],
  "reverse-text": ["text-repeater","case-converter","word-counter"],
  "image-format-converter": ["image-compressor","image-resizer","data-storage-converter","video-size-calculator","avif-to-png","heic-to-jpg","gif-frame-extractor","webp-to-jpg","png-to-webp"],
  "image-cropper": ["image-resizer","image-format-converter","image-compressor","image-grid-splitter","image-border-adder"],
  "image-to-base64": ["base64-encoder","image-format-converter","json-to-csv","base64-to-image"],
  "exif-metadata-remover": ["image-compressor","image-format-converter","image-color-picker","avif-metadata-inspector","exif-gps-viewer","image-blur-redact","image-metadata-viewer"],
  "image-color-picker": ["color-converter","image-format-converter","css-gradient-generator","icc-profile-checker","wcag-contrast-reporter","photo-filters"],
  "json-to-typescript": ["json-formatter","json-to-csv","xml-to-json","api-schema-inspector"],
  "svg-optimizer": ["css-minifier","html-formatter","css-gradient-generator","ico-icns-generator"],
  "css-shadow-generator": ["css-gradient-generator","css-formatter","color-converter","css-gradient-generator"],
  "css-gradient-generator": ["css-shadow-generator","color-converter","image-color-picker","css-shadow-generator","wcag-contrast-reporter","css-unit-converter"],
  "robots-txt-generator": ["meta-tag-generator","open-graph-generator","keyword-density-checker","csp-analyzer","nginx-security-linter"],
  "chmod-calculator": ["password-generator","uuid-generator","password-strength-checker"],
  "url-parser": ["url-encoder","utm-builder","html-entity-encoder","html-secret-scanner","nginx-security-linter"],
  "password-strength-checker": ["password-generator","bcrypt-generator","aes-text-encryptor","html-secret-scanner"],
  "bcrypt-generator": ["password-strength-checker","hmac-generator","password-generator"],
  "aes-text-encryptor": ["hmac-generator","hash-generator","password-strength-checker"],
  "xml-to-json": ["json-formatter","json-to-typescript","json-to-xml","xml-formatter"],
  "html-entity-encoder": ["url-encoder","base64-encoder","unicode-inspector"],
  "roman-numeral-converter": ["number-base-converter","percentage-calculator","unit-converter"],
  "ppi-calculator": ["aspect-ratio-calculator","image-resizer","image-cropper","print-dpi-validator"],
  "unicode-inspector": ["character-frequency-counter","word-counter","html-entity-encoder"],
  "fancy-text-generator": ["case-converter","text-repeater","line-prefix-suffix"],
  "line-prefix-suffix": ["text-repeater","fancy-text-generator","find-and-replace-text"],
  "gpa-calculator": ["roi-calculator","compound-interest-calculator","loan-emi-calculator"],
  "roi-calculator": ["gpa-calculator","break-even-calculator","compound-interest-calculator","cagr-calculator"],
  "timezone-converter": ["date-countdown-calculator","age-calculator","pomodoro-timer"],
  "image-watermark": ["image-blur-redact","meme-generator","photo-filters","image-compressor","exif-metadata-remover","word-counter"],
  "image-blur-redact": ["image-watermark","exif-metadata-remover","photo-filters","image-cropper"],
  "photo-filters": ["grayscale-duotone","image-color-picker","image-upscaler","image-watermark","image-format-converter"],
  "image-rotate-flip": ["image-cropper","image-resizer","aspect-ratio-calculator","image-upscaler"],
  "image-collage-maker": ["image-grid-splitter","image-frame-mockup","image-resizer","placeholder-image-generator"],
  "meme-generator": ["image-watermark","photo-filters","image-frame-mockup","image-cropper"],
  "favicon-generator": ["svg-to-png","svg-to-webp","image-resizer","image-format-converter","ico-icns-generator"],
  "svg-to-png": ["svg-to-jpg","svg-to-webp","favicon-generator","image-format-converter","avif-to-png"],
  "svg-to-jpg": ["svg-to-png","svg-to-webp","image-compressor"],
  "svg-to-webp": ["svg-to-png","svg-to-jpg","favicon-generator","image-format-converter"],
  "heic-to-jpg": ["heic-to-png","image-format-converter","image-compressor","heic-exif-inspector"],
  "heic-to-png": ["heic-to-jpg","image-format-converter","image-resizer","avif-to-png","heic-exif-inspector"],
  "image-upscaler": ["image-resizer","photo-filters","image-compressor"],
  "image-frame-mockup": ["image-collage-maker","image-grid-splitter","image-resizer"],
  "image-grid-splitter": ["image-cropper","image-collage-maker","image-resizer"],
  "image-metadata-viewer": ["exif-metadata-remover","ppi-calculator","image-format-converter","avif-metadata-inspector","icc-profile-checker","exif-gps-viewer","heic-exif-inspector"],
  "placeholder-image-generator": ["image-collage-maker","favicon-generator","color-converter","ico-icns-generator"],
  "grayscale-duotone": ["photo-filters","image-color-picker","image-format-converter"],
  "gif-frame-extractor": ["image-format-converter","image-resizer","image-grid-splitter"],
  "pdf-merger": ["pdf-splitter","pdf-delete-reorder","pdf-rotate-pages","pdf-compressor","pdf-to-jpg","jpg-to-pdf"],
  "pdf-splitter": ["pdf-merger","pdf-delete-reorder","pdf-to-png","pdf-compressor","pdf-to-jpg"],
  "pdf-compressor": ["pdf-to-jpg","pdf-to-png","pdf-merger","pdf-metadata-editor","jpg-to-pdf"],
  "pdf-to-jpg": ["pdf-to-png","pdf-compressor","pdf-splitter","jpg-to-pdf","pdf-watermark","pdf-grayscale","pdf-cropper"],
  "pdf-to-png": ["pdf-to-jpg","pdf-compressor","pdf-splitter","pdf-watermark","pdf-page-numbers","pdf-grayscale"],
  "jpg-to-pdf": ["pdf-to-jpg","pdf-merger","pdf-compressor","pdf-page-numbers","pdf-watermark","pdf-signature"],
  "pdf-rotate-pages": ["pdf-delete-reorder","pdf-merger","pdf-splitter","pdf-page-numbers","pdf-watermark","pdf-cropper"],
  "pdf-delete-reorder": ["pdf-rotate-pages","pdf-splitter","pdf-merger","pdf-page-numbers","pdf-watermark","pdf-cropper"],
  "pdf-watermark": ["pdf-page-numbers","pdf-to-png","pdf-metadata-editor","pdf-protect-password","pdf-rotate-pages","pdf-signature","pdf-cropper"],
  "pdf-page-numbers": ["pdf-watermark","pdf-delete-reorder","pdf-rotate-pages","jpg-to-pdf","pdf-to-png","pdf-signature"],
  "pdf-protect-password": ["pdf-unlock","pdf-metadata-editor","pdf-watermark","pdf-text-extractor","pdf-compressor","pdf-signature"],
  "pdf-unlock": ["pdf-protect-password","pdf-metadata-editor","pdf-text-extractor","pdf-compressor","pdf-splitter"],
  "pdf-metadata-editor": ["pdf-text-extractor","pdf-protect-password","pdf-unlock","pdf-compressor","pdf-watermark"],
  "pdf-text-extractor": ["pdf-metadata-editor","pdf-unlock","pdf-to-png","pdf-splitter","pdf-protect-password","pdf-to-markdown","pdf-diff-checker"],

  "csv-to-json": ["json-to-csv","json-formatter","yaml-to-json","json-to-typescript","markdown-table-generator","byte-length-counter"],
  "json-to-yaml": ["yaml-to-json","json-formatter","json-to-csv","ci-yaml-validator"],
  "json-to-xml": ["xml-to-json","json-formatter","json-to-typescript","html-formatter"],
  "ascii-hex-converter": ["number-base-converter","base64-encoder","unicode-inspector","url-encoder"],
  "base64-to-image": ["image-to-base64","image-format-converter","image-resizer","svg-to-png"],
  "js-beautifier": ["js-minifier","html-formatter","json-formatter","api-schema-inspector"],
  "html-minifier": ["html-formatter","css-minifier","svg-optimizer","wcag-contrast-reporter"],
  "sql-minifier": ["sql-formatter","html-formatter","json-formatter","protobuf-raw-decoder"],
  "xml-formatter": ["xml-to-json","html-formatter","json-to-typescript","api-schema-inspector"],

  "webp-to-jpg": ["png-to-webp","image-format-converter","image-compressor","heic-to-jpg","svg-to-jpg","image-border-adder"],
  "png-to-webp": ["webp-to-jpg","image-format-converter","image-compressor","image-border-adder","svg-to-webp","base64-to-image"],
  "image-border-adder": ["image-format-converter","image-resizer","image-cropper","image-watermark","webp-to-jpg","image-collage-maker"],
  "color-blindness-simulator": ["wcag-contrast-reporter","image-color-picker","photo-filters","color-converter","grayscale-duotone","image-format-converter"],
  "pdf-signature": ["pdf-watermark","pdf-page-numbers","pdf-protect-password","pdf-metadata-editor","pdf-cropper","pdf-text-extractor"],
  "pdf-cropper": ["pdf-splitter","pdf-rotate-pages","pdf-to-jpg","pdf-watermark","pdf-delete-reorder","pdf-grayscale"],
  "pdf-grayscale": ["pdf-compressor","pdf-to-jpg","pdf-to-png","pdf-cropper","pdf-watermark","pdf-signature"],
  "pdf-to-markdown": ["pdf-text-extractor","markdown-to-html","html-formatter","word-counter","pdf-diff-checker","json-formatter"],
  "pdf-diff-checker": ["pdf-to-markdown","pdf-text-extractor","text-diff-checker","pdf-metadata-editor","pdf-compressor","word-counter"],

  "ssl-cert-decoder": ["ssh-key-inspector","sri-hash-generator","cors-header-generator","api-schema-inspector","jwt-decoder"],
  "sri-hash-generator": ["html-secret-scanner","csp-analyzer","nginx-security-linter","hash-generator","ssl-cert-decoder"],
  "ssh-key-inspector": ["ssl-cert-decoder","hash-generator","jwt-decoder","password-strength-checker","sri-hash-generator"],
  "cors-header-generator": ["nginx-security-linter","csp-analyzer","html-secret-scanner","url-parser","ssl-cert-decoder"],
  "markdown-table-generator": ["markdown-to-html","csv-to-json","json-to-csv","text-diff-checker","whitespace-cleaner"],
  "whitespace-cleaner": ["text-diff-checker","find-and-replace-text","remove-duplicate-lines","sort-text-lines","markdown-table-generator"],
  "list-randomizer": ["random-string-generator","uuid-generator","text-repeater","character-frequency-counter"],
  "byte-length-counter": ["word-counter","character-frequency-counter","readability-score-checker","meta-tag-generator","csv-to-json"],

  "css-unit-converter": ["unit-converter","aspect-ratio-calculator","percentage-calculator","css-gradient-generator","css-formatter"],
  "salary-hourly-calculator": ["freelance-rate-calculator","compound-interest-calculator","profit-margin-calculator","percentage-calculator","business-days-calculator"],
  "cagr-calculator": ["compound-interest-calculator","roi-calculator","savings-goal-calculator","loan-emi-calculator","salary-hourly-calculator"],
  "mortgage-calculator": ["loan-emi-calculator","rent-vs-buy-calculator","compound-interest-calculator","cagr-calculator","business-days-calculator"],
  "business-days-calculator": ["date-countdown-calculator","due-date-calculator","salary-hourly-calculator","mortgage-calculator","age-calculator"],

  "audio-trimmer": ["audio-merger","audio-silence-remover","audio-fade-editor","audio-converter"],
  "audio-merger": ["audio-trimmer","audio-converter","audio-volume-booster","audio-fade-editor"],
  "audio-volume-booster": ["audio-converter","audio-channel-splitter","audio-trimmer","audio-silence-remover"],
  "audio-speed-changer": ["audio-trimmer","audio-merger","tone-generator","audio-converter"],
  "voice-recorder": ["audio-volume-booster","audio-silence-remover","audio-converter","audio-trimmer"],
  "audio-converter": ["audio-trimmer","audio-volume-booster","audio-merger","audio-fade-editor"],
  "audio-fade-editor": ["audio-trimmer","audio-silence-remover","audio-merger","audio-converter"],
  "audio-channel-splitter": ["audio-volume-booster","audio-converter","audio-trimmer"],
  "audio-silence-remover": ["audio-trimmer","audio-fade-editor","audio-volume-booster","audio-merger"],
  "tone-generator": ["audio-volume-booster","audio-converter","voice-recorder"],

  "video-to-audio": ["audio-volume-booster","audio-converter","video-trimmer","audio-merger"],
  "video-frame-extractor": ["image-compressor","image-cropper","video-safe-zone-checker","video-trimmer"],
  "video-trimmer": ["video-speed-changer","video-to-audio","video-mute","subtitle-converter"],
  "video-mute": ["video-to-audio","video-trimmer","video-speed-changer"],
  "video-speed-changer": ["video-trimmer","video-mute","audio-speed-changer"],
  "video-metadata-inspector": ["video-frame-extractor","video-safe-zone-checker","video-to-audio"],
  "webcam-tester": ["voice-recorder","screen-recorder","video-metadata-inspector"],
  "screen-recorder": ["video-trimmer","webcam-tester","video-to-audio"],
  "subtitle-converter": ["video-trimmer","video-safe-zone-checker","video-speed-changer"],
  "video-safe-zone-checker": ["video-frame-extractor","video-trimmer","subtitle-converter"],
};

/** Matches the contextual %%TOOL%% link written into each tool's About copy. */
const CONTEXTUAL_TOOL: Record<string, string> = {
  "text-diff-checker": "word-counter",
  "slug-generator": "case-converter",
  "lorem-ipsum-generator": "markdown-to-html",
  "markdown-to-html": "slug-generator",
  "json-formatter": "word-counter",
  "json-to-csv": "json-formatter",
  "yaml-to-json": "json-to-csv",
  "regex-tester": "yaml-to-json",
  "base64-encoder": "case-converter",
  "image-compressor": "word-counter",
  "image-resizer": "aspect-ratio-calculator",
  "aspect-ratio-calculator": "image-resizer",
  "percentage-calculator": "unit-converter",
  "unit-converter": "case-converter",
  "color-converter": "aspect-ratio-calculator",
  "number-base-converter": "base64-encoder",
  "timestamp-converter": "base64-encoder",
  "data-storage-converter": "number-base-converter",
  "password-generator": "case-converter",
  "hash-generator": "password-generator",
  "uuid-generator": "jwt-decoder",
  "jwt-decoder": "uuid-generator",
  "utm-builder": "url-encoder",
  "url-encoder": "slug-generator",
  "remove-duplicate-lines": "sort-text-lines",
  "sort-text-lines": "remove-duplicate-lines",
  "find-and-replace-text": "character-frequency-counter",
  "character-frequency-counter": "find-and-replace-text",
  "html-formatter": "sql-formatter",
  "css-formatter": "js-minifier",
  "js-minifier": "css-formatter",
  "sql-formatter": "html-formatter",
  "cron-expression-generator": "pomodoro-timer",
  "pomodoro-timer": "cron-expression-generator",
  "hmac-generator": "random-string-generator",
  "random-string-generator": "hmac-generator",
  "meta-tag-generator": "open-graph-generator",
  "open-graph-generator": "meta-tag-generator",
  "keyword-density-checker": "bmi-calculator",
  "compound-interest-calculator": "loan-emi-calculator",
  "loan-emi-calculator": "compound-interest-calculator",
  "bmi-calculator": "keyword-density-checker",
  "case-converter": "word-counter",
  "word-counter": "case-converter",
  "coffee-calories-calculator": "drink-calories-calculator",
  "meal-calories-calculator": "protein-target-calculator",
  "water-intake-calculator": "walking-calories-calculator",
  "sleep-cycle-calculator": "date-countdown-calculator",
  "tdee-calculator": "protein-target-calculator",
  "protein-target-calculator": "tdee-calculator",
  "tip-bill-split-calculator": "discount-calculator",
  "discount-calculator": "tip-bill-split-calculator",
  "profit-margin-calculator": "break-even-calculator",
  "reading-time-calculator": "word-counter",
  "calorie-deficit-calculator": "tdee-calculator",
  "drink-calories-calculator": "coffee-calories-calculator",
  "walking-calories-calculator": "water-intake-calculator",
  "recipe-scaler-calculator": "meal-calories-calculator",
  "freelance-rate-calculator": "profit-margin-calculator",
  "break-even-calculator": "profit-margin-calculator",
  "rent-vs-buy-calculator": "break-even-calculator",
  "video-size-calculator": "data-storage-converter",
  "date-countdown-calculator": "sleep-cycle-calculator",
  "age-calculator": "date-countdown-calculator",
  "sales-tax-calculator": "tip-bill-split-calculator",
  "savings-goal-calculator": "compound-interest-calculator",
  "fuel-cost-calculator": "electricity-bill-calculator",
  "cooking-converter": "recipe-scaler-calculator",
  "stopwatch-timer": "pomodoro-timer",
  "electricity-bill-calculator": "fuel-cost-calculator",
  "due-date-calculator": "date-countdown-calculator",
  "text-repeater": "reverse-text",
  "reverse-text": "text-repeater",
  "image-format-converter": "image-resizer",
  "image-cropper": "image-resizer",
  "image-to-base64": "base64-encoder",
  "exif-metadata-remover": "image-compressor",
  "image-color-picker": "color-converter",
  "json-to-typescript": "json-formatter",
  "svg-optimizer": "css-minifier",
  "css-shadow-generator": "css-gradient-generator",
  "css-gradient-generator": "css-shadow-generator",
  "robots-txt-generator": "meta-tag-generator",
  "chmod-calculator": "password-generator",
  "url-parser": "url-encoder",
  "password-strength-checker": "password-generator",
  "bcrypt-generator": "password-strength-checker",
  "aes-text-encryptor": "hmac-generator",
  "xml-to-json": "json-formatter",
  "html-entity-encoder": "url-encoder",
  "roman-numeral-converter": "number-base-converter",
  "ppi-calculator": "aspect-ratio-calculator",
  "unicode-inspector": "character-frequency-counter",
  "fancy-text-generator": "case-converter",
  "line-prefix-suffix": "text-repeater",
  "gpa-calculator": "roi-calculator",
  "roi-calculator": "gpa-calculator",
  "timezone-converter": "date-countdown-calculator",
  "image-watermark": "word-counter",
  "image-blur-redact": "exif-metadata-remover",
  "photo-filters": "image-color-picker",
  "image-rotate-flip": "aspect-ratio-calculator",
  "image-collage-maker": "image-resizer",
  "meme-generator": "image-watermark",
  "favicon-generator": "svg-to-png",
  "svg-to-png": "svg-to-webp",
  "svg-to-jpg": "svg-to-png",
  "svg-to-webp": "favicon-generator",
  "heic-to-jpg": "image-format-converter",
  "heic-to-png": "heic-to-jpg",
  "image-upscaler": "image-resizer",
  "image-frame-mockup": "image-collage-maker",
  "image-grid-splitter": "image-cropper",
  "image-metadata-viewer": "exif-metadata-remover",
  "placeholder-image-generator": "image-collage-maker",
  "grayscale-duotone": "photo-filters",
  "gif-frame-extractor": "image-format-converter",
  "pdf-merger": "pdf-splitter",
  "pdf-splitter": "pdf-merger",
  "pdf-compressor": "pdf-to-jpg",
  "pdf-to-jpg": "pdf-to-png",
  "pdf-to-png": "pdf-to-jpg",
  "jpg-to-pdf": "pdf-merger",
  "pdf-rotate-pages": "pdf-delete-reorder",
  "pdf-delete-reorder": "pdf-rotate-pages",
  "pdf-watermark": "pdf-page-numbers",
  "pdf-page-numbers": "pdf-watermark",
  "pdf-protect-password": "pdf-unlock",
  "pdf-unlock": "pdf-protect-password",
  "pdf-metadata-editor": "pdf-text-extractor",
  "pdf-text-extractor": "pdf-metadata-editor",
  "avif-to-png": "avif-metadata-inspector",
  "avif-metadata-inspector": "avif-to-png",
  "icc-profile-checker": "image-color-picker",
  "print-dpi-validator": "ppi-calculator",
  "ico-icns-generator": "favicon-generator",
  "exif-gps-viewer": "heic-exif-inspector",
  "heic-exif-inspector": "heic-to-jpg",
  "html-secret-scanner": "jwt-decoder",
  "csp-analyzer": "nginx-security-linter",
  "nginx-security-linter": "csp-analyzer",
  "protobuf-raw-decoder": "base64-encoder",
  "ci-yaml-validator": "yaml-to-json",
  "api-schema-inspector": "json-to-typescript",
  "wcag-contrast-reporter": "color-converter",
  "restaurant-food-cost-calculator": "profit-margin-calculator",
  "landed-cost-estimator": "sales-tax-calculator",
  "readability-score-checker": "word-counter",
  "css-minifier": "css-formatter",
  "csv-to-json": "json-to-csv",
  "json-to-yaml": "yaml-to-json",
  "json-to-xml": "xml-to-json",
  "ascii-hex-converter": "base64-encoder",
  "base64-to-image": "image-to-base64",
  "js-beautifier": "js-minifier",
  "html-minifier": "html-formatter",
  "sql-minifier": "sql-formatter",
  "xml-formatter": "xml-to-json",
  "webp-to-jpg": "png-to-webp",
  "png-to-webp": "webp-to-jpg",
  "image-border-adder": "image-cropper",
  "color-blindness-simulator": "wcag-contrast-reporter",
  "pdf-signature": "pdf-page-numbers",
  "pdf-cropper": "pdf-delete-reorder",
  "pdf-grayscale": "pdf-delete-reorder",
  "pdf-to-markdown": "pdf-text-extractor",
  "pdf-diff-checker": "pdf-text-extractor",
  "ssl-cert-decoder": "ssh-key-inspector",
  "sri-hash-generator": "html-secret-scanner",
  "ssh-key-inspector": "ssl-cert-decoder",
  "cors-header-generator": "csp-analyzer",
  "markdown-table-generator": "csv-to-json",
  "whitespace-cleaner": "text-diff-checker",
  "list-randomizer": "uuid-generator",
  "byte-length-counter": "word-counter",
  "css-unit-converter": "unit-converter",
  "salary-hourly-calculator": "freelance-rate-calculator",
  "cagr-calculator": "compound-interest-calculator",
  "mortgage-calculator": "loan-emi-calculator",
  "business-days-calculator": "date-countdown-calculator",
  "audio-trimmer": "audio-merger",
  "audio-merger": "audio-trimmer",
  "audio-volume-booster": "audio-converter",
  "audio-speed-changer": "audio-trimmer",
  "voice-recorder": "audio-volume-booster",
  "audio-converter": "audio-volume-booster",
  "audio-fade-editor": "audio-trimmer",
  "audio-channel-splitter": "audio-volume-booster",
  "audio-silence-remover": "audio-fade-editor",
  "tone-generator": "audio-volume-booster",
  "video-to-audio": "audio-volume-booster",
  "video-frame-extractor": "image-compressor",
  "video-trimmer": "video-speed-changer",
  "video-mute": "video-to-audio",
  "video-speed-changer": "video-trimmer",
  "video-metadata-inspector": "video-frame-extractor",
  "webcam-tester": "voice-recorder",
  "screen-recorder": "video-trimmer",
  "subtitle-converter": "video-trimmer",
  "video-safe-zone-checker": "video-frame-extractor",
};

type LocalePageProps = {
  params: Promise<{ locale: string; slug: string }>;
};

export function generateStaticParams() {
  return getLiveTools().flatMap((tool) =>
    LOCALES.map((locale) => ({ locale, slug: tool.slug })),
  );
}

export async function generateMetadata({
  params,
}: LocalePageProps): Promise<Metadata> {
  const { slug, locale } = await params;
  const tool = await getVisibleTool(slug);
  const t = await getTranslations({ locale, namespace: "tools" });
  if (!tool) return { title: t("notFound") };

  const siteUrl = getSiteUrl();
  const pageTitle = t(toolSeoTitleKey(tool));
  const pageDescription = t(toolSeoDescriptionKey(tool));
  const pageContent = getToolPageContent(t, slug);

  return {
    title: pageTitle,
    description: pageDescription,
    keywords: pageContent?.searchIntents ?? [],
    alternates: {
      canonical: `${siteUrl}/${locale}/tools/${tool.slug}`,
      languages: {
        ...Object.fromEntries(
          LOCALES.map((alt) => [alt, `${siteUrl}/${alt}/tools/${tool.slug}`]),
        ),
        "x-default": `${siteUrl}/en/tools/${tool.slug}`,
      },
    },
    openGraph: {
      title: pageTitle,
      description: pageDescription,
      type: "website",
      url: `${siteUrl}/${locale}/tools/${tool.slug}`,
      locale: OG_LOCALES[locale] ?? "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description: pageDescription,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

/** Human-readable category label shared by metadata and the page body. */
function getCategoryLabel(
  category: string,
  t: (key: string) => string,
): string {
  const map: Record<string, string> = {
    text: t("catText"),
    image: t("catImage"),
    code: t("catCode"),
    converter: t("catConverter"),
    file: t("catFile"),
    security: t("catSecurity"),
    calculator: t("catCalculator"),
  };
  return map[category] ?? category;
}

export default async function ToolPage({ params }: LocalePageProps) {
  const { slug, locale } = await params;
  const tool = await getVisibleTool(slug);
  if (!tool) notFound();

  const t = await getTranslations({ locale, namespace: "tools" });
  const tHow = await getTranslations({ locale, namespace: "toolPage" });
  const tUi = await getTranslations({ locale, namespace: "toolUi" });

  const toolTitle = t(toolTitleKey(tool));
  const pageDescription = t(toolSeoDescriptionKey(tool));
  const categoryLabel = getCategoryLabel(tool.category, t);
  const fullContent = getToolPageContent(t, slug);

  // Every registered tool is expected to hand-written full content. A missing
  // content set is a configuration error, not a reason to ship a thin page.
  if (!fullContent) notFound();

  // Hand-picked related tools where they exist; same-category tools first
  // otherwise, with top popular as a fallback when fewer than three.
  const visibleTools = await getVisibleTools();
  const visibleToolsBySlug = new Map(
    visibleTools.map((visibleTool) => [visibleTool.slug, visibleTool]),
  );
  const categoryTools = await getVisibleToolsByCategory(tool.category);
  const related = (() => {
    const curated = Array.from(new Set(CURATED_RELATED[slug] ?? []))
      .map((relatedSlug) => visibleToolsBySlug.get(relatedSlug))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
    if (curated.length > 0) return curated;

    const list = categoryTools
      .filter((item) => item.slug !== tool.slug)
      .slice(0, 4);
    if (list.length < 3) {
      const seen = new Set([tool.slug, ...list.map((item) => item.slug)]);
      for (const fallback of visibleTools) {
        if (list.length >= 4) break;
        if (!seen.has(fallback.slug)) {
          list.push(fallback);
          seen.add(fallback.slug);
        }
      }
    }
    return list;
  })();

  const contextualSlug = CONTEXTUAL_TOOL[slug];
  const contextualToolBase =
    related.find((item) => item.slug === contextualSlug) ??
    (contextualSlug ? visibleToolsBySlug.get(contextualSlug) : undefined) ??
    related[0];
  const contextualTool = contextualToolBase
    ? {
        ...contextualToolBase,
        title: t(toolTitleKey(contextualToolBase)),
      }
    : undefined;

  const toolSchemas = buildToolSchemas({
    locale,
    siteUrl: getSiteUrl(),
    title: toolTitle,
    slug: tool.slug,
    category: tool.category,
    categoryLabel,
    homeLabel: t("home"),
    description: pageDescription,
    content: fullContent,
  });

  return (
    <>
      {toolSchemas.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
        />
      ))}
      <FullToolPage
        tool={tool}
        title={toolTitle}
        content={fullContent}
        related={related}
        homeLabel={t("home")}
        categoryLabel={categoryLabel}
        relatedTitle={tHow("relatedTitle")}
        inputLabel={t("input")}
        outputLabel={t("result")}
        workspaceLabel={t("workspaceLabel", { title: toolTitle })}
        contextualTool={contextualTool}
        onThisPageLabel={t("onThisPage")}
        quickAnswerLabel={t("quickAnswer")}
        quickFactsLabel={t("quickFacts")}
        freeLabel={t("freeToUse")}
        noSignupLabel={t("noSignup")}
        privacyLabel={t("runsInBrowser")}
        copyLabel={tUi("copy")}
        copiedLabel={tUi("copied")}
      />
    </>
  );
}
