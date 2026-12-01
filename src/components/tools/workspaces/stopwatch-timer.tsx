"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";
import { CALCULATOR_DRAWERS } from "@/lib/tools/calculator-chrome";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Timer as TimerIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CalculatorDetailDrawer } from "@/components/tools/calculator-detail-drawer";
import {
  CopyButton,
  DownloadButton,
  HeroValue,
  Stat,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
  useCopyShortcut,
} from "@/components/tools/workspace-ui";
import {
  buildLaps,
  formatElapsed,
  formatLapsReport,
  lapHighlights,
  type Lap,
  type StopwatchValue,
} from "./stopwatch-timer.logic";

const SAMPLE_SPLITS = [12_340, 22_210, 37_230];

export default function StopwatchTimer() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();

  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [laps, setLaps] = useState<Lap[]>([]);
  const runningRef = useRef(false);
  const startRef = useRef(0);
  const baseRef = useRef(0);
  const elapsedRef = useRef(0);

  const nf = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
    [locale],
  );
  const value = useMemo<StopwatchValue>(
    () => ({ elapsedMs, laps, ...lapHighlights(laps) }),
    [elapsedMs, laps],
  );

  useEffect(() => { runningRef.current = running; }, [running]);

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const tick = () => {
      elapsedRef.current = baseRef.current + (performance.now() - startRef.current);
      setElapsedMs(elapsedRef.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  const start = useCallback(() => {
    startRef.current = performance.now();
    baseRef.current = elapsedRef.current;
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    if (!runningRef.current) return;
    const next = baseRef.current + (performance.now() - startRef.current);
    elapsedRef.current = next;
    setElapsedMs(next);
    setRunning(false);
  }, []);

  const toggle = useCallback(() => {
    if (runningRef.current) pause();
    else start();
  }, [pause, start]);

  const recordLap = useCallback(() => {
    if (!runningRef.current) return;
    const current = baseRef.current + (performance.now() - startRef.current);
    elapsedRef.current = current;
    setElapsedMs(current);
    setLaps((previous) => {
      const last = previous.length ? previous[previous.length - 1].splitMs : 0;
      if (current <= last) return previous;
      return buildLaps([...previous.map((lap) => lap.splitMs), current]);
    });
  }, []);

  const resetClock = useCallback(() => {
    setRunning(false);
    runningRef.current = false;
    startRef.current = 0;
    baseRef.current = 0;
    elapsedRef.current = 0;
    setElapsedMs(0);
    setLaps([]);
  }, []);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || (target && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName))) return;
      if (event.code === "Space" || event.key === " ") {
        event.preventDefault();
        toggle();
        return;
      }
      if (event.key.toLowerCase() === "l") {
        event.preventDefault();
        if (runningRef.current) recordLap();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [toggle, recordLap]);

  const reportText = useMemo(
    () => formatLapsReport(
      value,
      {
        title: tw("stopwatch-timer.reportTitle"),
        elapsed: tw("stopwatch-timer.reportElapsed"),
        lap: tw("stopwatch-timer.lapWord"),
        split: tw("stopwatch-timer.splitLabel"),
        fastest: tw("stopwatch-timer.fastestLabel"),
        slowest: tw("stopwatch-timer.slowestLabel"),
      },
      (number) => nf.format(number),
    ),
    [value, tw, nf],
  );

  const handleCopyShortcut = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopyShortcut);

  const handleSample = () => {
    const sampleLaps = buildLaps(SAMPLE_SPLITS);
    const total = sampleLaps[sampleLaps.length - 1].splitMs;
    setRunning(false);
    runningRef.current = false;
    startRef.current = 0;
    baseRef.current = total;
    elapsedRef.current = total;
    setElapsedMs(total);
    setLaps(sampleLaps);
  };
  return (
    <ProtoCalculatorCard
      slug="stopwatch-timer"
      title={tw("stopwatch-timer.title")}
      icon="Timer"
      sampleLabel={tw("stopwatch-timer.trySample")}
      resetLabel={tw("stopwatch-timer.reset")}
      onSample={handleSample}
      onReset={resetClock}
      tabs={[
        { value: "stopwatch", label: tw("stopwatch-timer.title") },
        { value: "laps", label: tw("stopwatch-timer.lapsTitle") },
      ]}
      tabValue="stopwatch"
      onTabChange={() => {}}
      fields={[]}
      resultEyebrow={tw("stopwatch-timer.elapsedLabel")}
      resultPill={running ? tw("stopwatch-timer.statusRunning") : tw("stopwatch-timer.statusPaused")}
      hero={formatElapsed(elapsedMs)}
      timer={{
        primary: running ? tw("stopwatch-timer.pause") : tw("stopwatch-timer.start"),
        onPrimary: toggle,
        running,
        soft: tw("stopwatch-timer.reset"),
        onSoft: resetClock,
        ghost: tw("stopwatch-timer.lap"),
        onGhost: recordLap,
      }}
      stats={[
        { label: tw("stopwatch-timer.lapCountLabel"), value: String(value.laps.length) },
        { label: tw("stopwatch-timer.fastestLabel"), value: value.fastestIndex !== null ? formatElapsed(value.laps[value.fastestIndex].lapMs) : tw("stopwatch-timer.noneLabel") },
        { label: tw("stopwatch-timer.slowestLabel"), value: value.slowestIndex !== null ? formatElapsed(value.laps[value.slowestIndex].lapMs) : tw("stopwatch-timer.noneLabel") },
      ]}
      formula={value.laps.length ? value.laps.map((lap, index) => `Lap ${index + 1} ${formatElapsed(lap.lapMs)}`).join("  ") : tw("stopwatch-timer.keyboardHint")}
      drawer={
        value.laps.length
          ? {
              buttonLabel: "View split laps",
              ...CALCULATOR_DRAWERS["stopwatch-timer"],
              rows: [
                ["Lap", "Split", "Best", "Total"],
                ...value.laps.map((lap, index) => [
                  String(index + 1),
                  formatElapsed(lap.lapMs),
                  value.fastestIndex !== null ? formatElapsed(value.laps[value.fastestIndex].lapMs) : "",
                  formatElapsed(lap.splitMs),
                ]),
              ],
            }
          : undefined
      }
    />
  );
}
