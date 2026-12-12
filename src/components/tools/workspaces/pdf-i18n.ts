"use client";

import { useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
import { classifyPdfFailure } from "./pdf-studio-utils";

const STRENGTH_KEYS = [
  "strengthEmpty",
  "strengthVeryWeak",
  "strengthWeak",
  "strengthFair",
  "strengthStrong",
  "strengthVeryStrong",
] as const;

/**
 * Translations for the shared PDF studio chrome.
 *
 * Every PDF tool reuses the same dropzone, file badge, status line and
 * download button, so their copy lives in one namespace instead of being
 * hard-coded fourteen times. Per-tool labels stay in the tool's own
 * `tools.<slug>.ui` namespace.
 *
 * The returned object is memoised so it can be used as an effect dependency
 * without re-running the effect on every render.
 */
export function usePdfUi() {
  const t = useTranslations("toolUi.pdf");

  return useMemo(() => ({
    t,

    // Dropzone
    dropTitle: t("dropTitle"),
    dropHint: t("dropHint"),
    dropTitleReady: t("dropTitleReady"),
    dropHintReady: t("dropHintReady"),
    maxLabel: t("maxLabel"),
    localProcessing: t("localProcessing"),
    chooseFile: t("chooseFile"),
    chooseFiles: t("chooseFiles"),
    pasteFileUrl: t("pasteFileUrl"),
    pasteFromClipboard: t("pasteFromClipboard"),
    load: t("load"),
    urlPlaceholder: t("urlPlaceholder"),

    // Status
    generatingSample: t("generatingSample"),
    sampleLoaded: t("sampleLoaded"),
    sampleFailed: t("sampleFailed"),
    invalidUrl: t("invalidUrl"),
    unsupportedUrl: t("unsupportedUrl"),
    fetchingFile: t("fetchingFile"),
    fileLoadedFromLink: t("fileLoadedFromLink"),
    urlBlocked: t("urlBlocked"),
    clipboardBlocked: t("clipboardBlocked"),
    clipboardEmpty: t("clipboardEmpty"),
    clipboardPasted: t("clipboardPasted"),
    unsupportedFile: (type: string, size: string) => t("unsupportedFile", { type, size }),
    someFilesSkipped: (type: string, size: string) => t("someFilesSkipped", { type, size }),
    unsupportedRemoteFile: (type: string) => t("unsupportedRemoteFile", { type }),
    remoteTooLarge: (size: string) => t("remoteTooLarge", { size }),

    // Buttons and states
    trySample: t("trySample"),
    clear: t("clear"),
    working: t("working"),
    download: t("download"),
    pageLabel: (page: number) => t("pageLabel", { page }),
    replaceFile: t("replaceFile"),
    morePages: (count: number) => t("morePages", { count }),
    addMore: t("addMore"),
    reading: t("reading"),
    unreadable: t("unreadable"),
    documentReady: t("documentReady"),
    privacyRibbon: t("privacyRibbon"),

    // A11y
    moveUp: (name: string) => t("moveUp", { name }),
    moveDown: (name: string) => t("moveDown", { name }),
    removeFile: (name: string) => t("removeFile", { name }),

    // Counts
    pages: (count: number) => t("pages", { count }),
    files: (count: number) => t("files", { count }),
    images: (count: number) => t("images", { count }),
    words: (count: number) => t("words", { count }),
    characters: (count: number) => t("characters", { count }),
    matches: (count: number) => t("matches", { count }),

    // Errors
    errorEncrypted: t("errorEncrypted"),
    errorDamaged: t("errorDamaged"),
    errorUnreadable: t("errorUnreadable"),
    errorNoPages: t("errorNoPages"),
    errorUnknown: t("errorUnknown"),

    // Password strength
    strength: (score: number) => {
      const key = STRENGTH_KEYS[Math.max(0, Math.min(STRENGTH_KEYS.length - 1, score))];
      return t(key);
    },
  }), [t]);
}

/**
 * Turn a thrown PDF error into a sentence a person can act on.
 *
 * The browser reports a broken document in several incompatible ways, and the
 * raw message says nothing about what to do next.
 */
export function usePdfErrorMessage() {
  const ui = usePdfUi();
  return useCallback((error: unknown): string => {
    switch (classifyPdfFailure(error)) {
      case "encrypted":
        return ui.errorEncrypted;
      case "damaged":
        return ui.errorDamaged;
      default:
        return ui.errorUnreadable;
    }
  }, [ui]);
}

/**
 * Per-tool workspace copy.
 *
 * `t` reads a message that is guaranteed to exist in `messages/en.json`;
 * `read` is the defensive variant for a label that may not have been written
 * yet, so a partially translated namespace still renders a readable control
 * instead of a raw message path.
 */
export function useToolUi(slug: string) {
  const t = useTranslations(`tools.${slug}.ui`);
  return useMemo(() => ({
    t,
    has: (key: string) => t.has(key),
    read: (key: string, literal: string) => (t.has(key) ? t(key) : literal),
  }), [t]);
}
