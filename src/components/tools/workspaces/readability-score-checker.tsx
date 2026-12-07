"use client";

import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Gauge } from "lucide-react";
import {
  CopyButton,
  DownloadButton,
  ToolBadge,
  ToolPane,
  ToolShell,
  useCopyShortcut,
  useDebounced,
  useToolNotice,
} from "@/components/tools/workspace-ui";
import {
  analyzeReadability,
  ReadabilityInputError,
  type FleschBand,
  type GradeBand,
} from "./readability-score-checker.logic";

const SAMPLE =
  "Clear writing respects the reader. Short sentences carry one idea each, and familiar words keep the meaning easy to follow. Aim for a paragraph a busy person can understand on the first read.";

type Tone = "success" | "warning" | "danger";

const BAND_TONE: Record<FleschBand, Tone> = {
  veryEasy: "success",
  easy: "success",
  standard: "success",
  fairlyDifficult: "warning",
  difficult: "danger",
  veryDifficult: "danger",
};

const GRADE_TONE: Record<GradeBand, Tone> = {
  upTo8: "success",
  grades9to12: "warning",
  grade13Plus: "danger",
};

/** Quiet, borderless waiting state for the result pane. */
function ResultEmpty({
  icon,
  title,
  hint,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 px-5 py-10 text-center">
      <span
        className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--accent-wash)] text-[var(--accent)]"
        aria-hidden="true"
      >
        {icon}
      </span>
      <p className="m-0 text-sm font-semibold text-[var(--text)]">{title}</p>
      {hint ? (
        <p className="m-0 max-w-[38ch] text-xs leading-[1.6] text-[var(--muted)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Compact stat card with an indigo value, aligned across the row. */
function ResultStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-0 rounded-xl bg-[var(--surface-raised)] px-3 py-2.5">
      <dt className="m-0 text-[11px] font-medium leading-[1.35] text-[var(--muted)]">
        {label}
      </dt>
      <dd className="m-0 mt-1 text-lg font-semibold tabular-nums text-[var(--accent)]">
        {value}
      </dd>
    </div>
  );
}

