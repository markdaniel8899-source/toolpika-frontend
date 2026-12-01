"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  NumberStepper,
  Stat,
  ToggleSwitch,
  ToolBadge,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  useToolNotice,
} from "@/components/tools/workspace-ui";
import {
  DEFAULTS,
  LONG_BREAK_EVERY,
  MAX_MINUTES,
  MIN_MINUTES,
  formatClock,
  nextPhaseAfterWork,
  parseDuration,
  phaseSeconds,
  roundsUntilLongBreak,
  tick,
  type DurationError,
  type Durations,
  type TimerPhase,
} from "./pomodoro-timer.logic";

const ERROR_ID = "tp-pomodoro-error";

type RawDurations = Record<keyof Durations, string>;

const SAMPLE_RAW: RawDurations = {
  work: String(DEFAULTS.work),
  shortBreak: String(DEFAULTS.shortBreak),
  longBreak: String(DEFAULTS.longBreak),
};

export default function PomodoroTimer() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const [raw, setRaw] = useState<RawDurations>(SAMPLE_RAW);
  const [durations, setDurations] = useState<Durations>(DEFAULTS);
  const [phase, setPhase] = useState<TimerPhase>("work");
  const [remaining, setRemaining] = useState(phaseSeconds("work", DEFAULTS));
  const [rounds, setRounds] = useState(0);
  const [running, setRunning] = useState(false);
  const [autoStartNext, setAutoStartNext] = useState(false);
  const runningRef = useRef(running);
  const autoStartRef = useRef(autoStartNext);
  const intervalRef = useRef<number | null>(null);
  const { notice, showNotice, clearNotice } = useToolNotice();

  const errors: Record<keyof Durations, DurationError | undefined> = {
    work: parseDuration(raw.work).error,
    shortBreak: parseDuration(raw.shortBreak).error,
    longBreak: parseDuration(raw.longBreak).error,
  };
  const firstError = errors.work ?? errors.shortBreak ?? errors.longBreak;

  const errorMessages: Record<DurationError, string> = {
    EMPTY: tw("pomodoro-timer.errorEmpty"),
    NOT_NUMBER: tw("pomodoro-timer.errorNotNumber"),
    OUT_OF_RANGE: tw("pomodoro-timer.errorOutOfRange"),
  };

  useEffect(() => {
    runningRef.current = running;
  }, [running]);

  useEffect(() => {
    autoStartRef.current = autoStartNext;
  }, [autoStartNext]);

  useEffect(() => {
    if (runningRef.current) return;
    setRemaining(phaseSeconds(phase, durations));
  }, [phase, durations]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((previous) => tick(previous));
    }, 1000);
    intervalRef.current = id;
    return () => {
      window.clearInterval(id);
      if (intervalRef.current === id) intervalRef.current = null;
    };
  }, [running, phase]);

  useEffect(() => {
    if (!running || remaining > 0 || firstError) return;
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setRunning(autoStartRef.current);

    if (phase === "work") {
      const completed = rounds + 1;
      const next = nextPhaseAfterWork(completed);
      setRounds(completed);
      setPhase(next);
      setRemaining(phaseSeconds(next, durations));
      showNotice(
        next === "longBreak"
          ? tw("pomodoro-timer.completeLongBreak")
          : tw("pomodoro-timer.completeWork"),
      );
    } else {
      setPhase("work");
      setRemaining(phaseSeconds("work", durations));
      showNotice(tw("pomodoro-timer.completeBreak"));
    }
  }, [remaining, phase, rounds, durations, firstError, running, showNotice, tw]);

  const changeDuration = (key: keyof Durations, value: string) => {
    setRaw((previous) => ({ ...previous, [key]: value }));
    const parsed = parseDuration(value);
    if (!parsed.error && parsed.minutes !== null) {
      setDurations((previous) => ({ ...previous, [key]: parsed.minutes as number }));
    }
  };

  const resetTimer = () => {
    setRunning(false);
    setRounds(0);
    setPhase("work");
    setRemaining(phaseSeconds("work", durations));
    clearNotice();
  };

  const loadSample = () => {
    setRunning(false);
    setRaw(SAMPLE_RAW);
    setDurations(DEFAULTS);
    setRounds(0);
    setPhase("work");
    setRemaining(phaseSeconds("work", DEFAULTS));
    clearNotice();
  };

  const phaseLabel =
    phase === "work"
      ? tw("pomodoro-timer.phaseWork")
      : phase === "shortBreak"
        ? tw("pomodoro-timer.phaseShortBreak")
        : tw("pomodoro-timer.phaseLongBreak");
  const statusLabel = running
    ? tw("pomodoro-timer.statusRunning")
    : tw("pomodoro-timer.statusPaused");
  const badgeTone = phase === "work" ? "accent" : "success";
  const clock = formatClock(remaining);
  return (
    <ProtoCalculatorCard
      slug="pomodoro-timer"
      title={tw("pomodoro-timer.title")}
      icon="Clock"
      sampleLabel={tw("pomodoro-timer.trySample")}
      resetLabel={tw("pomodoro-timer.reset")}
      onSample={loadSample}
      onReset={resetTimer}
      tabs={[
        { value: "work", label: tw("pomodoro-timer.phaseWork") },
        { value: "shortBreak", label: tw("pomodoro-timer.phaseShortBreak") },
        { value: "longBreak", label: tw("pomodoro-timer.phaseLongBreak") },
      ]}
      tabValue={phase}
      onTabChange={(next) => {
        setRunning(false);
        setPhase(next as TimerPhase);
        setRemaining(phaseSeconds(next as TimerPhase, durations));
        clearNotice();
      }}
      fields={[
        { id: "tp-pomo-work", label: tw("pomodoro-timer.durationWork"), value: raw.work, onChange: (value) => changeDuration("work", value), suffix: "min" },
        { id: "tp-pomo-short", label: tw("pomodoro-timer.durationShort"), value: raw.shortBreak, onChange: (value) => changeDuration("shortBreak", value), suffix: "min" },
        { id: "tp-pomo-long", label: tw("pomodoro-timer.durationLong"), value: raw.longBreak, onChange: (value) => changeDuration("longBreak", value), suffix: "min" },
        { id: "tp-pomo-rounds", label: tw("pomodoro-timer.longBreakInLabel"), value: String(LONG_BREAK_EVERY), onChange: () => {}, readOnly: true },
      ]}
      resultEyebrow={`${phaseLabel.toUpperCase()} · ${tw("pomodoro-timer.completedRoundsLabel")} ${rounds + 1}`}
      resultPill={running ? tw("pomodoro-timer.statusRunning") : tw("pomodoro-timer.statusPaused")}
      hero={clock}
      timer={{
        primary: running ? tw("pomodoro-timer.pause") : tw("pomodoro-timer.start"),
        onPrimary: () => { if (firstError) return; setRunning(!running); },
        running,
        soft: tw("pomodoro-timer.reset"),
        onSoft: resetTimer,
        ghost: "Lap",
        onGhost: () => showNotice(phaseLabel),
      }}
      stats={[
        { label: tw("pomodoro-timer.completedRoundsLabel"), value: String(rounds) },
        { label: tw("pomodoro-timer.longBreakInLabel"), value: `${roundsUntilLongBreak(rounds)} rounds` },
        { label: tw("pomodoro-timer.phaseWork"), value: phaseLabel },
      ]}
      formula={`${durations.work} min focus - ${durations.shortBreak} min short break`}
      note={notice || undefined}
      error={firstError ? errorMessages[firstError] : undefined}
    />
  );
}
