"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { WorkspaceLayout } from "./workspace-layout";
import { WorkspaceSkeleton } from "@/components/ui/skeleton";
import { useRecentlyUsed } from "@/hooks/use-recently-used";
import { getTool } from "@/lib/tools/registry";
import { CALCULATOR_RIBBON_LINES } from "@/lib/tools/calculator-chrome";
import { TOOL_RIBBON_LINES } from "@/lib/tools/tool-ribbon-lines";
import { ToolChromeContext, type ToolChrome } from "./tool-chrome-context";
import { CalculatorInteractions } from "./calculator-interactions";

/** Each tool workspace is a code-split client island. */
const loading = () => <WorkspaceSkeleton />;
const ConverterPrototype = dynamic(() => import("./workspaces/converter-prototype"), { loading });
const CodePrototype = dynamic(() => import("./workspaces/code-prototype"), { loading });

const CONVERTER_SLUGS = new Set([
  "unit-converter",
  "url-encoder",
  "base64-encoder",
  "json-to-csv",
  "markdown-to-html",
  "yaml-to-json",
  "xml-to-json",
  "html-entity-encoder",
  "data-storage-converter",
  "cooking-converter",
  "number-base-converter",
  "timestamp-converter",
  "roman-numeral-converter",
  "color-converter",
  "video-size-calculator",
  "slug-generator",
  "utm-builder",
  "recipe-scaler-calculator",
  "date-countdown-calculator",
]);
const WordCounter = dynamic(() => import("./workspaces/word-counter"), { loading });
const CaseConverter = dynamic(() => import("./workspaces/case-converter"), { loading });
const ImageCompressor = dynamic(() => import("./workspaces/image-compressor"), { loading });
const PasswordGenerator = dynamic(() => import("./workspaces/password-generator"), { loading });
const LoremIpsumGenerator = dynamic(() => import("./workspaces/lorem-ipsum-generator"), { loading });
const TextDiffChecker = dynamic(() => import("./workspaces/text-diff-checker"), { loading });
const JwtDecoder = dynamic(() => import("./workspaces/jwt-decoder"), { loading });
const PercentageCalculator = dynamic(() => import("./workspaces/percentage-calculator"), { loading });
const AspectRatioCalculator = dynamic(() => import("./workspaces/aspect-ratio-calculator"), { loading });
const HashGenerator = dynamic(() => import("./workspaces/hash-generator"), { loading });
const ImageResizer = dynamic(() => import("./workspaces/image-resizer"), { loading });
const RemoveDuplicateLines = dynamic(() => import("./workspaces/remove-duplicate-lines"), { loading });
const SortTextLines = dynamic(() => import("./workspaces/sort-text-lines"), { loading });
const FindAndReplaceText = dynamic(() => import("./workspaces/find-and-replace-text"), { loading });
const CharacterFrequencyCounter = dynamic(() => import("./workspaces/character-frequency-counter"), { loading });
const ReadabilityScoreChecker = dynamic(() => import("./workspaces/readability-score-checker"), { loading });
const HmacGenerator = dynamic(() => import("./workspaces/hmac-generator"), { loading });
const RandomStringGenerator = dynamic(() => import("./workspaces/random-string-generator"), { loading });
const KeywordDensityChecker = dynamic(() => import("./workspaces/keyword-density-checker"), { loading });
const CompoundInterestCalculator = dynamic(() => import("./workspaces/compound-interest-calculator"), { loading });
const LoanEmiCalculator = dynamic(() => import("./workspaces/loan-emi-calculator"), { loading });
const BmiCalculator = dynamic(() => import("./workspaces/bmi-calculator"), { loading });
const PomodoroTimer = dynamic(() => import("./workspaces/pomodoro-timer"), { loading });
const CoffeeCaloriesCalculator = dynamic(() => import("./workspaces/coffee-calories-calculator"), { loading });
const MealCaloriesCalculator = dynamic(() => import("./workspaces/meal-calories-calculator"), { loading });
const WaterIntakeCalculator = dynamic(() => import("./workspaces/water-intake-calculator"), { loading });
const SleepCycleCalculator = dynamic(() => import("./workspaces/sleep-cycle-calculator"), { loading });
const TdeeCalculator = dynamic(() => import("./workspaces/tdee-calculator"), { loading });
const ProteinTargetCalculator = dynamic(() => import("./workspaces/protein-target-calculator"), { loading });
const TipBillSplitCalculator = dynamic(() => import("./workspaces/tip-bill-split-calculator"), { loading });
const DiscountCalculator = dynamic(() => import("./workspaces/discount-calculator"), { loading });
const ProfitMarginCalculator = dynamic(() => import("./workspaces/profit-margin-calculator"), { loading });
const ReadingTimeCalculator = dynamic(() => import("./workspaces/reading-time-calculator"), { loading });
const CalorieDeficitCalculator = dynamic(() => import("./workspaces/calorie-deficit-calculator"), { loading });
const DrinkCaloriesCalculator = dynamic(() => import("./workspaces/drink-calories-calculator"), { loading });
const WalkingCaloriesCalculator = dynamic(() => import("./workspaces/walking-calories-calculator"), { loading });
const FreelanceRateCalculator = dynamic(() => import("./workspaces/freelance-rate-calculator"), { loading });
const BreakEvenCalculator = dynamic(() => import("./workspaces/break-even-calculator"), { loading });
const RentVsBuyCalculator = dynamic(() => import("./workspaces/rent-vs-buy-calculator"), { loading });
const AgeCalculator = dynamic(() => import("./workspaces/age-calculator"), { loading });
const SalesTaxCalculator = dynamic(() => import("./workspaces/sales-tax-calculator"), { loading });
const SavingsGoalCalculator = dynamic(() => import("./workspaces/savings-goal-calculator"), { loading });
const FuelCostCalculator = dynamic(() => import("./workspaces/fuel-cost-calculator"), { loading });
const StopwatchTimer = dynamic(() => import("./workspaces/stopwatch-timer"), { loading });
const ElectricityBillCalculator = dynamic(() => import("./workspaces/electricity-bill-calculator"), { loading });
const DueDateCalculator = dynamic(() => import("./workspaces/due-date-calculator"), { loading });
const TextRepeater = dynamic(() => import("./workspaces/text-repeater"), { loading });
const ReverseText = dynamic(() => import("./workspaces/reverse-text"), { loading });
const ImageFormatConverter = dynamic(() => import("./workspaces/image-format-converter"), { loading });
const ImageCropper = dynamic(() => import("./workspaces/image-cropper"), { loading });
const ImageToBase64 = dynamic(() => import("./workspaces/image-to-base64"), { loading });
const ExifMetadataRemover = dynamic(() => import("./workspaces/exif-metadata-remover"), { loading });
const ImageColorPicker = dynamic(() => import("./workspaces/image-color-picker"), { loading });
const ChmodCalculator = dynamic(() => import("./workspaces/chmod-calculator"), { loading });
const PasswordStrengthChecker = dynamic(() => import("./workspaces/password-strength-checker"), { loading });
const BcryptGenerator = dynamic(() => import("./workspaces/bcrypt-generator"), { loading });
const AesTextEncryptor = dynamic(() => import("./workspaces/aes-text-encryptor"), { loading });
const PpiCalculator = dynamic(() => import("./workspaces/ppi-calculator"), { loading });
const UnicodeInspector = dynamic(() => import("./workspaces/unicode-inspector"), { loading });
const FancyTextGenerator = dynamic(() => import("./workspaces/fancy-text-generator"), { loading });
const LinePrefixSuffix = dynamic(() => import("./workspaces/line-prefix-suffix"), { loading });
const GpaCalculator = dynamic(() => import("./workspaces/gpa-calculator"), { loading });
const RoiCalculator = dynamic(() => import("./workspaces/roi-calculator"), { loading });
const TimezoneConverter = dynamic(() => import("./workspaces/timezone-converter"), { loading });
const ImageWatermark = dynamic(() => import("./workspaces/image-watermark"), { loading });
const ImageBlurRedact = dynamic(() => import("./workspaces/image-blur-redact"), { loading });
const PhotoFilters = dynamic(() => import("./workspaces/photo-filters"), { loading });
const ImageRotateFlip = dynamic(() => import("./workspaces/image-rotate-flip"), { loading });
const ImageCollageMaker = dynamic(() => import("./workspaces/image-collage-maker"), { loading });
const MemeGenerator = dynamic(() => import("./workspaces/meme-generator"), { loading });
const FaviconGenerator = dynamic(() => import("./workspaces/favicon-generator"), { loading });
const SvgToPng = dynamic(() => import("./workspaces/svg-to-png"), { loading });
const SvgToJpg = dynamic(() => import("./workspaces/svg-to-jpg"), { loading });
const SvgToWebp = dynamic(() => import("./workspaces/svg-to-webp"), { loading });
const HeicToJpg = dynamic(() => import("./workspaces/heic-to-jpg"), { loading });
const HeicToPng = dynamic(() => import("./workspaces/heic-to-png"), { loading });
const ImageUpscaler = dynamic(() => import("./workspaces/image-upscaler"), { loading });
const ImageFrameMockup = dynamic(() => import("./workspaces/image-frame-mockup"), { loading });
const ImageGridSplitter = dynamic(() => import("./workspaces/image-grid-splitter"), { loading });
const ImageMetadataViewer = dynamic(() => import("./workspaces/image-metadata-viewer"), { loading });
const PlaceholderImageGenerator = dynamic(() => import("./workspaces/placeholder-image-generator"), { loading });
const GrayscaleDuotone = dynamic(() => import("./workspaces/grayscale-duotone"), { loading });
const GifFrameExtractor = dynamic(() => import("./workspaces/gif-frame-extractor"), { loading });
const PdfMerger = dynamic(() => import("./workspaces/pdf-merger"), { loading });
const PdfSplitter = dynamic(() => import("./workspaces/pdf-splitter"), { loading });
const PdfCompressor = dynamic(() => import("./workspaces/pdf-compressor"), { loading });
const PdfToJpg = dynamic(() => import("./workspaces/pdf-to-jpg"), { loading });
const PdfToPng = dynamic(() => import("./workspaces/pdf-to-png"), { loading });
const JpgToPdf = dynamic(() => import("./workspaces/jpg-to-pdf"), { loading });
const PdfRotatePages = dynamic(() => import("./workspaces/pdf-rotate-pages"), { loading });
const PdfDeleteReorder = dynamic(() => import("./workspaces/pdf-delete-reorder"), { loading });
const PdfWatermark = dynamic(() => import("./workspaces/pdf-watermark"), { loading });
const PdfPageNumbers = dynamic(() => import("./workspaces/pdf-page-numbers"), { loading });
const PdfProtectPassword = dynamic(() => import("./workspaces/pdf-protect-password"), { loading });
const PdfUnlock = dynamic(() => import("./workspaces/pdf-unlock"), { loading });
const PdfMetadataEditor = dynamic(() => import("./workspaces/pdf-metadata-editor"), { loading });
const PdfTextExtractor = dynamic(() => import("./workspaces/pdf-text-extractor"), { loading });

