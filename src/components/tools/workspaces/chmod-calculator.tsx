"use client";

import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CopyButton,
  DownloadButton,
  ToolBadge,
  ToolPane,
  ToolShell,
  selectClassName,
} from "@/components/tools/workspace-ui";
import {
  chmodCommand,
  DEFAULT_CHMOD_STATE,
  numericMode,
  parseOctalMode,
  PERMISSION_CLASSES,
  PERMISSION_KINDS,
  permissionDigit,
  SAMPLE_CHMOD_STATE,
  symbolicMode,
  type ChmodState,
  type PermissionClass,
  type PermissionKind,
} from "./chmod-calculator.logic";

const ERROR_ID = "tp-chmod-octal-error";
const PRESETS = ["644", "755", "777", "600"] as const;

function cloneState(source: ChmodState): ChmodState {
  return {
    owner: { ...source.owner },
    group: { ...source.group },
    public: { ...source.public },
  };
}

export default function ChmodCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");

  const [state, setState] = useState<ChmodState>(() => cloneState(DEFAULT_CHMOD_STATE));
  const [octal, setOctal] = useState(() => numericMode(DEFAULT_CHMOD_STATE));

  const parsedOctal = useMemo(() => parseOctalMode(octal), [octal]);
  const numeric = useMemo(() => numericMode(state), [state]);
  const symbolic = useMemo(() => symbolicMode(state), [state]);
  const command = useMemo(() => chmodCommand(state), [state]);
  const errorText = parsedOctal
    ? ""
    : `${tw("chmod-calculator.errorOctal")} ${tw("chmod-calculator.fixOctal")}`;

  const applyState = useCallback((next: ChmodState) => {
    setState(next);
    setOctal(numericMode(next));
  }, []);

  const setPermission = useCallback(
    (permissionClass: PermissionClass, kind: PermissionKind, value: boolean) => {
      applyState({
        ...state,
        [permissionClass]: { ...state[permissionClass], [kind]: value },
      });
    },
    [applyState, state],
  );

  const handleOctalChange = (value: string) => {
    setOctal(value);
    const parsed = parseOctalMode(value);
    if (parsed) setState(parsed);
  };

  const handleSample = useCallback(() => applyState(cloneState(SAMPLE_CHMOD_STATE)), [applyState]);
  const handleClear = useCallback(() => applyState(cloneState(DEFAULT_CHMOD_STATE)), [applyState]);

  return (
    <ToolShell
      slug="chmod-calculator"
      title={tw("chmod-calculator.title")}
      icon="KeyRound"
      sampleLabel={tw("chmod-calculator.trySample")}
      resetLabel={tw("chmod-calculator.reset")}
      onSample={handleSample}
      onReset={handleClear}
      ribbonNote={tw("chmod-calculator.ribbonNote")}
      notice={errorText || undefined}
      noticeTone="warning"
      input={
        <ToolPane
          id="tp-chmod-input-title"
          title={tw("chmod-calculator.inputTitle")}
          footer={
            <div className="flex flex-wrap gap-1">
              {PRESETS.map((preset) => {
                const parsed = parseOctalMode(preset);
                return (
                  <Button
                    key={preset}
                    type="button"
                    variant={parsed && numericMode(parsed) === numeric ? "default" : "secondary"}
                    size="sm"
                    aria-pressed={parsed ? numericMode(parsed) === numeric : false}
                    onClick={() => {
                      if (parsed) applyState(parsed);
                    }}
                  >
                    {preset}
                  </Button>
                );
              })}
            </div>
          }
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <div className="grid grid-cols-[minmax(0,1fr)_repeat(3,minmax(0,1fr))] gap-2">
              <span />
              {PERMISSION_KINDS.map((kind) => (
                <span key={kind} className="text-center text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  {tw(`chmod-calculator.kind${kind.charAt(0).toUpperCase()}${kind.slice(1)}`)} {kind === "read" ? 4 : kind === "write" ? 2 : 1}
                </span>
              ))}
              {PERMISSION_CLASSES.map((permissionClass) => (
                <div className="contents" key={permissionClass}>
                  <span className="self-center text-xs font-medium text-[var(--text)]">
                    {tw(`chmod-calculator.class${permissionClass.charAt(0).toUpperCase()}${permissionClass.slice(1)}`)}
                  </span>
                  {PERMISSION_KINDS.map((kind) => (
                    <label key={kind} className="flex items-center justify-center">
                      <input
                        type="checkbox"
                        className="tp-checkbox"
                        checked={state[permissionClass][kind]}
                        aria-label={`${permissionClass} ${kind}`}
                        onChange={(event) => setPermission(permissionClass, kind, event.target.checked)}
                      />
                    </label>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <label htmlFor="tp-chmod-octal" className="text-sm font-medium text-[var(--text)]">
              {tw("chmod-calculator.octalLabel")}
            </label>
            <div className="relative">
              <input
                id="tp-chmod-octal"
                className={selectClassName}
                inputMode="numeric"
                autoComplete="off"
                value={octal}
                onChange={(event) => handleOctalChange(event.target.value)}
                aria-invalid={Boolean(errorText)}
                aria-describedby={errorText ? ERROR_ID : undefined}
                dir="ltr"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">
                octal
              </span>
            </div>
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="tp-chmod-result-title"
          title={tw("chmod-calculator.resultTitle")}
          result
          actions={
            <CopyButton text={command} label={t("copy")} copiedLabel={t("copied")} />
          }
          footer={
            <DownloadButton content={command} fileName="chmod-command.txt" label={t("download")} />
          }
        >
          <div className="tp-tool-group tp-tool-group--flush">
            <div className="tp-industrial-bar">
              <ToolBadge tone="accent">{symbolic}</ToolBadge>
              <ToolBadge tone="neutral">{numeric}</ToolBadge>
            </div>

            <div className="flex flex-col gap-2">
              <span className="tp-tool-label">{tw("chmod-calculator.commandLabel")}</span>
              <div className="tp-output-viewer" role="region" aria-label={tw("chmod-calculator.commandLabel")}>
                <code dir="ltr">{command}</code>
              </div>
              <CopyButton text={command} label={t("copy")} copiedLabel={t("copied")} />
            </div>
          </div>

          <div className="tp-tool-group tp-tool-group--flush">
            <span className="tp-tool-label">ls -l</span>
            <div className="tp-terminal-preview" dir="ltr">
              <Terminal className="mb-2 h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              <p>
                <span className="text-[var(--success)]">user@toolpika</span>:<span className="text-[var(--accent)]">~/project</span>$ ls -l
              </p>
              <p>
                -{symbolic.slice(1)}  1 user staff  4.0K <span className="text-[var(--warning)]">script.sh</span>
              </p>
              <p className="text-[var(--muted)]">
                Owner {permissionDigit(state.owner)} · Group {permissionDigit(state.group)} · Public {permissionDigit(state.public)}
              </p>
            </div>
          </div>

          {errorText ? (
            <p className="tp-tool-error" id={ERROR_ID} role="alert">
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {errorText}
            </p>
          ) : null}
        </ToolPane>
      }
    />
  );
}
