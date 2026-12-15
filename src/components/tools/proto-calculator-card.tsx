"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, ShieldCheck } from "lucide-react";
import { ToolIcon } from "@/components/tools/tool-icon";
import { useToolChrome } from "@/components/tools/tool-chrome-context";
import { ShareLinkButton } from "@/components/tools/share-link-button";
import { WishlistButton } from "@/components/tools/wishlist-button";
import { CALCULATOR_RIBBON_LINES } from "@/lib/tools/calculator-chrome";

export type ProtoField = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  suffix?: string;
  inputMode?: "text" | "decimal" | "numeric";
  placeholder?: string;
  type?: string;
  readOnly?: boolean;
  options?: { value: string; label: string }[];
};

export type ProtoStat = { label: string; value: string };

export type ProtoDrawer = {
  buttonLabel: string;
  title: string;
  ratios: { label: string; percent: number }[];
  rows: string[][];
};

export type ProtoTimer = {
  primary: string;
  onPrimary: () => void;
  running?: boolean;
  soft: string;
  onSoft: () => void;
  ghost?: string;
  onGhost?: () => void;
};

export type ProtoCardProps = {
  slug: string;
  title: string;
  icon: string;
  sampleLabel: string;
  resetLabel: string;
  onSample: () => void;
  onReset: () => void;
  eyebrow?: string;
  tabs?: { value: string; label: string }[];
  tabValue?: string;
  onTabChange?: (value: string) => void;
  unitSwitch?: {
    metricLabel: string;
    imperialLabel: string;
    value: string;
    onChange: (value: string) => void;
  };
  roundPill?: { label: string; pressed: boolean; onChange: () => void };
  cityAdd?: { label: string; cities: string[]; onCity?: (city: string) => void };
  extraInputs?: ReactNode;
  fields: ProtoField[];
  resultEyebrow: string;
  resultPill?: string;
  hero: string;
  heroUnit?: string;
  stats: [ProtoStat, ProtoStat, ProtoStat];
  formula: string;
  note?: string;
  timer?: ProtoTimer;
  drawer?: ProtoDrawer;
  error?: string;
};

const SEG_COLORS = ["s0", "s1", "s2"] as const;

function useOutsideClose(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) close();
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