const CsvToJson = dynamic(() => import("./workspaces/csv-to-json"), { loading });
const JsonToYaml = dynamic(() => import("./workspaces/json-to-yaml"), { loading });
const JsonToXml = dynamic(() => import("./workspaces/json-to-xml"), { loading });
const AsciiHexConverter = dynamic(() => import("./workspaces/ascii-hex-converter"), { loading });
const Base64ToImage = dynamic(() => import("./workspaces/base64-to-image"), { loading });
const JsBeautifier = dynamic(() => import("./workspaces/js-beautifier"), { loading });
const HtmlMinifier = dynamic(() => import("./workspaces/html-minifier"), { loading });
const SqlMinifier = dynamic(() => import("./workspaces/sql-minifier"), { loading });
const XmlFormatter = dynamic(() => import("./workspaces/xml-formatter"), { loading });

const WebpToJpg = dynamic(() => import("./workspaces/webp-to-jpg"), { loading });
const PngToWebp = dynamic(() => import("./workspaces/png-to-webp"), { loading });
const ImageBorderAdder = dynamic(() => import("./workspaces/image-border-adder"), { loading });
const ColorBlindnessSimulator = dynamic(() => import("./workspaces/color-blindness-simulator"), { loading });
const PdfSignature = dynamic(() => import("./workspaces/pdf-signature"), { loading });
const PdfCropper = dynamic(() => import("./workspaces/pdf-cropper"), { loading });
const PdfGrayscale = dynamic(() => import("./workspaces/pdf-grayscale"), { loading });
const PdfToMarkdown = dynamic(() => import("./workspaces/pdf-to-markdown"), { loading });
const PdfDiffChecker = dynamic(() => import("./workspaces/pdf-diff-checker"), { loading });

