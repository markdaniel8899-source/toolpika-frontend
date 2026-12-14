"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Maximize2 } from "lucide-react";
import {
  CopyButton,
  DownloadButton,
  HeroValue,
  Stat,
  ToolBadge,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  numericInput,
  selectClassName,
} from "@/components/tools/workspace-ui";
import {
  CSS_UNITS,
  DEFAULT_CONTEXT,
  convert,
  conversionReport,
  describeUnit,
  fluidClamp,
  format,
  toPx,
  type CssUnit,
  type UnitContext,
} from "./css-unit-converter.logic";

const SLUG = "css-unit-converter";

export default function CssUnitConverter() {
  const tw = useTranslations("tools");
  const [value, setValue] = useState("16");
  const [from, setFrom] = useState<CssUnit>("px");
  const [to, setTo] = useState<CssUnit>("rem");
  const [rootPx, setRootPx] = useState("16");
  const [viewportWidthPx, setViewportWidthPx] = useState("1440");
  const [viewportHeightPx, setViewportHeightPx] = useState("900");
  const [minPx, setMinPx] = useState("16");
  const [maxPx, setMaxPx] = useState("32");
  const [minViewportPx, setMinViewportPx] = useState("360");
  const [maxViewportPx, setMaxViewportPx] = useState("1200");

  const context = useMemo<UnitContext>(
    () => ({
      rootPx: Number(rootPx) || DEFAULT_CONTEXT.rootPx,
      viewportWidthPx: Number(viewportWidthPx) || DEFAULT_CONTEXT.viewportWidthPx,
      viewportHeightPx: Number(viewportHeightPx) || DEFAULT_CONTEXT.viewportHeightPx,
    }),
    [rootPx, viewportWidthPx, viewportHeightPx],
  );

  const numeric = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(numeric);
  const result = useMemo(
    () => (valid ? convert(numeric, from, to, context) : 0),
    [valid, numeric, from, to, context],
  );
  const rows = useMemo(
    () => (valid ? CSS_UNITS.map((unit) => ({ unit, value: convert(numeric, from, unit, context) })) : []),
    [valid, numeric, from, context],
  );
  const fluid = useMemo(
    () =>
      fluidClamp({
        minPx: Number(minPx),
        maxPx: Number(maxPx),
        minViewportPx: Number(minViewportPx),
        maxViewportPx: Number(maxViewportPx),
      }),
    [minPx, maxPx, minViewportPx, maxViewportPx],
  );

  const report = useMemo(
    () => (valid ? conversionReport(numeric, from, to, context) : ""),
    [valid, numeric, from, to, context],
  );

  return (
    <ToolShell
      slug={SLUG}
      title={tw(`${SLUG}.title`)}
      icon="Maximize2"
      sampleLabel={tw(`${SLUG}.trySample`)}
      resetLabel={tw(`${SLUG}.clear`)}
      onSample={() => {
        setValue("24");
        setFrom("px");
        setTo("rem");
        setRootPx("16");
        setViewportWidthPx("1440");
        setViewportHeightPx("900");
        setMinPx("16");
        setMaxPx("32");
        setMinViewportPx("360");
        setMaxViewportPx("1200");
      }}
      onReset={() => {
        setValue("");
        setRootPx("16");
        setViewportWidthPx("1440");
        setViewportHeightPx("900");
        setMinPx("");
        setMaxPx("");
        setMinViewportPx("");
        setMaxViewportPx("");
      }}
      ribbonNote={tw(`${SLUG}.privacyRibbon`)}
      input={
        <ToolPane
          id="css-unit-converter-input-title"
          title={tw(`${SLUG}.inputLabel`)}
          hint={tw(`${SLUG}.inputHint`)}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <ToolField label={tw(`${SLUG}.valueLabel`)} htmlFor="css-unit-value">
              <input
                id="css-unit-value"
                className={selectClassName}
                value={value}
                onChange={(event) => setValue(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.valuePlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.fromLabel`)} htmlFor="css-unit-from">
              <select
                id="css-unit-from"
                className={selectClassName}
                value={from}
                onChange={(event) => setFrom(event.target.value as CssUnit)}
              >
                {CSS_UNITS.map((unit) => (
                  <option key={unit} value={unit}>{unit}</option>
                ))}
              </select>
            </ToolField>
            <ToolField label={tw(`${SLUG}.toLabel`)} htmlFor="css-unit-to">
              <select
                id="css-unit-to"
                className={selectClassName}
                value={to}
                onChange={(event) => setTo(event.target.value as CssUnit)}
              >
                {CSS_UNITS.map((unit) => (
                  <option key={unit} value={unit}>{unit}</option>
                ))}
              </select>
            </ToolField>
          </div>

          <div className="mt-4">
            <span className="tp-tool-group-title">{tw(`${SLUG}.contextTitle`)}</span>
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ToolField label={tw(`${SLUG}.rootLabel`)} htmlFor="css-unit-root">
                <input
                  id="css-unit-root"
                  className={selectClassName}
                  value={rootPx}
                  onChange={(event) => setRootPx(numericInput(event.target.value))}
                  inputMode="decimal"
                  dir="ltr"
                />
              </ToolField>
              <ToolField label={tw(`${SLUG}.viewportWidthLabel`)} htmlFor="css-unit-vw">
                <input
                  id="css-unit-vw"
                  className={selectClassName}
                  value={viewportWidthPx}
                  onChange={(event) => setViewportWidthPx(numericInput(event.target.value))}
                  inputMode="decimal"
                  dir="ltr"
                />
              </ToolField>
              <ToolField label={tw(`${SLUG}.viewportHeightLabel`)} htmlFor="css-unit-vh">
                <input
                  id="css-unit-vh"
                  className={selectClassName}
                  value={viewportHeightPx}
                  onChange={(event) => setViewportHeightPx(numericInput(event.target.value))}
                  inputMode="decimal"
                  dir="ltr"
                />
              </ToolField>
            </div>
            <p className="tp-tool-hint !mt-2">{describeUnit(from, context)}</p>
            <p className="tp-tool-hint !mt-1">{describeUnit(to, context)}</p>
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="css-unit-converter-result-title"
          title={tw(`${SLUG}.outputLabel`)}
          result
          actions={
            <>
              <CopyButton
                text={report}
                label={tw(`${SLUG}.copyLabel`)}
                copiedLabel={tw(`${SLUG}.copiedLabel`)}
              />
              <DownloadButton
                content={report || null}
                fileName="css-unit-conversion.txt"
                label={tw(`${SLUG}.downloadLabel`)}
                variant="primary"
              />
            </>
          }
        >
          {!valid ? (
            <ToolEmpty
              icon={<Maximize2 className="h-5 w-5" aria-hidden="true" />}
              title={tw(`${SLUG}.emptyTitle`)}
              hint={tw(`${SLUG}.emptyHint`)}
            />
          ) : (
            <div className="tp-tool-result !gap-3">
              <HeroValue
                label={`${numeric} ${from} ${tw(`${SLUG}.equalsLabel`)} ${to}`}
                value={format(result, to)}
                note={`${toPx(numeric, from, context).toFixed(2)} px`}
              />
              <dl className="tp-tool-stats !mb-0">
                <Stat label={tw(`${SLUG}.pixelsLabel`)} value={toPx(numeric, from, context).toFixed(2)} />
                <Stat label={tw(`${SLUG}.rootLabel`)} value={context.rootPx} />
                <Stat label={tw(`${SLUG}.viewportWidthLabel`)} value={context.viewportWidthPx} />
              </dl>
              <div className="flex flex-col gap-1.5">
                {rows.map((row) => (
                  <div key={row.unit} className="tp-tool-row">
                    <span>{row.unit}</span>
                    <span>{format(row.value, row.unit)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ToolPane>
      }
      options={
        <div className="tp-tool-options-grid tp-tool-options-grid--two">
          <div className="tp-tool-group">
            <span className="tp-tool-group-title">{tw(`${SLUG}.fluidTitle`)}</span>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <ToolField label={tw(`${SLUG}.minSizeLabel`)} htmlFor="css-unit-min">
                <input
                  id="css-unit-min"
                  className={selectClassName}
                  value={minPx}
                  onChange={(event) => setMinPx(numericInput(event.target.value))}
                  inputMode="decimal"
                  dir="ltr"
                />
              </ToolField>
              <ToolField label={tw(`${SLUG}.maxSizeLabel`)} htmlFor="css-unit-max">
                <input
                  id="css-unit-max"
                  className={selectClassName}
                  value={maxPx}
                  onChange={(event) => setMaxPx(numericInput(event.target.value))}
                  inputMode="decimal"
                  dir="ltr"
                />
              </ToolField>
              <ToolField label={tw(`${SLUG}.minViewportLabel`)} htmlFor="css-unit-min-vp">
                <input
                  id="css-unit-min-vp"
                  className={selectClassName}
                  value={minViewportPx}
                  onChange={(event) => setMinViewportPx(numericInput(event.target.value))}
                  inputMode="decimal"
                  dir="ltr"
                />
              </ToolField>
              <ToolField label={tw(`${SLUG}.maxViewportLabel`)} htmlFor="css-unit-max-vp">
                <input
                  id="css-unit-max-vp"
                  className={selectClassName}
                  value={maxViewportPx}
                  onChange={(event) => setMaxViewportPx(numericInput(event.target.value))}
                  inputMode="decimal"
                  dir="ltr"
                />
              </ToolField>
            </div>
          </div>
          <div className="tp-tool-group tp-tool-group--flush">
            <span className="tp-tool-group-title">{tw(`${SLUG}.clampLabel`)}</span>
            {fluid.css ? (
              <>
                <div className="tp-tool-highlight" dir="ltr" style={{ overflowWrap: "anywhere" }}>
                  {fluid.css}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <ToolBadge tone="neutral">
                    {tw(`${SLUG}.slopeLabel`)}: {fluid.slope.toFixed(4)}
                  </ToolBadge>
                  <ToolBadge tone="neutral">
                    {tw(`${SLUG}.interceptLabel`)}: {fluid.intercept.toFixed(2)}
                  </ToolBadge>
                </div>
              </>
            ) : (
              <p className="tp-tool-hint">{fluid.error || tw(`${SLUG}.clampHint`)}</p>
            )}
          </div>
        </div>
      }
    />
  );
}
