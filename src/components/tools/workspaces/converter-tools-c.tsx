"use client";

import type { ReactNode } from "react";
import { Check, Divider, Group, MiniBtn, Seg, Stat, Toolbar } from "./converter-ui";
import { cmykRgb, contrast, fmt, frac, hexToRgb, hslRgb, mix, num, oklchRgb, parseQty, rgbCmyk, rgbHex, rgbHsl, rgbOklch, type RGB } from "./converter-utils";
import type { ToolDef } from "./converter-tools-a";

const TOOLS: Record<string, ToolDef> = {
  "color-converter": {
    sample: (c) => { c.setOpt("fmt", "hexIn"); c.set("hexIn", "#5B4BFF"); },
    clear: (c) => { ["hexIn", "rgbIn", "hslIn", "oklchIn", "cmykIn"].forEach((k) => c.set(k, "")); },
    render: (c) => {
      const active = c.opt("fmt", "hexIn"), raw = c.get(active).trim();
      let rgb: RGB = [91, 75, 255], ok = true;
      if (raw) {
        let p: RGB | null = null;
        const m = raw.match(/([\d.]+)%?[,\s]+([\d.]+)%?[,\s]+([\d.]+)%?/);
        if (active === "hexIn") p = hexToRgb(raw);
        else if (active === "rgbIn" && m) p = [Number(m[1]), Number(m[2]), Number(m[3])];
        else if (active === "hslIn" && m) p = hslRgb(Number(m[1]), Number(m[2]), Number(m[3]));
        else if (active === "oklchIn" && m) p = oklchRgb(Number(m[1]), Number(m[2]), Number(m[3]));
        else if (active === "cmykIn") {
          const q = raw.match(/cmyk\(\s*([\d.]+)%?\s*,\s*([\d.]+)%?\s*,\s*([\d.]+)%?\s*,\s*([\d.]+)%?\s*\)/i);
          if (q) p = cmykRgb(Number(q[1]), Number(q[2]), Number(q[3]), Number(q[4]));
        }
        if (p) rgb = p; else ok = false;
      }
      const hex = rgbHex(rgb), hsl = rgbHsl(rgb), oklch = rgbOklch(rgb), cmyk = rgbCmyk(rgb);
      const vals: Record<string, string> = {
        hexIn: hex, rgbIn: `rgb(${rgb.map((v) => Math.round(v)).join(", ")})`,
        hslIn: `hsl(${hsl.join(", ")})`, oklchIn: `oklch(${oklch[0]}% ${oklch[1]} ${oklch[2]})`,
        cmykIn: `cmyk(${cmyk.join(", ")})`,
      };
      const display = (k: string) => (k === active ? c.get(k) : (vals[k] ?? ""));
      const ratio = contrast(rgb), grade = ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : "AA Large";
      const steps: RGB[] = [mix(rgb, [255, 255, 255], 0.6), mix(rgb, [255, 255, 255], 0.3), mix(rgb, [255, 255, 255], 0.12), rgb,
        mix(rgb, [0, 0, 0], 0.12), mix(rgb, [0, 0, 0], 0.3), mix(rgb, [0, 0, 0], 0.6)];
      const fields: Array<[string, string]> = [["hexIn", "HEX"], ["rgbIn", "RGB"], ["hslIn", "HSL"], ["oklchIn", "OKLCH"], ["cmykIn", "CMYK"]];
      return (
        <div className="tp-conv-build">
          <div className="tp-conv-build-pane">
            <div className="tp-conv-field"><label className="tp-conv-label">Pick a color</label><input type="color" value={hex.toLowerCase()} onChange={(e) => { c.setOpt("fmt", "hexIn"); c.set("hexIn", e.target.value.toUpperCase()); }} className="tp-conv-color" /></div>
            <div className="tp-conv-field"><label className="tp-conv-label">Hue</label><input type="range" min="0" max="360" value={hsl[0]} onChange={(e) => { const h = rgbHsl(rgb); const next = hslRgb(Number(e.target.value), h[1], h[2]); c.setOpt("fmt", "hexIn"); c.set("hexIn", rgbHex(next)); }} className="tp-conv-range" /></div>
            <div className="tp-conv-swatch" style={{ background: hex }}><span className="tp-conv-contrast">{grade} {ratio.toFixed(1)}:1</span></div>
            <div className="tp-conv-section-gap"><div className="tp-conv-section-head"><h4>Tints &amp; Shades</h4></div></div>
            <div className="tp-conv-tints">{steps.map((s, i) => <button key={i} type="button" className="tp-conv-tint" style={{ background: rgbHex(s) }} onClick={() => c.copy(rgbHex(s))}><span>{rgbHex(s)}</span></button>)}</div>
          </div>
          <div className="tp-conv-build-pane">
            <div className="tp-conv-section-head"><h4>Color values - edit any field</h4><MiniBtn onClick={() => c.copy(hex)}>Copy HEX</MiniBtn></div>
            {fields.map(([key, label]) => (
              <div className="tp-conv-fmt-row" key={key}><label>{label}</label>
                <input value={display(key)} dir="ltr" onFocus={() => c.setOpt("fmt", key)} onChange={(e) => { c.setOpt("fmt", key); c.set(key, e.target.value); }} />
                <MiniBtn onClick={() => c.copy(display(key))}>Copy</MiniBtn>
              </div>
            ))}
            {!ok ? <p className="tp-conv-error">Use a valid color value.</p> : null}
          </div>
        </div>
      );
    },
  },
  "video-size-calculator": {
    sample: (c) => { c.setOpt("res", "1920x1080"); c.setOpt("codec", "h264"); c.setOpt("fps", "30"); c.set("h", "0"); c.set("m", "10"); c.set("s", "0"); c.set("rate", "12"); },
    clear: (c) => { ["h", "m", "s", "rate"].forEach((k) => c.set(k, "")); },
    render: (c) => {
      const h = num(c.get("h")) || 0, m = num(c.get("m")) || 0, s = num(c.get("s")) || 0, rate = num(c.get("rate")) || 0;
      const codec = c.opt("codec", "h264") === "h265" ? 0.5 : c.opt("codec", "h264") === "prores" ? 4 : 1;
      const fps = c.opt("fps", "30") === "60" ? 1.33 : 1;
      const mb = (rate * codec * fps * (h * 3600 + m * 60 + s)) / 8, gb = mb / 1024;
      const size = gb >= 1 ? `${fmt(gb, 2)} GB` : `${fmt(mb, 1)} MB`;
      return (
        <div className="tp-conv-build">
          <div className="tp-conv-build-pane">
            <div className="tp-conv-field"><label className="tp-conv-label">Resolution</label><Seg group="res" items={[["1280x720", "720p"], ["1920x1080", "1080p Full HD"], ["2560x1440", "1440p"], ["3840x2160", "4K UHD"]]} ctx={c} /></div>
            <div className="tp-conv-field"><label className="tp-conv-label">Codec</label><Seg group="codec" items={[["h264", "H.264"], ["h265", "H.265 HEVC"], ["prores", "ProRes"]]} ctx={c} /></div>
            <div className="tp-conv-field"><label className="tp-conv-label">Frame Rate</label><Seg group="fps" items={[["30", "30 fps"], ["60", "60 fps"]]} ctx={c} /></div>
            <div className="tp-conv-row three">
              {[["h", "Hours"], ["m", "Minutes"], ["s", "Seconds"]].map(([k, label]) => <div className="tp-conv-field" key={k}><label className="tp-conv-label">{label}</label><input className="tp-conv-input" type="number" min="0" value={c.get(k)} onChange={(e) => c.set(k, e.target.value)} /></div>)}
            </div>
            <div className="tp-conv-field"><label className="tp-conv-label">Bitrate (Mbps)</label><input className="tp-conv-input" type="number" min="0" step="any" value={c.get("rate")} onChange={(e) => c.set("rate", e.target.value)} /></div>
          </div>
          <div className="tp-conv-build-pane">
            <div className="tp-conv-section-head"><h4>Estimated Size</h4><MiniBtn onClick={() => c.copy(size)}>Copy</MiniBtn></div>
            <div className="tp-conv-hero">{size}</div>
            <div className="tp-conv-stats">
              <Stat k="Data Rate MB/s" v={`${fmt((rate * codec * fps) / 8, 2)} MB/s`} />
              <Stat k="Clips on 64GB SD" v={mb > 0 ? String(Math.floor(64000 / mb)) : "-"} />
              <Stat k="Bitrate" v={`${fmt(rate * codec * fps, 1)} Mbps`} />
            </div>
          </div>
        </div>
      );
    },
  },
  "slug-generator": {
    sample: (c) => { c.set("src", "Hello World! Café & Crème brûlée"); c.setChk("lower", true); c.setChk("trans", true); c.setChk("stop", false); },
    clear: (c) => c.set("src", ""),
    render: (c) => {
      const s = c.get("src");
      const sep = c.opt("sep", "-");
      let t = s.normalize("NFKD");
      if (c.chk("trans")) t = t.replace(/[\u0300-\u036f]/g, "");
      if (c.chk("stop")) t = t.replace(/\b(the|a|an|and|or|of|to|in|for|with)\b/gi, " ");
      t = t.replace(/[^\p{L}\p{N}]+/gu, sep).replace(new RegExp(`^${sep}|${sep}$`, "g"), "");
      if (c.chk("lower")) t = t.toLowerCase();
      const url = `https://example.com/${t}`;
      return (
        <>
          <div className="tp-conv-section"><div className="tp-conv-field"><label className="tp-conv-label">Text to slugify</label><textarea className="tp-conv-area short" value={s} placeholder="A heading for your next blog post" onChange={(e) => c.set("src", e.target.value)} /></div></div>
          <Toolbar><Group label="Separator"><Seg group="sep" items={[["-", "Hyphen -"], ["_", "Underscore _"]]} ctx={c} /></Group><Divider /><Check name="lower" label="Lowercase" ctx={c} /><Check name="trans" label="Transliterate Accents" ctx={c} /><Check name="stop" label="Strip Stopwords" ctx={c} /></Toolbar>
          <div className="tp-conv-section">
            <div className="tp-conv-section-head"><h4>Live URL Preview</h4><div className="tp-conv-actions"><MiniBtn onClick={() => c.copy(t)}>Copy Slug</MiniBtn><MiniBtn onClick={() => c.copy(url)}>Copy Full URL</MiniBtn></div></div>
            <div className="tp-conv-url"><span className="host">https://example.com/</span><span className="key">{t}</span></div>
          </div>
        </>
      );
    },
  },
  "utm-builder": {
    sample: (c) => { c.set("url", "https://example.com/pricing"); c.set("source", "newsletter"); c.set("medium", "email"); c.set("campaign", "spring-launch"); c.set("term", ""); c.set("content", ""); },
    clear: (c) => { ["url", "source", "medium", "campaign", "term", "content"].forEach((k) => c.set(k, "")); },
    render: (c) => {
      const raw = c.get("url").trim();
      let full = "", preview: ReactNode = "No output yet.", pills: ReactNode = null;
      if (raw) {
        try {
          const u = new URL(raw);
          const keys = ["source", "medium", "campaign", "term", "content"];
          const used: Array<[string, string]> = [];
          keys.forEach((k) => { const v = c.get(k).trim(); u.searchParams.delete(`utm_${k}`); if (v) { u.searchParams.set(`utm_${k}`, v); used.push([`utm_${k}`, v]); } });
          full = u.toString();
          const [base, q] = `${u.toString()}?`.split("?");
          const parts = q && q.length > 1 ? q.split("&").map((x) => { const i = x.indexOf("="); return <span key={x}><span className="key">{x.slice(0, i)}</span>=<span className="val">{x.slice(i + 1)}</span></span>; }).reduce((acc: ReactNode[], x, i) => (i ? [...acc, " & ", x] : [x]), []) : null;
          preview = <><span className="host">{base}</span>{parts ? "?" : ""}{parts}</>;
          pills = used.length ? used.map(([k, v]) => <span className="tp-conv-pill" key={k}><b>{k}</b> {v}</span>) : <span className="tp-conv-pill">No UTM parameters yet</span>;
        } catch { preview = <span className="tp-conv-error">Enter a full URL including https://</span>; }
      }
      const preset = (name: string) => {
        const map: Record<string, string[]> = { newsletter: ["newsletter", "email", "spring-launch", "", ""], social: ["social", "social", "summer-drop", "", ""], paid: ["google", "cpc", "brand-terms", "toolpika", "converter"] };
        const vals = map[name] || [];
        ["source", "medium", "campaign", "term", "content"].forEach((k, i) => c.set(k, vals[i] || ""));
      };
      const fields: Array<[string, string, boolean]> = [["url", "Website URL *", true], ["source", "Source *", false], ["medium", "Medium *", false], ["campaign", "Campaign", false], ["term", "Term", false], ["content", "Content", false]];
      return (
        <div className="tp-conv-build">
          <div className="tp-conv-build-pane">
            <div className="tp-conv-section-head"><h4>Campaign fields</h4><div className="tp-conv-pills">
              <button type="button" className={`tp-conv-pill${c.opt("preset") === "newsletter" ? " is-on" : ""}`} onClick={() => { c.setOpt("preset", "newsletter"); preset("newsletter"); }}>Newsletter</button>
              <button type="button" className={`tp-conv-pill${c.opt("preset") === "social" ? " is-on" : ""}`} onClick={() => { c.setOpt("preset", "social"); preset("social"); }}>Social Post</button>
              <button type="button" className={`tp-conv-pill${c.opt("preset") === "paid" ? " is-on" : ""}`} onClick={() => { c.setOpt("preset", "paid"); preset("paid"); }}>Paid Search</button>
            </div></div>
            <div className="tp-conv-row">{fields.map(([k, label, wide]) => <div className={wide ? "tp-conv-field wide" : "tp-conv-field"} key={k}><label className="tp-conv-label">{label}</label><input className="tp-conv-input" value={c.get(k)} onChange={(e) => c.set(k, e.target.value)} /></div>)}</div>
          </div>
          <div className="tp-conv-build-pane">
            <div className="tp-conv-section-head"><h4>Campaign URL</h4><MiniBtn onClick={() => c.copy(full)}>Copy Campaign URL</MiniBtn></div>
            <div className="tp-conv-url">{preview}</div>
            <div className="tp-conv-section-gap"><div className="tp-conv-section-head"><h4>Parameters</h4></div></div>
            <div className="tp-conv-pills">{pills}</div>
          </div>
        </div>
      );
    },
  },
  "date-countdown-calculator": {
    sample: (c) => {
      const d = new Date(), e = new Date(d.getTime() + 30 * 86400000);
      c.set("start", d.toISOString().slice(0, 10)); c.set("end", e.toISOString().slice(0, 10));
      c.set("start2", d.toISOString().slice(0, 10)); c.set("days", "30");
    },
    clear: (c) => { ["start", "end", "start2", "days"].forEach((k) => c.set(k, "")); },
    render: (c) => {
      const mode = c.opt("mode", "diff");
      if (mode === "add") {
        const s = c.get("start2"), d = num(c.get("days"));
        let result = "-";
        if (s && d !== null) { const x = new Date(`${s}T00:00:00`); x.setDate(x.getDate() + (c.opt("op", "add") === "sub" ? -d : d)); result = x.toISOString().slice(0, 10); }
        return (
          <>
            <Toolbar><Group label="Mode"><Seg group="mode" items={[["diff", "Date Difference"], ["add", "Add / Subtract Days"]]} ctx={c} /></Group></Toolbar>
            <div className="tp-conv-section"><div className="tp-conv-row"><div className="tp-conv-field"><label className="tp-conv-label">Start Date</label><input className="tp-conv-input" type="date" value={c.get("start2")} onChange={(e) => c.set("start2", e.target.value)} /></div><div className="tp-conv-field"><label className="tp-conv-label">Days</label><input className="tp-conv-input" type="number" step="1" value={c.get("days")} onChange={(e) => c.set("days", e.target.value)} /></div></div>
              <div className="tp-conv-group"><span className="tp-conv-glabel">Operation</span><Seg group="op" items={[["add", "Add"], ["sub", "Subtract"]]} ctx={c} /></div>
              <div className="tp-conv-hero">{result}</div>
            </div>
          </>
        );
      }
      const a = c.get("start"), b = c.get("end");
      let days = 0, weekdays = 0, y = 0, m = 0, d = 0, breakText = "-";
      if (a && b) {
        const s = new Date(`${a}T00:00:00`), e = new Date(`${b}T00:00:00`);
        days = Math.round((e.getTime() - s.getTime()) / 86400000);
        if (c.chk("inclusive")) days += 1;
        y = e.getFullYear() - s.getFullYear(); m = e.getMonth() - s.getMonth(); d = e.getDate() - s.getDate();
        if (d < 0) { m--; d += new Date(e.getFullYear(), e.getMonth(), 0).getDate(); }
        if (m < 0) { y--; m += 12; }
        breakText = [y ? `${y} yr` : "", m ? `${m} mos` : "", `${d} days`].filter(Boolean).join(", ");
        for (let i = 0; i < Math.abs(days); i++) { const x = new Date(s.getTime() + i * 86400000); if (x.getDay() !== 0 && x.getDay() !== 6) weekdays++; }
      }
      return (
        <>
          <Toolbar><Group label="Mode"><Seg group="mode" items={[["diff", "Date Difference"], ["add", "Add / Subtract Days"]]} ctx={c} /></Group></Toolbar>
          <div className="tp-conv-build">
            <div className="tp-conv-build-pane">
              <div className="tp-conv-row">
                <div className="tp-conv-field"><label className="tp-conv-label">Start Date</label><div className="tp-conv-inline"><input className="tp-conv-input" type="date" value={a} onChange={(e) => c.set("start", e.target.value)} /><MiniBtn onClick={() => c.set("start", new Date().toISOString().slice(0, 10))}>Today</MiniBtn></div></div>
                <div className="tp-conv-field"><label className="tp-conv-label">End Date</label><div className="tp-conv-inline"><input className="tp-conv-input" type="date" value={b} onChange={(e) => c.set("end", e.target.value)} /><MiniBtn onClick={() => c.set("end", new Date().toISOString().slice(0, 10))}>Today</MiniBtn></div></div>
              </div>
              <Check name="inclusive" label="Include End Date" ctx={c} />
            </div>
            <div className="tp-conv-build-pane">
              <div className="tp-conv-result-panel">
                <div className="tp-conv-section-head"><h4>Result</h4></div>
                <div className="tp-conv-hero">{breakText}</div>
                <div className="tp-conv-stats">
                  <Stat k="Total Days" v={String(days)} />
                  <Stat k="Business Weekdays" v={String(weekdays)} />
                  <Stat k="Weeks & Hours" v={`${Math.floor(days / 7)}w / ${days * 24}h`} />
                </div>
              </div>
            </div>
          </div>
        </>
      );
    },
  },
  "recipe-scaler-calculator": {
    sample: (c) => { c.set("orig", "4"); c.set("target", "6"); c.set("src", "2 cups flour\n1.5 tsp salt\n3 tbsp olive oil\n½ cup milk"); },
    clear: (c) => { c.set("src", ""); },
    render: (c) => {
      const o = num(c.get("orig")), t = num(c.get("target")), s = c.get("src");
      const lines = (s.trim() ? s.split("\n").filter((x) => x.trim()) : []).map((line) => {
        const q = parseQty(line);
        if (!q || !o || !t) return { amount: "", rest: line.trim(), text: line.trim() };
        const scaled = frac((q.n * t) / o);
        return { amount: scaled, rest: q.rest, text: `${scaled} ${q.rest}` };
      });
      const recipe = lines.map((l) => l.text).join("\n");
      return (
        <>
          <Toolbar>
            <Group label="Original Servings"><input className="tp-conv-input compact" type="number" min="1" value={c.get("orig")} onChange={(e) => c.set("orig", e.target.value)} /></Group>
            <Divider />
            <Group label="Target Servings"><input className="tp-conv-input compact" type="number" min="1" value={c.get("target")} onChange={(e) => c.set("target", e.target.value)} /></Group>
            <Divider />
            <Group label="Quick Multiplier"><div className="tp-conv-pills">{[["0.5", "0.5×"], ["1.5", "1.5×"], ["2", "2×"], ["3", "3×"]].map(([v, label]) => <button key={v} type="button" className="tp-conv-pill" onClick={() => { if (o !== null) c.set("target", fmt(o * Number(v))); }}>{label}</button>)}</div></Group>
          </Toolbar>
          <div className="tp-conv-build">
            <div className="tp-conv-build-pane"><div className="tp-conv-section-head"><h4>Ingredients</h4></div><textarea className="tp-conv-area" value={s} placeholder="2 cups flour&#10;1.5 tsp salt" onChange={(e) => c.set("src", e.target.value)} /></div>
            <div className="tp-conv-build-pane"><div className="tp-conv-section-head"><h4>Scaled Recipe</h4><MiniBtn onClick={() => c.copy(recipe)}>Copy Scaled Recipe</MiniBtn></div>
              <div className="tp-conv-checklist">{lines.length ? lines.map((l, i) => <label className="tp-conv-check-item" key={i}><input type="checkbox" /><b>{l.amount}</b><span>{l.rest}</span></label>) : <p className="tp-conv-note">No ingredients yet.</p>}</div>
            </div>
          </div>
        </>
      );
    },
  },
};

export default TOOLS;