const SslCertDecoder = dynamic(() => import("./workspaces/ssl-cert-decoder"), { loading });
const SriHashGenerator = dynamic(() => import("./workspaces/sri-hash-generator"), { loading });
const SshKeyInspector = dynamic(() => import("./workspaces/ssh-key-inspector"), { loading });
const CorsHeaderGenerator = dynamic(() => import("./workspaces/cors-header-generator"), { loading });
const MarkdownTableGenerator = dynamic(() => import("./workspaces/markdown-table-generator"), { loading });
const WhitespaceCleaner = dynamic(() => import("./workspaces/whitespace-cleaner"), { loading });
const ListRandomizer = dynamic(() => import("./workspaces/list-randomizer"), { loading });
const ByteLengthCounter = dynamic(() => import("./workspaces/byte-length-counter"), { loading });

const CssUnitConverter = dynamic(() => import("./workspaces/css-unit-converter"), { loading });
const SalaryHourlyCalculator = dynamic(() => import("./workspaces/salary-hourly-calculator"), { loading });
const CagrCalculator = dynamic(() => import("./workspaces/cagr-calculator"), { loading });
const MortgageCalculator = dynamic(() => import("./workspaces/mortgage-calculator"), { loading });
const BusinessDaysCalculator = dynamic(() => import("./workspaces/business-days-calculator"), { loading });

