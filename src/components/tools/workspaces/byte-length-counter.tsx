"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Ruler } from "lucide-react";
import {
  HeroValue,
  Stat,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
} from "@/components/tools/workspace-ui";
import {
  LENGTH_LIMITS,
  checkLimits,
  measureText,
} from "./byte-length-counter.logic";

export default function ByteLengthCounter() {
  const tw = useTranslations("tools");
  const sourceRef = useRef<HTMLTextAreaElement | null>(null);
  const [source, setSource] = useState("");

  const report = useMemo(() => measureText(source), [source]);
  const limits = useMemo(() => checkLimits(source), [source]);

  return (
    <ToolShell
      slug="byte-length-counter"
      title={tw("byte-length-counter.title")}
      icon="Ruler"
      sampleLabel={tw("byte-length-counter.trySample")}
      resetLabel={tw("byte-length-counter.clear")}
      onSample={() => {
        setSource(
          tw("byte-length-counter.sampleText"),
        );
        sourceRef.current?.focus();
      }}
      onReset={() => {
        setSource("");
        sourceRef.current?.focus();
      }}
      ribbonNote={tw("byte-length-counter.privacyRibbon")}
      input={
        <ToolPane
          id="byte-length-counter-input-title"
          title={tw("byte-length-counter.inputLabel")}
          hint={tw("byte-length-counter.inputHint")}
          footer={
            source ? (
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="neutral">
                  {tw("byte-length-counter.charsLabel")}: {report.graphemes}
                </ToolBadge>
                <ToolBadge tone="neutral">
                  {tw("byte-length-counter.bytesLabel")}: {report.bytes}
                </ToolBadge>
              </div>
            ) : null
          }
        >
          <textarea
            id="byte-length-counter-source"
            ref={sourceRef}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            aria-label={tw("byte-length-counter.inputLabel")}
            placeholder={tw("byte-length-counter.inputPlaceholder")}
            spellCheck={false}
            dir="ltr"
            rows={12}
            className="tp-tool-editor scrollbar-thin !mt-2 !min-h-[240px]"
          />
        </ToolPane>
      }
      result={
        <ToolPane
          id="byte-length-counter-result-title"
          title={tw("byte-length-counter.outputLabel")}
          result
        >
          {!source ? (
            <ToolEmpty
              icon={<Ruler className="h-5 w-5" aria-hidden="true" />}
              title={tw("byte-length-counter.emptyTitle")}
              hint={tw("byte-length-counter.emptyHint")}
            />
          ) : (
            <div className="tp-tool-result !gap-3" aria-live="polite">
              <HeroValue
                label={tw("byte-length-counter.graphemesLabel")}
                value={String(report.graphemes)}
                note={`${report.bytes} ${tw("byte-length-counter.bytesLabel").toLowerCase()} · ${report.words} ${tw("byte-length-counter.wordsLabel").toLowerCase()}`}
              />

              <dl className="tp-tool-stats !mb-0">
                <Stat label={tw("byte-length-counter.bytesLabel")} value={report.bytes} />
                <Stat label={tw("byte-length-counter.codeUnitsLabel")} value={report.codeUnits} />
                <Stat label={tw("byte-length-counter.wordsLabel")} value={report.words} />
                <Stat label={tw("byte-length-counter.sentencesLabel")} value={report.sentences} />
                <Stat label={tw("byte-length-counter.linesLabel")} value={report.lines} />
                <Stat label={tw("byte-length-counter.longestLineLabel")} value={report.longestLine} />
              </dl>

              <div className="flex flex-col gap-2.5">
                {limits.map((status) => {
                  const percent = Math.min(100, Math.round(status.ratio * 100));
                  const tone = status.over ? "danger" : status.near ? "warning" : "accent";
                  return (
                    <div key={status.limit.id} className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                        <span className="font-semibold text-[var(--text)]">{status.limit.label}</span>
                        <span className="text-[var(--text-muted)]">
                          {status.value} / {status.limit.max} {status.limit.unit}
                        </span>
                      </div>
                      <div className="tp-tool-progress">
                        <span style={{ width: `${percent}%` }} />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <ToolBadge tone={tone}>
                          {status.over
                            ? `${status.limit.max - status.value} ${tw("byte-length-counter.overLabel")}`
                            : status.near
                              ? tw("byte-length-counter.nearLabel")
                              : `${status.remaining} ${tw("byte-length-counter.leftLabel")}`}
                        </ToolBadge>
                        <span className="tp-tool-hint">{status.limit.note}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="tp-tool-hint">
                {LENGTH_LIMITS.length} {tw("byte-length-counter.limitsLabel")}
              </p>
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