export default function ReadabilityScoreChecker() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const { notice, showNotice, clearNotice } = useToolNotice();
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const delayedText = useDebounced(text, 180);

  const labels = useMemo(
    () => ({
      band: {
        veryEasy: tw("readability-score-checker.bandVeryEasy"),
        easy: tw("readability-score-checker.bandEasy"),
        standard: tw("readability-score-checker.bandStandard"),
        fairlyDifficult: tw("readability-score-checker.bandFairlyDifficult"),
        difficult: tw("readability-score-checker.bandDifficult"),
        veryDifficult: tw("readability-score-checker.bandVeryDifficult"),
      } satisfies Record<FleschBand, string>,
      grade: {
        upTo8: tw("readability-score-checker.gradeUpTo8"),
        grades9to12: tw("readability-score-checker.grade9to12"),
        grade13Plus: tw("readability-score-checker.grade13Plus"),
      } satisfies Record<GradeBand, string>,
      explain: {
        veryEasy: tw("readability-score-checker.explainVeryEasy"),
        easy: tw("readability-score-checker.explainEasy"),
        standard: tw("readability-score-checker.explainStandard"),
        fairlyDifficult: tw("readability-score-checker.explainFairlyDifficult"),
        difficult: tw("readability-score-checker.explainDifficult"),
        veryDifficult: tw("readability-score-checker.explainVeryDifficult"),
      } satisfies Record<FleschBand, string>,
    }),
    [tw],
  );

  const evaluation = useMemo(() => {
    if (!delayedText.trim()) return { result: null, error: "" };
    try {
      return { result: analyzeReadability(delayedText), error: "" };
    } catch (caught) {
      if (
        caught instanceof ReadabilityInputError &&
        caught.code === "TOO_LARGE"
      ) {
        return { result: null, error: tw("readability-score-checker.tooLarge") };
      }
      return { result: null, error: tw("readability-score-checker.error") };
    }
  }, [delayedText, tw]);

  const result = evaluation.result;
  const wordCount = useMemo(
    () => (text.trim() ? text.trim().split(/\s+/u).length : 0),
    [text],
  );

  const report = useMemo(() => {
    if (!result) return "";
    return [
      tw("readability-score-checker.title"),
      `${tw("readability-score-checker.scoreLabel")}: ${result.flesch} (${labels.band[result.band]})`,
      `${tw("readability-score-checker.gradeLabel")}: ${result.grade} (${labels.grade[result.gradeBand]})`,
      `${tw("readability-score-checker.statWords")}: ${result.words}`,
      `${tw("readability-score-checker.statSentences")}: ${result.sentences}`,
      `${tw("readability-score-checker.statSyllables")}: ${result.syllables}`,
      `${tw("readability-score-checker.statAvgSentence")}: ${result.avgWordsPerSentence}`,
      `${tw("readability-score-checker.statAvgSyllable")}: ${result.avgSyllablesPerWord}`,
      "",
      labels.explain[result.band],
      "",
      tw("readability-score-checker.reportDisclaimer"),
    ].join("\n");
  }, [labels, result, tw]);

  const handleSample = useCallback(() => {
    setText(SAMPLE);
    clearNotice();
    inputRef.current?.focus();
  }, [clearNotice]);

  const handleReset = useCallback(() => {
    setText("");
    clearNotice();
    inputRef.current?.focus();
  }, [clearNotice]);

  const copyShortcut = useCallback(() => {
    if (!report) return;
    navigator.clipboard.writeText(report).catch(() => {
      showNotice(tw("readability-score-checker.copyUnavailable"));
    });
  }, [report, showNotice, tw]);
  useCopyShortcut(copyShortcut);

  return (
    <ToolShell
      slug="readability-score-checker"
      title={tw("readability-score-checker.title")}
      icon="Gauge"
      sampleLabel={tw("readability-score-checker.trySample")}
      resetLabel={tw("readability-score-checker.reset")}
      onSample={handleSample}
      onReset={handleReset}
      notice={notice}
      input={
        <ToolPane
          id="readability-input-title"
          title={tw("readability-score-checker.inputTitle")}
        >
          <div className="tp-tool-group">
            <label className="tp-tool-label" htmlFor="readability-input">
              {tw("readability-score-checker.textLabel")}
            </label>
            <textarea
              id="readability-input"
              ref={inputRef}
              className="tp-tool-editor"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                clearNotice();
              }}
              placeholder={t("startTyping")}
              aria-label={tw("readability-score-checker.textLabel")}
              aria-describedby={evaluation.error ? "readability-error" : undefined}
              spellCheck
            />
            <p className="m-0 text-[12px] leading-[1.6] text-[var(--muted)]" aria-live="polite">
              {text.length} {t("characters").toLowerCase()} · {wordCount} {t("words").toLowerCase()}
            </p>
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="readability-result-title"
          title={tw("readability-score-checker.resultTitle")}
          result
        >
          {evaluation.error ? (
            <p id="readability-error" className="tp-tool-error" role="alert">
              {evaluation.error}
            </p>
          ) : null}

          {result ? (
            <div className="tp-tool-result" aria-live="polite">
              <div className="rounded-xl bg-[var(--accent-wash)] px-5 py-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                    {tw("readability-score-checker.scoreLabel")}
                  </span>
                  <ToolBadge tone={BAND_TONE[result.band]}>
                    {labels.band[result.band]}
                  </ToolBadge>
                </div>
                <strong className="mt-2 block text-[clamp(2rem,5vw,3rem)] font-bold leading-none tracking-[-0.03em] text-[var(--accent)]">
                  {result.flesch}
                </strong>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                  {tw("readability-score-checker.gradeLabel")}
                </span>
                <ToolBadge tone={GRADE_TONE[result.gradeBand]}>
                  {result.grade} ({labels.grade[result.gradeBand]})
                </ToolBadge>
              </div>

              <p className="m-0 text-[13px] leading-[1.65] text-[var(--text)]">
                {labels.explain[result.band]}
              </p>

              <dl
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(132px, 1fr))",
                  gap: 10,
                  margin: 0,
                }}
              >
                <ResultStat
                  label={tw("readability-score-checker.statWords")}
                  value={result.words}
                />
                <ResultStat
                  label={tw("readability-score-checker.statSentences")}
                  value={result.sentences}
                />
                <ResultStat
                  label={tw("readability-score-checker.statSyllables")}
                  value={result.syllables}
                />
                <ResultStat
                  label={tw("readability-score-checker.statAvgSentence")}
                  value={result.avgWordsPerSentence}
                />
                <ResultStat
                  label={tw("readability-score-checker.statAvgSyllable")}
                  value={result.avgSyllablesPerWord}
                />
              </dl>

              <p className="m-0 text-[12px] leading-[1.6] text-[var(--muted)]">
                {tw("readability-score-checker.scaleHint")}
              </p>
              {result.assumedSingleSentence ? (
                <p className="tp-tool-notice" role="status">
                  {tw("readability-score-checker.assumedSentence")}
                </p>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <CopyButton
                  text={report}
                  label={t("copy")}
                  copiedLabel={t("copied")}
                />
                <DownloadButton
                  content={report}
                  fileName="readability-report.txt"
                  label={t("download")}
                />
              </div>
            </div>
          ) : evaluation.error ? null : (
            <ResultEmpty
              icon={<Gauge aria-hidden="true" />}
              title={tw("readability-score-checker.emptyTitle")}
              hint={tw("readability-score-checker.emptyHint")}
            />
          )}
        </ToolPane>
      }
    />
  );
}
