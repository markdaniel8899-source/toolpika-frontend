"use client";

import type { ReactNode } from "react";
import { downloadText } from "./code-utils";

export type Ctx = {
  v: Record<string, string>;
  opts: Record<string, string>;
  checks: Record<string, boolean>;
  locale: string;
  get: (k: string) => string;
  set: (k: string, val: string) => void;
  opt: (k: string, fallback?: string) => string;
  setOpt: (k: string, val: string) => void;
  chk: (k: string) => boolean;
  setChk: (k: string, val: boolean) => void;
  copy: (t: string) => void;
  action?: (a: string, value?: string) => void;
};

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="tp-code-toolbar">{children}</div>;
}
export function Group({ label, children }: { label: string; children: ReactNode }) {
  return <div className="tp-code-group"><span className="tp-code-glabel">{label}</span>{children}</div>;
}
export function Divider() {
  return <span className="tp-code-divider" aria-hidden="true" />;
}
export function Seg({ group, items, ctx, onChange }: {
  group: string; items: Array<[string, string]>; ctx: Ctx; onChange?: (v: string) => void;
}) {
  const active = ctx.opt(group, items[0][0]);
  return (
    <div className="tp-code-seg" role="group" aria-label={group}>
      {items.map(([value, label]) => (
        <button key={value} type="button" aria-pressed={active === value}
          onClick={() => { ctx.setOpt(group, value); onChange?.(value); }}>{label}</button>
      ))}
    </div>
  );
}
export function Check({ name, label, ctx }: { name: string; label: string; ctx: Ctx }) {
  return (
    <label className="tp-code-check">
      <input type="checkbox" checked={ctx.chk(name)} onChange={(e) => ctx.setChk(name, e.target.checked)} />
      {label}
    </label>
  );
}
export function Field({ label, name, ctx, type = "text", placeholder, className }: {
  label: string; name: string; ctx: Ctx; type?: string; placeholder?: string; className?: string;
}) {
  return (
    <div className={`tp-code-field ${className || ""}`}>
      {label ? <label className="tp-code-label">{label}</label> : null}
      <input className="tp-code-input" type={type} value={ctx.get(name)} placeholder={placeholder}
        onChange={(e) => ctx.set(name, e.target.value)} />
    </div>
  );
}
export function MiniBtn({ children, onClick, primary, copied }: {
  children: ReactNode; onClick: () => void; primary?: boolean; copied?: boolean;
}) {
  return <button type="button" className={`tp-code-mini${primary ? " primary" : ""}${copied ? " copied" : ""}`} onClick={onClick}>{children}</button>;
}
export function Badge({ text, tone }: { text: string; tone?: "ok" | "bad" }) {
  return <span className={`tp-code-badge${tone ? ` ${tone}` : ""}`}>{text}</span>;
}
export function SectionHead({ title, right }: { title: string; right?: ReactNode }) {
  return <div className="tp-code-section-head"><h4>{title}</h4>{right}</div>;
}
export function Stat({ k, v }: { k: string; v: string }) {
  return <div className="tp-code-stat"><div className="k">{k}</div><div className="v">{v}</div></div>;
}

const lines = (text: string) => {
  const n = Math.max(1, String(text || "").split("\n").length);
  return Array.from({ length: n }, (_, i) => <b key={i}>{i + 1}</b>);
};

export function Dual({ ctx, toolbar, src, placeholder, output, outText = "", tabGroup, tabs, extraPanels,
  copyLabel = "Copy", copyKey = "out", copyText, downloadExt, inMeta, outMeta, below }: {
  ctx: Ctx; toolbar?: ReactNode; src: string; placeholder?: string; output: ReactNode; outText?: string;
  tabGroup?: string; tabs?: Array<[string, string]>; extraPanels?: Record<string, ReactNode>;
  copyLabel?: string; copyKey?: string; copyText?: string; downloadExt?: string; inMeta?: string; outMeta?: string; below?: ReactNode;
}) {
  const active = tabGroup ? ctx.opt(tabGroup, tabs?.[0][0] || "") : "";
  const source = ctx.get(src);
  const resultText = copyText ?? ctx.get(copyKey);
  const paste = () => {
    if (navigator.clipboard?.readText) navigator.clipboard.readText().then((t) => ctx.set(src, t)).catch(() => undefined);
  };
  return (
    <>
      <Toolbar>{toolbar}</Toolbar>
      <div className="tp-code-body eq">
        <div className="tp-code-pane">
          <div className="tp-code-pane-head"><span>Input</span><MiniBtn onClick={paste}>Paste</MiniBtn></div>
          <div className="tp-code-editwrap">
            <div className="tp-code-gutter">{lines(source)}</div>
            <textarea className="tp-code-area" value={source} spellCheck={false} placeholder={placeholder}
              onChange={(e) => ctx.set(src, e.target.value)} />
          </div>
          <div className="tp-code-foot">{inMeta}</div>
        </div>
        <div className="tp-code-pane out">
          <div className="tp-code-pane-head">
            <span>Output</span>
            <div className="tp-code-actions">
              {tabs && tabGroup ? (
                <div className="tp-code-seg">
                  {tabs.map(([v, l]) => <button key={v} type="button" aria-pressed={active === v} onClick={() => ctx.setOpt(tabGroup, v)}>{l}</button>)}
                </div>
              ) : null}
              <MiniBtn onClick={() => ctx.copy(resultText)}>{copyLabel}</MiniBtn>
              {downloadExt ? <MiniBtn primary onClick={() => downloadText(resultText, `converter.${downloadExt}`)}>Download</MiniBtn> : null}
            </div>
          </div>
          <div className="tp-code-editwrap">
            <div className="tp-code-gutter" hidden={Boolean(extraPanels && active === "tree")}>{lines(outText)}</div>
            <div className="tp-code-view" data-f={copyKey} aria-live="polite">{output}</div>
          </div>
          {extraPanels && active === "tree" ? extraPanels.tree : null}
          <div className="tp-code-foot">{outMeta}</div>
        </div>
      </div>
      {below}
    </>
  );
}
