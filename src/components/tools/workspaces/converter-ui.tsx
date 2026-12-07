"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export type Ctx = {
  v: Record<string, string>;
  opts: Record<string, string>;
  checks: Record<string, boolean>;
  side: "a" | "b";
  locale: string;
  get: (k: string) => string;
  set: (k: string, val: string) => void;
  opt: (k: string, fallback?: string) => string;
  setOpt: (k: string, val: string) => void;
  chk: (k: string) => boolean;
  setChk: (k: string, val: boolean) => void;
  setSide: (s: "a" | "b") => void;
  copy: (t: string) => void;
};

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="tp-conv-toolbar">{children}</div>;
}
export function Group({ label, children }: { label: string; children: ReactNode }) {
  return <div className="tp-conv-group"><span className="tp-conv-glabel">{label}</span>{children}</div>;
}
export function Divider() {
  return <span className="tp-conv-divider" aria-hidden="true" />;
}
export function Seg({ group, items, ctx, onChange }: {
  group: string; items: Array<[string, string]>; ctx: Ctx; onChange?: (value: string) => void;
}) {
  const active = ctx.opt(group, items[0][0]);
  return (
    <div className="tp-conv-seg" role="group" aria-label={group}>
      {items.map(([value, label]) => (
        <button key={value} type="button" aria-pressed={active === value}
          onClick={() => { ctx.setOpt(group, value); onChange?.(value); }}>
          {label}
        </button>
      ))}
    </div>
  );
}
export function Check({ name, label, ctx }: { name: string; label: string; ctx: Ctx }) {
  return (
    <label className="tp-conv-check">
      <input type="checkbox" checked={ctx.chk(name)} onChange={(e) => ctx.setChk(name, e.target.checked)} />
      {label}
    </label>
  );
}
export function Field({ label, name, ctx, type = "text", placeholder }: {
  label: string; name: string; ctx: Ctx; type?: string; placeholder?: string;
}) {
  return (
    <div className="tp-conv-field">
      {label ? <label className="tp-conv-label">{label}</label> : null}
      <input className="tp-conv-input" type={type} value={ctx.get(name)} placeholder={placeholder}
        onChange={(e) => ctx.set(name, e.target.value)} />
    </div>
  );
}
export function Select({ name, options, ctx }: { name: string; options: Array<[string, string]>; ctx: Ctx }) {
  return (
    <select className="tp-conv-select" value={ctx.get(name)} onChange={(e) => ctx.set(name, e.target.value)}>
      {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>
  );
}
export function UnitSelect({ value, options, label, onChange }: {
  value: string; options: Array<[string, string]>; label: string; onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const current = options.find((o) => o[0] === value)?.[1] || value;
  return (
    <div className="tp-conv-us" ref={ref}>
      <button type="button" className="tp-conv-us-btn" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{current}</span><ChevronDown size={14} aria-hidden="true" />
      </button>
      {open ? (
        <div className="tp-conv-us-menu" role="listbox" aria-label={label}>
          {options.map(([v, text]) => (
            <button key={v} type="button" role="option" aria-selected={v === value}
              className={v === value ? "is-on" : ""}
              onClick={() => { onChange(v); setOpen(false); }}>{text}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function BiBox({ label, side, options, ctx, value }: {
  label: string; side: "a" | "b"; options: Array<[string, string]>; ctx: Ctx; value?: string;
}) {
  const unitKey = side === "a" ? "ua" : "ub";
  return (
    <div className="tp-conv-box" data-side={side}>
      <label>{label}</label>
      <div className="tp-conv-box-controls">
        <input type="number" step="any" placeholder="0" value={value ?? ctx.get(side)}
          onFocus={() => ctx.setSide(side)}
          onChange={(e) => { ctx.setSide(side); ctx.set(side, e.target.value); }} />
        <UnitSelect label={`${label} unit`} value={ctx.get(unitKey) || options[side === "a" ? 0 : 1][0]} options={options}
          onChange={(v) => ctx.set(unitKey, v)} />
      </div>
    </div>
  );
}
export function Swap({ ctx, onClick }: { ctx: Ctx; onClick?: () => void }) {
  return (
    <button type="button" className="tp-conv-swap" aria-label="Swap units"
      onClick={() => { if (onClick) onClick(); else { const a = ctx.get("a"), b = ctx.get("b"); ctx.set("a", b); ctx.set("b", a); ctx.setSide("a"); } }}>
      &#8644;
    </button>
  );
}
export function UnitGrid({ units, values, onPick }: {
  units: Array<string>; values: Array<string>; onPick: (unit: string) => void;
}) {
  return (
    <div className="tp-conv-unit-grid">
      {units.map((unit, i) => (
        <button key={unit} type="button" className="tp-conv-unit-card" onClick={() => onPick(unit)}>
          <b>{unit.replace(/ \(.*\)$/, "")}</b><span>{values[i] ?? "-"}</span>
        </button>
      ))}
    </div>
  );
}
export function SectionHead({ title, right }: { title: string; right?: ReactNode }) {
  return <div className="tp-conv-section-head"><h4>{title}</h4>{right}</div>;
}
export function Stat({ k, v }: { k: string; v: string }) {
  return <div className="tp-conv-stat"><div className="k">{k}</div><div className="v">{v}</div></div>;
}
export function MiniBtn({ children, onClick, primary, copied }: {
  children: ReactNode; onClick: () => void; primary?: boolean; copied?: boolean;
}) {
  return <button type="button" className={`tp-conv-mini${primary ? " primary" : ""}${copied ? " copied" : ""}`} onClick={onClick}>{children}</button>;
}