const AudioTrimmer = dynamic(() => import("./workspaces/audio-trimmer"), { loading });
const AudioMerger = dynamic(() => import("./workspaces/audio-merger"), { loading });
const AudioVolumeBooster = dynamic(() => import("./workspaces/audio-volume-booster"), { loading });
const AudioSpeedChanger = dynamic(() => import("./workspaces/audio-speed-changer"), { loading });
const VoiceRecorder = dynamic(() => import("./workspaces/voice-recorder"), { loading });
const AudioConverter = dynamic(() => import("./workspaces/audio-converter"), { loading });
const AudioFadeEditor = dynamic(() => import("./workspaces/audio-fade-editor"), { loading });
const AudioChannelSplitter = dynamic(() => import("./workspaces/audio-channel-splitter"), { loading });
const AudioSilenceRemover = dynamic(() => import("./workspaces/audio-silence-remover"), { loading });
const ToneGenerator = dynamic(() => import("./workspaces/tone-generator"), { loading });

const VideoToAudio = dynamic(() => import("./workspaces/video-to-audio"), { loading });
const VideoFrameExtractor = dynamic(() => import("./workspaces/video-frame-extractor"), { loading });
const VideoTrimmer = dynamic(() => import("./workspaces/video-trimmer"), { loading });
const VideoMute = dynamic(() => import("./workspaces/video-mute"), { loading });
const VideoSpeedChanger = dynamic(() => import("./workspaces/video-speed-changer"), { loading });
const VideoMetadataInspector = dynamic(() => import("./workspaces/video-metadata-inspector"), { loading });
const WebcamTester = dynamic(() => import("./workspaces/webcam-tester"), { loading });
const ScreenRecorder = dynamic(() => import("./workspaces/screen-recorder"), { loading });
const SubtitleConverter = dynamic(() => import("./workspaces/subtitle-converter"), { loading });
const VideoSafeZoneChecker = dynamic(() => import("./workspaces/video-safe-zone-checker"), { loading });

