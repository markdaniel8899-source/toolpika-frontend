"use client";

import { ProtoCalculatorCard, ProtoSelect } from "@/components/tools/proto-calculator-card";
import type { ProtoStat } from "@/components/tools/proto-calculator-card";

import { ToolTrustBadges } from "@/components/tools/tool-trust-badges";
import { WishlistButton } from "@/components/tools/wishlist-button";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Moon, Plus, Sun, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolIcon } from "@/components/tools/tool-icon";
import {
  CopyButton,
  DownloadButton,
  FieldHint,
  NumberStepper,
  SegmentedControl,
  ToolBadge,
  ToolEmpty,
  ToolField,
  ToolFormulaNote,
  selectClassName,
  useCopyShortcut,
  usePersistedOptions,
} from "@/components/tools/workspace-ui";
import {
  convertTimes,
  MAX_HOUR_SHIFT,
  TIME_ZONES,
  type TimeErrorCode,
} from "./timezone-converter.logic";

const ERROR_ID = "tp-timezone-error";
const QUICK_SHIFTS = [-8, -4, 0, 1, 4, 8] as const;
type ClockFormat = "12" | "24";

const ZONE_LABEL_KEYS: Record<string, string> = {
  UTC: "timezone-converter.zoneUtc",
  "America/Los_Angeles": "timezone-converter.zoneLosAngeles",
  "America/New_York": "timezone-converter.zoneNewYork",
  "Europe/London": "timezone-converter.zoneLondon",
  "Europe/Berlin": "timezone-converter.zoneBerlin",
  "Asia/Kolkata": "timezone-converter.zoneKolkata",
  "Asia/Tokyo": "timezone-converter.zoneTokyo",
  "Australia/Sydney": "timezone-converter.zoneSydney",
};

