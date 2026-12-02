"use client";

import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  ToggleSwitch,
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

const PRESETS = ["644", "755", "600", "777"] as const;

function cloneState(source: ChmodState): ChmodState {
  return {
    owner: { ...source.owner },
    group: { ...source.group },
    public: { ...source.public },
  };
}

export default function ChmodCalculator() {
  const tw = useTranslations("tools");
  const [state, setState] = useState<ChmodState>(() => cloneState(DEFAULT_CHMOD_STATE));
  const [octal, setOctal] = useState(() => numericMode(DEFAULT_CHMOD_STATE));

  const symbolic = useMemo(() => symbolicMode(state), [state]);
  const numeric = useMemo(() => numericMode(state), [state]);
  const command = useMemo(() => chmodCommand(state), [state]);
  const valid = parseOctalMode(octal) !== null;

  const applyState = useCallback((next: ChmodState) => {
    setState(next);
    setOctal(numericMode(next));
  }, []);

  const setPermission = (group: PermissionClass, kind: PermissionKind, checked: boolean) => {
    applyState({ ...state, [group]: { ...state[group], [kind]: checked } });
  };

  const handleOctal = (value: string) => {
    setOctal(value);
    const parsed = parseOctalMode(value);
    if (parsed) setState(parsed);
  };

  const handleSample = () => applyState(cloneState(SAMPLE_CHMOD_STATE));
  const handleReset = () => applyState(cloneState(DEFAULT_CHMOD_STATE));

  return (
    <ToolShell
      slug="chmod-calculator"
      title={tw("chmod-calculator.title")}
      icon="KeyRound"
      sampleLabel={tw("chmod-calculator.trySample")}
      resetLabel={tw("chmod-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      ribbonNote={tw("chmod-calculator.ribbonNote")}
      bodyClassName="tp-image-body--6-6"
      input={
        <ToolPane id="chmod-input-title" title={tw("chmod-calculator.permissionMatrix")}>
          <div className="tp-chmod-matrix">
            <span />
            {PERMISSION_CLASSES.map((group) => (
              <span className="tp-tool-label text-center" key={group}>
                {tw(`chmod-calculator.class${group.charAt(0).toUpperCase()}${group.slice(1)}`)}
              </span>
            ))}
            {PERMISSION_KINDS.map((kind) => (
              <div className="contents" key={kind}>
                <span className="tp-tool-label">
                  {tw(`chmod-calculator.kind${kind.charAt(0).toUpperCase()}${kind.slice(1)}`)} {kind === "read" ? 4 : kind === "write" ? 2 : 1}
                </span>
                {PERMISSION_CLASSES.map((group) => (
                  <span className="flex justify-center" key={group}>
                    <ToggleSwitch
                      id={`chmod-${kind}-${group}`}
                      label={`${group} ${kind}`}
                      checked={state[group][kind]}
                      onChange={() => setPermission(group, kind, !state[group][kind])}
                    />
                  </span>
                ))}
              </div>
            ))}
          </div>

          <p className="tp-tool-label" style={{ marginTop: 16 }}>{tw("chmod-calculator.quickPresets")}</p>
          <div className="tp-image-pills">
            {PRESETS.map((preset) => (
              <button key={preset} type="button" className="tp-image-pill" aria-pressed={numeric === preset} onClick={() => {
                const parsed = parseOctalMode(preset);
                if (parsed) applyState(parsed);
              }}>
                {preset}
              </button>
            ))}
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="chmod-result-title"
          title={tw("chmod-calculator.resultTitle")}
          actions={<ToolBadge tone="neutral">{symbolic}</ToolBadge>}
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1" htmlFor="chmod-oct">
              <span className="tp-tool-label">{tw("chmod-calculator.octalLabel")}</span>
              <div className="relative">
                <input id="chmod-oct" className={`${selectClassName} pr-12`} value={octal} maxLength={3} inputMode="numeric" spellCheck={false} onChange={(event) => handleOctal(event.target.value)} aria-invalid={!valid} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">oct</span>
              </div>
            </label>
            <label className="flex flex-col gap-1" htmlFor="chmod-sym">
              <span className="tp-tool-label">{tw("chmod-calculator.symbolic")}</span>
              <input id="chmod-sym" className={selectClassName} value={symbolic} readOnly spellCheck={false} />
            </label>
          </div>

          <p className="tp-tool-label" style={{ marginTop: 16 }}>{tw("chmod-calculator.liveTerminal")}</p>
          <div className="tp-terminal-preview" dir="ltr" aria-live="polite">
            <p><span className="tp-terminal-user">user@toolpika</span>:<span className="tp-terminal-path">~/project</span>$ ls -l</p>
            <p>-{symbolic.slice(1)} 1 user staff 4.0K <span className="tp-terminal-file">script.sh</span></p>
            <p className="tp-terminal-muted">Owner {permissionDigit(state.owner)} · Group {permissionDigit(state.group)} · Public {permissionDigit(state.public)}</p>
          </div>

          <p className="tp-tool-label" style={{ marginTop: 16 }}>{tw("chmod-calculator.cliCommand")}</p>
          <div className="tp-output-viewer tp-output-viewer--compact" role="region" aria-label={tw("chmod-calculator.cliCommand")}>
            <code dir="ltr">{command}</code>
          </div>
          <Button type="button" onClick={() => void navigator.clipboard?.writeText(command)}>
            {tw("chmod-calculator.copyCommand")}
          </Button>
        </ToolPane>
      }
    />
  );
}