const AvifToPng = dynamic(() => import("./workspaces/avif-to-png"), { loading });
const AvifMetadataInspector = dynamic(() => import("./workspaces/avif-metadata-inspector"), { loading });
const IccProfileChecker = dynamic(() => import("./workspaces/icc-profile-checker"), { loading });
const PrintDpiValidator = dynamic(() => import("./workspaces/print-dpi-validator"), { loading });
const IcoIcnsGenerator = dynamic(() => import("./workspaces/ico-icns-generator"), { loading });
const ExifGpsViewer = dynamic(() => import("./workspaces/exif-gps-viewer"), { loading });
const HeicExifInspector = dynamic(() => import("./workspaces/heic-exif-inspector"), { loading });
const HtmlSecretScanner = dynamic(() => import("./workspaces/html-secret-scanner"), { loading });
const CspAnalyzer = dynamic(() => import("./workspaces/csp-analyzer"), { loading });
const NginxSecurityLinter = dynamic(() => import("./workspaces/nginx-security-linter"), { loading });
const ProtobufRawDecoder = dynamic(() => import("./workspaces/protobuf-raw-decoder"), { loading });
const CiYamlValidator = dynamic(() => import("./workspaces/ci-yaml-validator"), { loading });
const ApiSchemaInspector = dynamic(() => import("./workspaces/api-schema-inspector"), { loading });
const WcagContrastReporter = dynamic(() => import("./workspaces/wcag-contrast-reporter"), { loading });
const RestaurantFoodCostCalculator = dynamic(() => import("./workspaces/restaurant-food-cost-calculator"), { loading });
const LandedCostEstimator = dynamic(() => import("./workspaces/landed-cost-estimator"), { loading });