function ZoneCombobox({
  id,
  label,
  value,
  options,
  placeholder,
  emptyLabel,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly string[];
  placeholder: string;
  emptyLabel: string;
  onChange: (zone: string) => void;
}) {
  const tw = useTranslations("tools");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [open]);

  const labelFor = (zone: string) => tw(ZONE_LABEL_KEYS[zone] ?? "timezone-converter.zoneUtc");
  const filtered = options.filter((zone) => {
    const needle = query.trim().toLowerCase();
    return needle === ""
      || labelFor(zone).toLowerCase().includes(needle)
      || zone.toLowerCase().includes(needle);
  });

  const pick = (zone: string) => {
    onChange(zone);
    setQuery("");
    setOpen(false);
  };

  return (
    <div className="tp-tool-group tp-tool-group--flush" ref={rootRef}>
      <label htmlFor={id} className="text-sm font-medium text-[var(--text)]">{label}</label>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-label={label}
        autoComplete="off"
        className={selectClassName}
        value={open ? query : (value ? labelFor(value) : "")}
        placeholder={placeholder}
        onFocus={() => { setQuery(""); setOpen(true); }}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          const first = filtered[0];
          if (event.key === "Enter" && first) {
            event.preventDefault();
            pick(first);
          }
        }}
      />
      {open ? (
        <div
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className="flex max-h-44 flex-col gap-1 overflow-auto rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-1"
        >
          {filtered.length === 0 ? (
            <p className="tp-tool-hint" style={{ padding: "6px 8px", margin: 0 }}>{emptyLabel}</p>
          ) : filtered.map((zone) => (
            <button
              key={zone}
              type="button"
              role="option"
              aria-selected={zone === value}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-start text-xs text-[var(--text)] hover:bg-[var(--accent-wash)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              onClick={() => pick(zone)}
            >
              <span>{labelFor(zone)}</span>
              <span className="tp-tool-hint" dir="ltr">{zone}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function formatClock(timeLabel: string, format: ClockFormat): string {
  if (format === "24" || !timeLabel.includes(":")) return timeLabel;
  const [rawHour, minute] = timeLabel.split(":");
  const hour = Number(rawHour);
  if (!Number.isFinite(hour) || !minute) return timeLabel;
  const suffix = hour < 12 ? "AM" : "PM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minute} ${suffix}`;
}

export default function TimezoneConverter() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();

  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [clockFormat, setClockFormat] = useState<ClockFormat>("24");
  const [addingTarget, setAddingTarget] = useState(false);
  const { options, update, reset: resetOptions } = usePersistedOptions<{
    baseZone: string;
    selectedZones: string[];
    hourShift: number;
  }>("toolpika:timezone-converter", {
    baseZone: "UTC",
    selectedZones: ["UTC", "America/New_York", "Asia/Tokyo"],
    hourShift: 0,
  });

  const conversion = useMemo(
    () => convertTimes({
      date,
      time,
      baseZone: options.baseZone,
      selectedZones: options.selectedZones,
      hourShift: options.hourShift,
    }, locale),
    [date, time, options, locale],
  );

  const errorText = (() => {
    const code: TimeErrorCode | undefined = conversion.error?.code;
    switch (code) {
      case "EMPTY_DATE":
        return `${tw("timezone-converter.errorEmptyDate")} ${tw("timezone-converter.fixDate")}`;
      case "INVALID_DATE":
        return `${tw("timezone-converter.errorInvalidDate")} ${tw("timezone-converter.fixDate")}`;
      case "INVALID_TIME":
        return `${tw("timezone-converter.errorInvalidTime")} ${tw("timezone-converter.fixTime")}`;
      case "EMPTY_ZONES":
        return `${tw("timezone-converter.errorEmptyZones")} ${tw("timezone-converter.fixZones")}`;
      case "INVALID_BASE_ZONE":
        return `${tw("timezone-converter.errorBaseZone")} ${tw("timezone-converter.fixZones")}`;
      default:
        return "";
    }
  })();

  const describedBy = errorText ? ERROR_ID : undefined;
  const ready = conversion.zones.length > 0 && !errorText;

  const offsetText = useCallback(
    (hours: number) => hours === 0
      ? tw("timezone-converter.offsetSame")
      : hours > 0
        ? tw("timezone-converter.offsetAhead", { hours })
        : tw("timezone-converter.offsetBehind", { hours: Math.abs(hours) }),
    [tw],
  );

  const shiftLabel = (hours: number) => hours === 0
    ? tw("timezone-converter.shiftNone")
    : tw("timezone-converter.shiftLabel", { hours: hours > 0 ? `+${hours}` : String(hours) });

  const zoneLabel = useCallback(
    (zone: string) => tw(ZONE_LABEL_KEYS[zone] ?? "timezone-converter.zoneUtc"),
    [tw],
  );

  const reportText = useMemo(() => {
    if (!ready) return "";
    return [
      tw("timezone-converter.reportTitle"),
      `${tw("timezone-converter.baseLabel")}: ${conversion.baseDate} ${conversion.baseTime} ${zoneLabel(options.baseZone)}`,
      "",
      ...conversion.zones.map((zone) =>
        `${zoneLabel(zone.zone)}: ${zone.dateLabel} ${formatClock(zone.timeLabel, clockFormat)} (${offsetText(zone.offsetHours)})`,
      ),
    ].join("\n");
  }, [ready, conversion, options.baseZone, clockFormat, offsetText, tw, zoneLabel]);

  const handleCopyShortcut = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopyShortcut);

  const handleNow = () => {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, "0");
    setDate(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
    setTime(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
  };

  const handleReset = () => {
    setDate("");
    setTime("");
    setClockFormat("24");
    setAddingTarget(false);
    resetOptions();
  };

  const addTargetZone = (zone: string) => {
    if (!options.selectedZones.includes(zone)) {
      update({ selectedZones: [...options.selectedZones, zone] });
    }
    setAddingTarget(false);
  };

  const removeTargetZone = (zone: string) => {
    update({ selectedZones: options.selectedZones.filter((item) => item !== zone) });
  };

  const availableZones = TIME_ZONES.filter((zone) => !options.selectedZones.includes(zone));
  const formatOptions: { value: ClockFormat; label: string }[] = [
    { value: "12", label: tw("timezone-converter.format12") },
    { value: "24", label: tw("timezone-converter.format24") },
  ];
  return (
    <ProtoCalculatorCard
      slug="timezone-converter"
      title={tw("timezone-converter.title")}
      icon="Clock"
      sampleLabel={tw("timezone-converter.resetToNow")}
      resetLabel={tw("timezone-converter.reset")}
      onSample={handleNow}
      onReset={handleReset}
      tabs={[
        { value: "America/New_York", label: tw("timezone-converter.zoneNewYork") },
        { value: "Europe/London", label: tw("timezone-converter.zoneLondon") },
        { value: "Asia/Tokyo", label: tw("timezone-converter.zoneTokyo") },
      ]}
      tabValue={options.baseZone}
      onTabChange={(next) => update({ baseZone: next })}
      cityAdd={{
        label: tw("timezone-converter.addZone"),
        cities: availableZones.map(zoneLabel),
        onCity: (city) => {
          const zone = TIME_ZONES.find((item) => zoneLabel(item) === city);
          if (zone) addTargetZone(zone);
        },
      }}
      fields={[
        { id: "tp-tz-date", label: tw("timezone-converter.dateLabel"), value: date, onChange: setDate, type: "date" },
        { id: "tp-tz-time", label: tw("timezone-converter.timeLabel"), value: time, onChange: setTime, type: "time" },
      ]}
      extraInputs={
        <>
          <div className="tp-pc-field tp-pc-extra">
            <label htmlFor="tp-tz-base">{tw("timezone-converter.baseZoneLabel")}</label>
            <ProtoSelect
              id="tp-tz-base"
              value={options.baseZone}
              options={TIME_ZONES.map((zone) => ({ value: zone, label: zoneLabel(zone) }))}
              onChange={(value) => update({ baseZone: value })}
            />
          </div>
          <div className="tp-pc-row-list">
            {options.selectedZones.map((zone) => (
              <span key={zone}>
                {zoneLabel(zone)}
                <button type="button" onClick={() => removeTargetZone(zone)} aria-label={tw("timezone-converter.removeZone", { zone: zoneLabel(zone) })}>x</button>
              </span>
            ))}
          </div>
          <div className="tp-pc-tabs" role="tablist" aria-label={tw("timezone-converter.formatLabel")}>
            {formatOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={clockFormat === option.value}
                className={clockFormat === option.value ? "is-on" : ""}
                onClick={() => setClockFormat(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </>
      }
      resultEyebrow={tw("timezone-converter.reportTitle")}
      resultPill={formatOptions.find((option) => option.value === clockFormat)?.label}
      hero={ready ? formatClock(conversion.zones[0].timeLabel, clockFormat) : ""}
      heroUnit={ready ? zoneLabel(conversion.zones[0].zone) : ""}
      stats={conversion.zones.slice(0, 3).map((zone) => ({
        label: zoneLabel(zone.zone),
        value: `${formatClock(zone.timeLabel, clockFormat)} (${offsetText(zone.offsetHours)})`,
      })) as [ProtoStat, ProtoStat, ProtoStat]}
      formula={ready ? `${date} ${time} ${zoneLabel(options.baseZone)} - ${shiftLabel(options.hourShift)}` : tw("timezone-converter.reportTitle")}
      error={errorText}
    />
  );
}