/** Themed dropdown with a soft arrow and a matching option card. */
export function ProtoSelect({
  id,
  value,
  options,
  onChange,
  placement = "down",
}: {
  id?: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  /** Open above the control when the card would clip a downward menu. */
  placement?: "down" | "up";
}) {
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, () => setOpen(false));
  const selected = options.find((option) => option.value === value);

  return (
    <div className="tp-pc-select-wrap" ref={ref}>
      <button
        id={id}
        type="button"
        className={`tp-pc-select${open ? " is-open" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span>{selected?.label ?? value}</span>
        <ChevronDown className="tp-pc-select-arrow" aria-hidden="true" />
      </button>
      {open ? (
        <div className={`tp-pc-menu${placement === "up" ? " tp-pc-menu--up" : ""}`} role="listbox" aria-label={selected?.label}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              className={`tp-pc-option${option.value === value ? " is-selected" : ""}`}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Editable date field with a themed calendar that picks year, month then day. */
export function ProtoDateInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"year" | "month" | "day">("year");
  const ref = useOutsideClose(open, () => setOpen(false));
  const today = new Date();
  const parsed = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
  const [view, setView] = useState(() => {
    const base = parsed ? new Date(Number(parsed[1]), Number(parsed[2]) - 1, 1) : today;
    return { year: base.getFullYear(), month: base.getMonth() };
  });
  const [yearStart, setYearStart] = useState(() =>
    Math.floor((parsed ? Number(parsed[1]) : today.getFullYear()) / 12) * 12,
  );

  const years = Array.from({ length: 12 }, (_, index) => yearStart + index);
  const monthNames = Array.from({ length: 12 }, (_, index) =>
    new Intl.DateTimeFormat(undefined, { month: "short" }).format(new Date(2020, index, 1)),
  );
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long" }).format(new Date(view.year, view.month, 1));
  const firstDay = (new Date(view.year, view.month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const pickDay = (day: number) => {
    onChange(`${view.year}-${String(view.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
    setOpen(false);
    setStep("year");
  };

  const title = step === "year"
    ? `${yearStart} - ${yearStart + 11}`
    : step === "month"
      ? String(view.year)
      : `${monthLabel} ${view.year}`;

  return (
    <div className="tp-pc-select-wrap tp-pc-date-wrap" ref={ref}>
      <div className="tp-pc-input-wrap">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          dir="ltr"
          value={value}
          placeholder="YYYY-MM-DD"
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/gu, "").slice(0, 8);
            const formatted = digits.length > 6
              ? `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`
              : digits.length > 4
                ? `${digits.slice(0, 4)}-${digits.slice(4)}`
                : digits;
            onChange(formatted);
            const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(formatted);
            if (match) {
              setView({ year: Number(match[1]), month: Number(match[2]) - 1 });
            }
          }}
          autoComplete="off"
        />
        <button
          type="button"
          className="tp-pc-cal-btn"
          aria-label="Open calendar"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <CalendarDays aria-hidden="true" />
        </button>
      </div>
      {open ? (
        <div className="tp-pc-menu tp-pc-cal" role="dialog" aria-label={title}>
          <div className="tp-pc-cal-head">
            <button
              type="button"
              aria-label="Back"
              onClick={() => {
                if (step === "day") setStep("month");
                else if (step === "month") setStep("year");
                else setYearStart(yearStart - 12);
              }}
            >
              <ChevronLeft />
            </button>
            <b>{title}</b>
            {step === "year" ? (
              <button type="button" aria-label="Next years" onClick={() => setYearStart(yearStart + 12)}>
                <ChevronRight />
              </button>
            ) : <span className="tp-pc-cal-spacer" />}
          </div>
          {step === "year" ? (
            <div className="tp-pc-cal-years">
              {years.map((year) => (
                <button
                  key={year}
                  type="button"
                  className={year === view.year ? "is-selected" : ""}
                  onClick={() => {
                    setView((previous) => ({ ...previous, year }));
                    setStep("month");
                  }}
                >
                  {year}
                </button>
              ))}
            </div>
          ) : step === "month" ? (
            <div className="tp-pc-cal-months">
              {monthNames.map((name, index) => (
                <button
                  key={name}
                  type="button"
                  className={index === view.month ? "is-selected" : ""}
                  onClick={() => {
                    setView((previous) => ({ ...previous, month: index }));
                    setStep("day");
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="tp-pc-cal-grid tp-pc-cal-week">
                {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((day) => <span key={day}>{day}</span>)}
              </div>
              <div className="tp-pc-cal-grid">
                {cells.map((day, index) => (
                  day === null ? <span key={`empty-${index}`} /> : (
                    <button
                      key={day}
                      type="button"
                      className={value === `${view.year}-${String(view.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` ? "is-selected" : ""}
                      onClick={() => pickDay(day)}
                    >
                      {day}
                    </button>
                  )
                ))}
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** Exact anatomy from comparison/calculators-comparison.html, shared by all calculators. */
export function ProtoCalculatorCard({
  slug,
  title,
  icon,
  sampleLabel,
  resetLabel,
  onSample,
  onReset,
  eyebrow = "Inputs",
  tabs,
  tabValue,
  onTabChange,
  unitSwitch,
  roundPill,
  cityAdd,
  extraInputs,
  fields,
  resultEyebrow,
  resultPill,
  hero,
  heroUnit,
  stats,
  formula,
  note,
  timer,
  drawer,
  error,
}: ProtoCardProps) {
  const chrome = useToolChrome();
  const tUi = useTranslations("toolUi");
  void resetLabel;
  const [copied, setCopied] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const copyHero = () => {
    const text = `${hero}${heroUnit ? ` ${heroUnit}` : ""}`.trim();
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(text);
    } catch {
      // Clipboard may be blocked. The badge still confirms the interaction.
    }
    setCopied(true);
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 1200);
  };

  const onHeroKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      copyHero();
    }
  };

  const downloadCsv = () => {
    if (!drawer) return;
    const lines = drawer.rows.map((row) =>
      row.map((cell) => `"${cell.replace(/"/gu, '""')}"`).join(","),
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}-breakdown.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="tp-pc">
      <div className="tp-pc-bar">
        <span className="tp-pc-mark" aria-hidden="true"><ToolIcon name={icon} /></span>
        <div className="tp-pc-actions">
          <WishlistButton slug={slug} title={title} />
          <ShareLinkButton />
          <button type="button" className="tp-pc-sample" onClick={onSample}>{sampleLabel}</button>
          <button type="button" className="tp-pc-reset" onClick={onReset}>{tUi("clear")}</button>
        </div>
      </div>

      <div className="tp-pc-body">
        <div className="tp-pc-input">
          <p className="tp-pc-eyebrow">{eyebrow}</p>

          {unitSwitch ? (
            <div className="tp-pc-unit" role="group" aria-label={unitSwitch.metricLabel}>
              <button
                type="button"
                className={unitSwitch.value === "metric" || unitSwitch.value === "kg" ? "is-on" : ""}
                aria-pressed={unitSwitch.value === "metric" || unitSwitch.value === "kg"}
                onClick={() => unitSwitch.onChange("metric")}
              >
                {unitSwitch.metricLabel}
              </button>
              <button
                type="button"
                className={unitSwitch.value === "imperial" || unitSwitch.value === "lb" ? "is-on" : ""}
                aria-pressed={unitSwitch.value === "imperial" || unitSwitch.value === "lb"}
                onClick={() => unitSwitch.onChange("imperial")}
              >
                {unitSwitch.imperialLabel}
              </button>
            </div>
          ) : null}

          {tabs && tabs.length ? (
            <div className="tp-pc-tabs" role="tablist" aria-label={eyebrow}>
              {tabs.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={tabValue === tab.value}
                  className={tabValue === tab.value ? "is-on" : ""}
                  onClick={() => onTabChange?.(tab.value)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}

          {roundPill ? (
            <button
              type="button"
              className="tp-pc-round"
              aria-pressed={roundPill.pressed}
              onClick={roundPill.onChange}
            >
              <span className="tp-pc-dot" aria-hidden="true" />
              {roundPill.label}
            </button>
          ) : null}

          {cityAdd ? (
            <>
              <button type="button" className="tp-pc-city-add" onClick={() => setCityOpen(!cityOpen)}>
                {cityAdd.label}
              </button>
              {cityOpen ? (
                <div className="tp-pc-city-menu">
                  {cityAdd.cities.map((city) => (
                    <button key={city} type="button" onClick={() => cityAdd.onCity?.(city)}>{city}</button>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}

          {extraInputs}

          {fields.length ? (
            <div className="tp-pc-row">
              {fields.map((field) => (
                <div className={`tp-pc-field${field.suffix ? " has-suffix" : ""}`} key={field.id}>
                  <label htmlFor={field.id}>{field.label}</label>
                  {field.type === "date" ? (
                    <ProtoDateInput id={field.id} value={field.value} onChange={field.onChange} />
                  ) : field.options ? (
                    <ProtoSelect
                      id={field.id}
                      value={field.value}
                      options={field.options}
                      onChange={field.onChange}
                    />
                  ) : (
                    <div className="tp-pc-input-wrap">
                      <input
                        id={field.id}
                        value={field.value}
                        onChange={(event) => field.onChange(event.target.value)}
                        inputMode={field.inputMode ?? "decimal"}
                        type={field.type ?? "text"}
                        dir="ltr"
                        placeholder={field.placeholder}
                        readOnly={field.readOnly}
                        autoComplete="off"
                        aria-invalid={Boolean(error)}
                      />
                      {field.suffix ? (
                        <span className="tp-pc-suffix" aria-hidden="true">{field.suffix}</span>
                      ) : null}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : null}

          {error ? <p className="tp-pc-error" role="alert">{error}</p> : null}
        </div>

        <div className="tp-pc-out">
          <div className="tp-pc-out-head">
            <p className="tp-pc-eyebrow">{resultEyebrow}</p>
            {resultPill ? <span className="tp-pc-pill">{resultPill}</span> : null}
          </div>

          <div
            className={`tp-pc-hero${copied ? " is-copied" : ""}`}
            role="button"
            tabIndex={0}
            aria-label={`${chrome.copiedLabel}: ${hero}`}
            onClick={copyHero}
            onKeyDown={onHeroKeyDown}
          >
            <span dir="ltr">{hero}</span>
            {heroUnit ? <small>{heroUnit}</small> : null}
            <Copy className="tp-pc-copy-icon" aria-hidden="true" />
            <span className="tp-pc-copied-badge" role="status">{chrome.copiedLabel}</span>
          </div>

          {timer ? (
            <div className="tp-pc-timer">
              <button
                type="button"
                className={`tp-pc-timer-main${timer.running ? " is-running" : ""}`}
                onClick={timer.onPrimary}
              >
                {timer.primary}
              </button>
              <button type="button" className="tp-pc-timer-soft" onClick={timer.onSoft}>{timer.soft}</button>
              {timer.ghost ? (
                <button type="button" className="tp-pc-timer-ghost" onClick={timer.onGhost}>{timer.ghost}</button>
              ) : null}
            </div>
          ) : null}

          <div className="tp-pc-stats">
            {stats.map((stat) => (
              <div className="tp-pc-stat" key={stat.label}>
                <div className="tp-pc-stat-k">{stat.label}</div>
                <div className="tp-pc-stat-v" dir="ltr">{stat.value}</div>
              </div>
            ))}
          </div>

          <div className="tp-pc-formula" dir="ltr">{formula}</div>
          {note ? <p className="tp-pc-note">{note}</p> : null}

          {drawer ? (
            <>
              <button
                type="button"
                className="tp-pc-detail"
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen(!drawerOpen)}
              >
                {drawer.buttonLabel} {drawerOpen ? "↑" : "↓"}
              </button>
              {drawerOpen ? (
                <div className="tp-pc-drawer">
                  <div className="tp-pc-drawer-head">
                    <b>{drawer.title}</b>
                    <button type="button" className="tp-pc-csv" onClick={downloadCsv}>Download CSV</button>
                  </div>
                  <div className="tp-pc-ratio" aria-hidden="true">
                    {drawer.ratios.map((ratio, index) => (
                      <span
                        key={ratio.label}
                        className={`tp-pc-seg ${SEG_COLORS[index % SEG_COLORS.length]}`}
                        style={{ width: `${ratio.percent}%` }}
                      />
                    ))}
                  </div>
                  <div className="tp-pc-legend">
                    {drawer.ratios.map((ratio, index) => (
                      <span key={ratio.label}>
                        <i className={SEG_COLORS[index % SEG_COLORS.length]} />
                        {ratio.label} <b>{ratio.percent}%</b>
                      </span>
                    ))}
                  </div>
                  <div className="tp-pc-drawer-scroll">
                    <table>
                      <thead>
                        <tr>{drawer.rows[0]?.map((cell) => <th key={cell}>{cell}</th>)}</tr>
                      </thead>
                      <tbody>
                        {drawer.rows.slice(1).map((row, index) => (
                          <tr key={index}>
                            {row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      <div className="tp-pc-ribbon">
        <span className="tp-pc-tagline">{CALCULATOR_RIBBON_LINES[slug] ?? chrome.ribbonText}</span>
        <ShieldCheck className="tp-pc-shield" aria-hidden="true" />
        <span className="tp-pc-check" aria-hidden="true"><Check /></span>
      </div>
    </div>
  );
}