const WORKSPACES = {
  "word-counter": WordCounter,
  "case-converter": CaseConverter,
  "image-compressor": ImageCompressor,
  "password-generator": PasswordGenerator,
  "lorem-ipsum-generator": LoremIpsumGenerator,
  "text-diff-checker": TextDiffChecker,
  "jwt-decoder": JwtDecoder,
  "percentage-calculator": PercentageCalculator,
  "aspect-ratio-calculator": AspectRatioCalculator,
  "hash-generator": HashGenerator,
  "image-resizer": ImageResizer,
  "remove-duplicate-lines": RemoveDuplicateLines,
  "sort-text-lines": SortTextLines,
  "find-and-replace-text": FindAndReplaceText,
  "character-frequency-counter": CharacterFrequencyCounter,
  "readability-score-checker": ReadabilityScoreChecker,
  "hmac-generator": HmacGenerator,
  "random-string-generator": RandomStringGenerator,
  "keyword-density-checker": KeywordDensityChecker,
  "compound-interest-calculator": CompoundInterestCalculator,
  "loan-emi-calculator": LoanEmiCalculator,
  "bmi-calculator": BmiCalculator,
  "pomodoro-timer": PomodoroTimer,
  "coffee-calories-calculator": CoffeeCaloriesCalculator,
  "meal-calories-calculator": MealCaloriesCalculator,
  "water-intake-calculator": WaterIntakeCalculator,
  "sleep-cycle-calculator": SleepCycleCalculator,
  "tdee-calculator": TdeeCalculator,
  "protein-target-calculator": ProteinTargetCalculator,
  "tip-bill-split-calculator": TipBillSplitCalculator,
  "discount-calculator": DiscountCalculator,
  "profit-margin-calculator": ProfitMarginCalculator,
  "reading-time-calculator": ReadingTimeCalculator,
  "calorie-deficit-calculator": CalorieDeficitCalculator,
  "drink-calories-calculator": DrinkCaloriesCalculator,
  "walking-calories-calculator": WalkingCaloriesCalculator,
  "freelance-rate-calculator": FreelanceRateCalculator,
  "break-even-calculator": BreakEvenCalculator,
  "rent-vs-buy-calculator": RentVsBuyCalculator,
  "age-calculator": AgeCalculator,
  "sales-tax-calculator": SalesTaxCalculator,
  "savings-goal-calculator": SavingsGoalCalculator,
  "fuel-cost-calculator": FuelCostCalculator,
  "stopwatch-timer": StopwatchTimer,
  "electricity-bill-calculator": ElectricityBillCalculator,
  "due-date-calculator": DueDateCalculator,
  "text-repeater": TextRepeater,
  "reverse-text": ReverseText,
  "image-format-converter": ImageFormatConverter,
  "image-cropper": ImageCropper,
  "image-to-base64": ImageToBase64,
  "exif-metadata-remover": ExifMetadataRemover,
  "image-color-picker": ImageColorPicker,
  "chmod-calculator": ChmodCalculator,
  "password-strength-checker": PasswordStrengthChecker,
  "bcrypt-generator": BcryptGenerator,
  "aes-text-encryptor": AesTextEncryptor,
  "ppi-calculator": PpiCalculator,
  "unicode-inspector": UnicodeInspector,
  "fancy-text-generator": FancyTextGenerator,
  "line-prefix-suffix": LinePrefixSuffix,
  "gpa-calculator": GpaCalculator,
  "roi-calculator": RoiCalculator,
  "timezone-converter": TimezoneConverter,
  "image-watermark": ImageWatermark,
  "image-blur-redact": ImageBlurRedact,
  "photo-filters": PhotoFilters,
  "image-rotate-flip": ImageRotateFlip,
  "image-collage-maker": ImageCollageMaker,
  "meme-generator": MemeGenerator,
  "favicon-generator": FaviconGenerator,
  "svg-to-png": SvgToPng,
  "svg-to-jpg": SvgToJpg,
  "svg-to-webp": SvgToWebp,
  "heic-to-jpg": HeicToJpg,
  "heic-to-png": HeicToPng,
  "image-upscaler": ImageUpscaler,
  "image-frame-mockup": ImageFrameMockup,
  "image-grid-splitter": ImageGridSplitter,
  "image-metadata-viewer": ImageMetadataViewer,
  "placeholder-image-generator": PlaceholderImageGenerator,
  "grayscale-duotone": GrayscaleDuotone,
  "gif-frame-extractor": GifFrameExtractor,
  "pdf-merger": PdfMerger,
  "pdf-splitter": PdfSplitter,
  "pdf-compressor": PdfCompressor,
  "pdf-to-jpg": PdfToJpg,
  "pdf-to-png": PdfToPng,
  "jpg-to-pdf": JpgToPdf,
  "pdf-rotate-pages": PdfRotatePages,
  "pdf-delete-reorder": PdfDeleteReorder,
  "pdf-watermark": PdfWatermark,
  "pdf-page-numbers": PdfPageNumbers,
  "pdf-protect-password": PdfProtectPassword,
  "pdf-unlock": PdfUnlock,
  "pdf-metadata-editor": PdfMetadataEditor,
  "pdf-text-extractor": PdfTextExtractor,
  "csv-to-json": CsvToJson,
  "json-to-yaml": JsonToYaml,
  "json-to-xml": JsonToXml,
  "ascii-hex-converter": AsciiHexConverter,
  "base64-to-image": Base64ToImage,
  "js-beautifier": JsBeautifier,
  "html-minifier": HtmlMinifier,
  "sql-minifier": SqlMinifier,
  "xml-formatter": XmlFormatter,
  "webp-to-jpg": WebpToJpg,
  "png-to-webp": PngToWebp,
  "image-border-adder": ImageBorderAdder,
  "color-blindness-simulator": ColorBlindnessSimulator,
  "pdf-signature": PdfSignature,
  "pdf-cropper": PdfCropper,
  "pdf-grayscale": PdfGrayscale,
  "pdf-to-markdown": PdfToMarkdown,
  "pdf-diff-checker": PdfDiffChecker,
  "ssl-cert-decoder": SslCertDecoder,
  "sri-hash-generator": SriHashGenerator,
  "ssh-key-inspector": SshKeyInspector,
  "cors-header-generator": CorsHeaderGenerator,
  "markdown-table-generator": MarkdownTableGenerator,
  "whitespace-cleaner": WhitespaceCleaner,
  "list-randomizer": ListRandomizer,
  "byte-length-counter": ByteLengthCounter,
  "css-unit-converter": CssUnitConverter,
  "salary-hourly-calculator": SalaryHourlyCalculator,
  "cagr-calculator": CagrCalculator,
  "mortgage-calculator": MortgageCalculator,
  "business-days-calculator": BusinessDaysCalculator,
  "audio-trimmer": AudioTrimmer,
  "audio-merger": AudioMerger,
  "audio-volume-booster": AudioVolumeBooster,
  "audio-speed-changer": AudioSpeedChanger,
  "voice-recorder": VoiceRecorder,
  "audio-converter": AudioConverter,
  "audio-fade-editor": AudioFadeEditor,
  "audio-channel-splitter": AudioChannelSplitter,
  "audio-silence-remover": AudioSilenceRemover,
  "tone-generator": ToneGenerator,
  "video-to-audio": VideoToAudio,
  "video-frame-extractor": VideoFrameExtractor,
  "video-trimmer": VideoTrimmer,
  "video-mute": VideoMute,
  "video-speed-changer": VideoSpeedChanger,
  "video-metadata-inspector": VideoMetadataInspector,
  "webcam-tester": WebcamTester,
  "screen-recorder": ScreenRecorder,
  "subtitle-converter": SubtitleConverter,
  "video-safe-zone-checker": VideoSafeZoneChecker,
  "avif-to-png": AvifToPng,
  "avif-metadata-inspector": AvifMetadataInspector,
  "icc-profile-checker": IccProfileChecker,
  "print-dpi-validator": PrintDpiValidator,
  "ico-icns-generator": IcoIcnsGenerator,
  "exif-gps-viewer": ExifGpsViewer,
  "heic-exif-inspector": HeicExifInspector,
  "html-secret-scanner": HtmlSecretScanner,
  "csp-analyzer": CspAnalyzer,
  "nginx-security-linter": NginxSecurityLinter,
  "protobuf-raw-decoder": ProtobufRawDecoder,
  "ci-yaml-validator": CiYamlValidator,
  "api-schema-inspector": ApiSchemaInspector,
  "wcag-contrast-reporter": WcagContrastReporter,
  "restaurant-food-cost-calculator": RestaurantFoodCostCalculator,
  "landed-cost-estimator": LandedCostEstimator,
} as const;

