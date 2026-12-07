"use client";

import { BiBox, Group, MiniBtn, SectionHead, Seg, Swap, Toolbar, UnitGrid } from "./converter-ui";
import { COOK_LABELS, fmt, fromC, fromRoman, GROUPS, num, STORAGE, toC, toRoman, UNIT_LABELS, unitName, VOLUME, WEIGHT } from "./converter-utils";
import type { ToolDef } from "./converter-tools-a";

const TOOLS: Record<string, ToolDef> = {
  "unit-converter": {
    sample: (c) => { c.setOpt("cat", "Length"); c.set("a", "10"); c.set("ua", "m"); c.set("ub", "ft"); c.setSide("a"); },
    clear: (c) => { c.set("a", ""); c.set("b", ""); },
    render: (c) => {
      const cat = c.opt("cat", "Length"), g = GROUPS[cat], fa = (u: string) => g.find((x) => x[0] === u)?.[1] ?? 1;
      const conv = (x: number, a: string, b: string) => cat === "Temperature" ? fromC(toC(x, a), b) : (x * fa(a)) / fa(b);
      const from = c.get("ua") || "m", to = c.get("ub") || "ft";
      const a = num(c.get("a")), b = num(c.get("b"));
      const outA = c.side === "b" && b !== null ? fmt(conv(b, to, from)) : (a !== null ? c.get("a") : "");
      const outB = c.side === "a" && a !== null ? fmt(conv(a, from, to)) : (b !== null ? c.get("b") : "");
      const source = c.side === "b" ? (b ?? 0) : (a ?? 0);
      const sourceUnit = c.side === "b" ? to : from;
      const gridUnits = cat === "Length" ? ["mm", "cm", "km", "in", "yd", "mi"] : g.map((u) => u[0]);
      const options = g.map((u) => [u[0], UNIT_LABELS[u[0]] || u[0]] as [string, string]);
      return (
        <>
          <Toolbar><Group label="Category"><Seg group="cat" items={[["Length", "Length"], ["Weight", "Weight"], ["Temperature", "Temperature"], ["Area", "Area"], ["Speed", "Speed"], ["Volume", "Volume"]]} ctx={c}
            onChange={(v) => { c.set("a", ""); c.set("b", ""); c.setSide("a"); const g = GROUPS[v]; c.set("ua", v === "Temperature" ? "C" : g[0][0]); c.set("ub", v === "Temperature" ? "F" : (g[1]?.[0] || g[0][0])); }} /></Group></Toolbar>
          <div className="tp-conv-wrap">
            <div className="tp-conv-bi">
              <BiBox label="From" side="a" options={options} ctx={c} value={outA} />
              <Swap ctx={c} />
              <BiBox label="To" side="b" options={options} ctx={c} value={outB} />
            </div>
            <div className="tp-conv-section">
              <SectionHead title="All Units at a Glance" />
              <UnitGrid units={gridUnits} values={gridUnits.map((u) => fmt(conv(source, sourceUnit, u), 6))}
                onPick={(u) => { c.setSide("a"); c.set("ub", u); c.set("a", fmt(conv(source, sourceUnit, u), 6)); c.copy(fmt(conv(source, sourceUnit, u), 6)); }} />
            </div>
          </div>
        </>
      );
    },
  },
  "data-storage-converter": {
    sample: (c) => { c.setOpt("standard", "binary"); c.set("a", "1"); c.set("ua", "GiB"); c.set("ub", "MiB"); c.setSide("a"); },
    clear: (c) => { c.set("a", ""); c.set("b", ""); },
    render: (c) => {
      const arr = STORAGE[c.opt("standard", "binary")], f = (u: string) => arr.find((x) => x[0] === u)?.[1] ?? 1;
      const from = c.get("ua") || "GiB", to = c.get("ub") || "MiB";
      const a = num(c.get("a")), b = num(c.get("b"));
      const outA = c.side === "b" && b !== null ? fmt((b * f(to)) / f(from), 6) : (a !== null ? c.get("a") : "");
      const outB = c.side === "a" && a !== null ? fmt((a * f(from)) / f(to), 6) : (b !== null ? c.get("b") : "");
      const source = c.side === "b" ? (b ?? 0) : (a ?? 0), sourceUnit = c.side === "b" ? to : from;
      const options = arr.map((u) => [u[0], UNIT_LABELS[u[0]] || u[0]] as [string, string]);
      return (
        <>
          <Toolbar><Group label="Standard"><Seg group="standard" items={[["binary", "Binary IEC 1024: KiB, MiB, GiB"], ["decimal", "Decimal SI 1000: KB, MB, GB"]]} ctx={c}
            onChange={(v) => { c.set("a", ""); c.set("b", ""); c.setSide("a"); const a = STORAGE[v]; c.set("ua", a[0][0]); c.set("ub", a[2][0]); }} /></Group></Toolbar>
          <div className="tp-conv-wrap">
            <div className="tp-conv-bi">
              <BiBox label="From" side="a" options={options} ctx={c} value={outA} />
              <Swap ctx={c} />
              <BiBox label="To" side="b" options={options} ctx={c} value={outB} />
            </div>
            <div className="tp-conv-section">
              <SectionHead title="All Units at a Glance" />
              <UnitGrid units={arr.map((u) => u[0])} values={arr.map((u) => fmt((source * f(sourceUnit)) / u[1], 6))}
                onPick={(u) => { c.setSide("a"); c.set("ub", u); c.set("a", fmt((source * f(sourceUnit)) / f(u), 6)); c.copy(fmt((source * f(sourceUnit)) / f(u), 6)); }} />
            </div>
          </div>
        </>
      );
    },
  },
  "cooking-converter": {
    sample: (c) => { c.setOpt("mode", "volume"); c.set("a", "1"); c.set("ua", "cup"); c.set("ub", "tbsp"); c.setSide("a"); },
    clear: (c) => { c.set("a", ""); c.set("b", ""); },
    render: (c) => {
      const arr = c.opt("mode", "volume") === "weight" ? WEIGHT : VOLUME;
      const f = (u: string) => arr.find((x) => x[0] === u)?.[1] ?? 1;
      const from = c.get("ua") || "cup", to = c.get("ub") || "tbsp";
      const a = num(c.get("a")), b = num(c.get("b"));
      const outA = c.side === "b" && b !== null ? fmt((b * f(to)) / f(from), 4) : (a !== null ? c.get("a") : "");
      const outB = c.side === "a" && a !== null ? fmt((a * f(from)) / f(to), 4) : (b !== null ? c.get("b") : "");
      const options = arr.map((u) => [u[0], COOK_LABELS[u[0]] || u[0]] as [string, string]);
      return (
        <>
          <Toolbar><Group label="Mode"><Seg group="mode" items={[["volume", "Volume"], ["weight", "Weight"]]} ctx={c}
            onChange={(v) => { c.set("a", ""); c.set("b", ""); c.setSide("a"); const a = v === "weight" ? WEIGHT : VOLUME; c.set("ua", a[0][0]); c.set("ub", a[1][0]); }} /></Group></Toolbar>
          <div className="tp-conv-wrap">
            <div className="tp-conv-bi">
              <BiBox label="Amount" side="a" options={options} ctx={c} value={outA} />
              <Swap ctx={c} />
              <BiBox label="Equivalent" side="b" options={options} ctx={c} value={outB} />
            </div>
            <div className="tp-conv-section">
              <SectionHead title="Kitchen Quick-Scale" />
              <div className="tp-conv-pills">
                {[["0.25", "¼×"], ["0.5", "½×"], ["2", "2×"], ["3", "3×"]].map(([v, label]) => (
                  <button key={v} type="button" className="tp-conv-pill" onClick={() => { const n = num(c.get("a")); if (n !== null) c.set("a", fmt(n * Number(v), 4)); c.setSide("a"); }}>{label}</button>
                ))}
              </div>
              <div className="tp-conv-section-gap"><SectionHead title="Common Equivalents" /></div>
              <div className="tp-conv-pills">
                {arr.map((u) => <button key={u[0]} type="button" className="tp-conv-pill" onClick={() => { c.setSide("a"); c.set("ub", u[0]); }}>{unitName(u[0])}</button>)}
              </div>
            </div>
          </div>
        </>
      );
    },
  },
  "number-base-converter": {
    sample: (c) => { c.set("dec", "2026"); c.setOpt("base", "dec"); },
    clear: (c) => { ["dec", "hex", "bin", "oct"].forEach((k) => c.set(k, "")); },
    render: (c) => {
      const base = c.opt("base", "dec"), raw = c.get(base).trim();
      let shown: ((k: string) => string) | null = null;
      if (raw) {
        let parsed: bigint | null = null;
        try {
          const lower = raw.toLowerCase();
          if (lower.startsWith("0x")) parsed = BigInt(lower);
          else if (lower.startsWith("0b")) parsed = BigInt(lower);
          else if (lower.startsWith("0o")) parsed = BigInt(lower);
          else parsed = BigInt((base === "hex" ? "0x" : base === "bin" ? "0b" : base === "oct" ? "0o" : "") + raw);
        } catch { parsed = null; }
        if (parsed !== null) {
          const zero = BigInt(0);
          const neg = parsed < zero, a = neg ? -parsed : parsed, sign = neg ? "-" : "";
          const vals: Record<string, string> = { dec: parsed.toString(), hex: sign + a.toString(16).toUpperCase(), bin: sign + a.toString(2), oct: sign + a.toString(8) };
          shown = (k: string) => (k === base ? c.get(k) : (vals[k] ?? ""));
        }
      }
      const display = (k: string) => (shown ? shown(k) : c.get(k));
      const rows: Array<[string, string, string]> = [["dec", "Decimal", "10"], ["hex", "Hexadecimal", "16"], ["bin", "Binary", "2"], ["oct", "Octal", "8"]];
      return (
        <div className="tp-conv-wrap tp-conv-note-wrap">
          {rows.map(([key, label, radix]) => (
            <div className="tp-conv-base-row" key={key}>
              <span className="tp-conv-base-tag"><b>{radix}</b>{label}</span>
              <input className="tp-conv-input" value={display(key)} dir="ltr" onFocus={() => c.setOpt("base", key)} onChange={(e) => { c.setOpt("base", key); c.set(key, e.target.value); }} />
              <MiniBtn onClick={() => c.copy(display(key))}>Copy</MiniBtn>
            </div>
          ))}
          <p className="tp-conv-note">Supports BigInt values and 0x / 0b / 0o prefixes. Edit any row to sync the others.</p>
        </div>
      );
    },
  },
  "timestamp-converter": {
    sample: (c) => c.set("ts", String(Math.floor(Date.now() / 1000))),
    clear: (c) => { c.set("ts", ""); c.setOpt("paused", ""); },
    render: (c) => {
      const raw = c.get("ts").trim();
      const rows: Array<[string, string]> = [["utc", "UTC / GMT"], ["local", "Local Timezone"], ["iso", "ISO 8601"], ["relative", "Relative Time"]];
      const values: Record<string, string> = { utc: "-", local: "-", iso: "-", relative: "-" };
      if (/^\d+$/.test(raw)) {
        const d = new Date(raw.length >= 12 ? Number(raw) : Number(raw) * 1000);
        if (!Number.isNaN(d.getTime())) {
          values.utc = d.toUTCString(); values.local = d.toLocaleString(); values.iso = d.toISOString();
          const diff = d.getTime() - Date.now(), abs = Math.abs(diff);
          const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [["year", 31536000000], ["month", 2592000000], ["day", 86400000], ["hour", 3600000], ["minute", 60000], ["second", 1000]];
          let label = "now";
          for (const [u, ms] of units) { if (abs >= ms) { label = new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(Math.round(diff / ms), u); break; } }
          values.relative = label;
        }
      }
      const paused = c.opt("paused") === "1";
      return (
        <>
          <div className="tp-conv-clock"><span className="tp-conv-clock-value">{c.get("clock")}</span>
            <MiniBtn onClick={() => { if (paused) c.setOpt("paused", ""); else { c.setOpt("paused", "1"); c.set("clockFrozen", c.get("clock")); } }}>{paused ? "Resume" : "Pause"}</MiniBtn>
            <MiniBtn onClick={() => c.copy(c.get("clock"))}>Copy Now</MiniBtn>
          </div>
          <Toolbar><Group label="Unix Timestamp"><input className="tp-conv-input" value={c.get("ts")} placeholder="Seconds or milliseconds" onChange={(e) => c.set("ts", e.target.value)} /></Group></Toolbar>
          <div className="tp-conv-section">
            <table className="tp-conv-kv"><tbody>
              {rows.map(([key, label]) => <tr key={key}><th>{label}</th><td>{values[key]}</td><td className="tp-conv-kv-copy"><MiniBtn onClick={() => c.copy(values[key])}>Copy</MiniBtn></td></tr>)}
            </tbody></table>
          </div>
        </>
      );
    },
  },
  "roman-numeral-converter": {
    sample: (c) => { c.set("a", "2026"); c.setSide("a"); },
    clear: (c) => { c.set("a", ""); c.set("b", ""); c.set("break", ""); },
    render: (c) => {
      const rawA = c.get("a"), rawB = c.get("b");
      let aShown = rawA, bShown = rawB, brk = "";
      if (c.side === "b") {
        const n = fromRoman(rawB.trim());
        if (n !== null) { aShown = String(n); brk = `${rawB.trim()} = ${n}`; }
      } else {
        const r = toRoman(Number(rawA.trim()));
        if (r) { bShown = r; brk = `${r} = ${rawA.trim()}`; }
      }
      return (
        <>
          <div className="tp-conv-body eqswap">
            <div className="tp-conv-box" data-side="a"><label>Arabic Number</label><input type="text" inputMode="numeric" value={aShown} onFocus={() => c.setSide("a")} onChange={(e) => { c.setSide("a"); c.set("a", e.target.value); }} /><MiniBtn onClick={() => c.copy(aShown)}>Copy</MiniBtn></div>
            <Swap ctx={c} onClick={() => { c.set("a", bShown); c.set("b", aShown); c.setSide("a"); }} />
            <div className="tp-conv-box" data-side="b"><label>Roman Numeral</label><input type="text" value={bShown} placeholder="MMXXVI" onFocus={() => c.setSide("b")} onChange={(e) => { c.setSide("b"); c.set("b", e.target.value); }} /><MiniBtn onClick={() => c.copy(bShown)}>Copy</MiniBtn></div>
          </div>
          <div className="tp-conv-breakdown"><span>{brk}</span></div>
        </>
      );
    },
  },
};

export default TOOLS;