const CODE_SLUGS = new Set([
  "json-formatter", "uuid-generator", "regex-tester", "html-formatter", "css-formatter",
  "css-minifier", "js-minifier", "sql-formatter", "cron-expression-generator",
  "meta-tag-generator", "open-graph-generator", "json-to-typescript", "svg-optimizer",
  "css-shadow-generator", "css-gradient-generator", "robots-txt-generator", "url-parser",
]);

export function ToolWorkspace({ slug }: { slug: string }) {
  const t = useTranslations("tools");
  const tUi = useTranslations("toolUi");
  const { record } = useRecentlyUsed();
  const Workspace = WORKSPACES[slug as keyof typeof WORKSPACES];
  const chrome: ToolChrome = {
    compactCalculator: getTool(slug)?.category === "calculator",
    clearLabel: tUi("clear"),
    ribbonText: TOOL_RIBBON_LINES[slug] ?? CALCULATOR_RIBBON_LINES[slug] ?? tUi("calculatorRibbon"),
    shareCopiedLabel: tUi("calculatorShareCopied"),
    copiedLabel: tUi("calculatorCopied"),
  };

  useEffect(() => {
    record(slug);
  }, [record, slug]);

  const content = CONVERTER_SLUGS.has(slug) ? (
    <ConverterPrototype slug={slug} />
  ) : CODE_SLUGS.has(slug) ? (
    <CodePrototype slug={slug} />
  ) : Workspace ? (
    <Workspace />
  ) : (
    <WorkspaceLayout
      slug={slug}
      title={t("notFound")}
      onReset={() => undefined}
      input={
        <p className="flex min-h-[200px] items-center justify-center rounded-[10px] border border-dashed border-[var(--border)] bg-[var(--bg)] p-6 text-center text-sm text-[var(--muted)]">
          {t("pasteContent")}
        </p>
      }
      output={
        <p className="flex min-h-[200px] items-center justify-center rounded-[10px] border border-dashed border-[var(--border)] bg-[var(--bg)] p-6 text-center text-sm text-[var(--muted)]">
          {t("resultEmpty")}
        </p>
      }
    />
  );

  return (
    <ToolChromeContext.Provider value={chrome}>
      {content}
      <CalculatorInteractions />
    </ToolChromeContext.Provider>
  );
}
