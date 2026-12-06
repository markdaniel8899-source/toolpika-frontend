"use client";

import type { ReactNode } from "react";
import { Check, Divider, Group, MiniBtn, Seg, Toolbar, type Ctx } from "./converter-ui";
import { b64dec, b64enc, decodeEnt, downloadText, esc, mdToHtml, objToYaml, xmlNode, yamlToObj } from "./converter-utils";

export type ToolDef = { render: (ctx: Ctx) => ReactNode; sample: (ctx: Ctx) => void; clear: (ctx: Ctx) => void };

function Dual({ ctx, toolbar, src, placeholder, panelGroup, panels, copyText, download, inMeta, outMeta, below }: {
  ctx: Ctx; toolbar: ReactNode; src: string; placeholder: string; panelGroup?: string;
  panels?: Array<[string, string, ReactNode]>; copyText: string;
  download?: { text: string; ext: string }; inMeta: string; outMeta: string; below?: ReactNode;
}) {
  const active = ctx.opt(panelGroup || "", panels?.[0][0] || "");
  const panel = panels?.find(([key]) => key === active) || panels?.[0];
  const paste = () => {
    if (navigator.clipboard?.readText) navigator.clipboard.readText().then((t) => ctx.set(src, t)).catch(() => undefined);
  };
  return (
    <>
      <Toolbar>{toolbar}</Toolbar>
      <div className="tp-conv-body eq">
        <div className="tp-conv-pane">
          <div className="tp-conv-pane-head"><span>Input</span><MiniBtn onClick={paste}>Paste</MiniBtn></div>
          <textarea className="tp-conv-area" value={ctx.get(src)} placeholder={placeholder}
            spellCheck={false} onChange={(e) => ctx.set(src, e.target.value)} />
          <div className="tp-conv-foot">{inMeta}</div>
        </div>
        <div className="tp-conv-pane out">
          <div className="tp-conv-pane-head">
            <span>Output</span>
            <div className="tp-conv-actions">
              {panels && panelGroup ? (
                <div className="tp-conv-seg">
                  {panels.map(([key, label]) => (
                    <button key={key} type="button" aria-pressed={active === key} onClick={() => ctx.setOpt(panelGroup, key)}>{label}</button>
                  ))}
                </div>
              ) : null}
              <MiniBtn onClick={() => ctx.copy(copyText)}>Copy</MiniBtn>
              {download ? <MiniBtn primary onClick={() => downloadText(download.text, `converter.${download.ext}`)}>Download</MiniBtn> : null}
            </div>
          </div>
          {panel ? panel[2] : <div className="tp-conv-view">{copyText}</div>}
          <div className="tp-conv-foot">{outMeta}</div>
        </div>
      </div>
      {below}
    </>
  );
}

const view = (text: string) => <div className="tp-conv-view" aria-live="polite">{text || "No output yet."}</div>;
const htmlView = (html: string) => <div className="tp-conv-view" dangerouslySetInnerHTML={{ __html: html }} />;

const TOOLS: Record<string, ToolDef> = {
  "url-encoder": {
    sample: (c) => c.set("src", "https://example.com/search?q=hello world&tag=coffee&ref=newsletter"),
    clear: (c) => c.set("src", ""),
    render: (c) => {
      const s = c.get("src");
      let out = "";
      try {
        out = c.opt("mode", "encode") === "decode" ? decodeURIComponent(s.trim())
          : c.opt("scope", "component") === "uri" ? encodeURI(s.trim()) : encodeURIComponent(s.trim());
      } catch { out = ""; }
      const raw = s.indexOf("?") >= 0 ? s : out;
      const q = (raw.match(/\?([^\s#]*)/) || [])[1] || "";
      const parts = q.split("&").filter(Boolean).map((x) => {
        const i = x.indexOf("=");
        let k = i >= 0 ? x.slice(0, i) : x, v = i >= 0 ? x.slice(i + 1) : "";
        try { k = decodeURIComponent(k); v = decodeURIComponent(v); } catch { /* keep raw */ }
        return <span className="tp-conv-pill" key={k + v}><b>{k}</b> {v}</span>;
      });
      return (
        <Dual ctx={c} src="src" placeholder="Paste a URL, query string or plain text..."
          toolbar={<><Group label="Mode"><Seg group="mode" items={[["encode", "Encode"], ["decode", "Decode"]]} ctx={c} /></Group><Divider /><Group label="Scope"><Seg group="scope" items={[["component", "Component (encodeURIComponent)"], ["uri", "Full URI (encodeURI)"]]} ctx={c} /></Group></>}
          copyText={out} inMeta={`${s.length} characters`} outMeta={`${out.length} characters`}
          below={<div className="tp-conv-section"><div className="tp-conv-section-head"><h4>Parsed Query Params</h4></div><div className="tp-conv-pills">{parts.length ? parts : <span className="tp-conv-pill">No query parameters detected</span>}</div></div>} />
      );
    },
  },
  "base64-encoder": {
    sample: (c) => c.set("src", "Toolpika converts text instantly"),
    clear: (c) => c.set("src", ""),
    render: (c) => {
      const s = c.get("src");
      let out = "";
      try {
        if (c.opt("mode", "encode") === "decode") {
          let x = s.trim().replace(/-/g, "+").replace(/_/g, "/");
          while (x.length % 4) x += "=";
          out = b64dec(x);
        } else {
          out = b64enc(s);
          if (c.opt("variant", "standard") === "url") out = out.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        }
      } catch { out = ""; }
      return (
        <Dual ctx={c} src="src" placeholder="Text to encode, or Base64 to decode..."
          toolbar={<><Group label="Mode"><Seg group="mode" items={[["encode", "Encode"], ["decode", "Decode"]]} ctx={c} /></Group><Divider /><Group label="Variant"><Seg group="variant" items={[["standard", "Standard"], ["url", "URL-Safe"]]} ctx={c} /></Group><label className="tp-conv-mini">Upload File<input type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => c.set("src", String(r.result || "")); r.readAsText(f); }} /></label></>}
          copyText={out} inMeta={`${new TextEncoder().encode(s).length} bytes in`} outMeta={`${new TextEncoder().encode(out).length} bytes out`} />
      );
    },
  },
  "json-to-csv": {
    sample: (c) => c.set("src", '[\n  {"name":"Asha","role":"Designer","city":"Lahore"},\n  {"name":"Noor","role":"Engineer","city":"Karachi"},\n  {"name":"Zain","role":"Founder","city":"Lahore"}\n]'),
    clear: (c) => c.set("src", ""),
    render: (c) => {
      const s = c.get("src");
      let rows: unknown = null;
      try { rows = JSON.parse(s); } catch { rows = null; }
      const arr = Array.isArray(rows) ? rows as Array<Record<string, unknown>> : [];
      const flat = arr.map((r) => {
        const o: Record<string, unknown> = {};
        Object.keys(r || {}).forEach((k) => {
          const v = r[k];
          o[k] = v && typeof v === "object" ? (c.chk("flatten") ? JSON.stringify(v) : "[object]") : v;
        });
        return o;
      });
      const keys: string[] = [];
      flat.forEach((r) => Object.keys(r).forEach((k) => { if (!keys.includes(k)) keys.push(k); }));
      const d = c.opt("delim", "comma") === "tab" ? "\t" : c.opt("delim", "comma") === "semi" ? ";" : ",";
      const qe = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const lines: string[] = [];
      if (c.chk("header")) lines.push(keys.map((k) => qe(k)).join(d));
      flat.forEach((r) => lines.push(keys.map((k) => qe(r[k])).join(d)));
      const csv = lines.join("\n");
      const table = `<table class="tp-conv-table"><thead><tr>${keys.map((k) => `<th>${esc(k)}</th>`).join("")}</tr></thead><tbody>${flat.map((r) => `<tr>${keys.map((k) => `<td>${esc(String(r[k] ?? ""))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      return (
        <Dual ctx={c} src="src" placeholder={'[{"name":"Asha","role":"Designer"}]'} panelGroup="view"
          toolbar={<><Group label="Delimiter"><Seg group="delim" items={[["comma", "Comma (,)"], ["semi", "Semicolon (;)"], ["tab", "Tab"]]} ctx={c} /></Group><Divider /><Check name="header" label="Include Header Row" ctx={c} /><Check name="flatten" label="Flatten Nested" ctx={c} /></>}
          panels={[["csv", "CSV", view(csv)], ["table", "Table Preview", <div className="tp-conv-view" key="t"><div className="tp-conv-table-wrap" dangerouslySetInnerHTML={{ __html: table }} /></div>]]}
          copyText={csv} download={{ text: csv, ext: "csv" }} inMeta={`${arr.length} records`} outMeta={`${lines.length} lines · ${keys.length} columns`} />
      );
    },
  },
  "markdown-to-html": {
    sample: (c) => c.set("src", "# Release notes\n\nConvert **Markdown** to clean HTML, locally.\n\n- No uploads\n- Copy in one click\n\nRead the [guide](https://toolpika.com/guides)."),
    clear: (c) => c.set("src", ""),
    render: (c) => {
      const s = c.get("src");
      const h = s.trim() ? mdToHtml(s, c.opt("htmlmode", "safe") !== "raw", c.chk("gfm")) : "";
      return (
        <Dual ctx={c} src="src" placeholder="# Heading&#10;&#10;Some **bold** text..." panelGroup="mdview"
          toolbar={<><Group label="HTML Mode"><Seg group="htmlmode" items={[["safe", "Escaped Safe"], ["raw", "Raw HTML"]]} ctx={c} /></Group><Divider /><Check name="gfm" label="GitHub Flavored (GFM)" ctx={c} /></>}
          panels={[["code", "HTML Code", view(h)], ["preview", "Live Preview", htmlView(h || "No output yet.")]]}
          copyText={h} download={{ text: h, ext: "html" }} inMeta={`${s.length} characters`} outMeta={`${h.length} characters of HTML`} />
      );
    },
  },
  "yaml-to-json": {
    sample: (c) => c.set("src", "name: Toolpika\ncategory: converter\nlocal: true\nfeatures:\n  - fast\n  - private\ncount: 19"),
    clear: (c) => c.set("src", ""),
    render: (c) => {
      const s = c.get("src");
      let out = "", ok = true;
      try {
        out = c.opt("direction", "y2j") === "j2y" ? objToYaml(JSON.parse(s), Number(c.opt("indent", "2")))
          : JSON.stringify(yamlToObj(s), null, Number(c.opt("indent", "2")));
      } catch { ok = false; out = ""; }
      return (
        <Dual ctx={c} src="src" placeholder="name: Toolpika&#10;category: converter"
          toolbar={<><Group label="Direction"><Seg group="direction" items={[["y2j", "YAML to JSON"], ["j2y", "JSON to YAML"]]} ctx={c} /></Group><Divider /><Group label="Indent"><Seg group="indent" items={[["2", "2 Spaces"], ["4", "4 Spaces"]]} ctx={c} /></Group><span className={`tp-conv-status ${ok ? "ok" : "bad"}`}>{s.trim() ? (ok ? (c.opt("direction", "y2j") === "j2y" ? "Valid JSON" : "Valid YAML") : "Invalid syntax") : ""}</span></>}
          copyText={out} inMeta={`${s.length} characters`} outMeta={`${out.length} characters`} />
      );
    },
  },
  "xml-to-json": {
    sample: (c) => c.set("src", '<recipe name="Cake">\n  <servings>8</servings>\n  <ingredient>Flour</ingredient>\n</recipe>'),
    clear: (c) => c.set("src", ""),
    render: (c) => {
      const s = c.get("src");
      let out = "";
      if (s.trim()) {
        const doc = new DOMParser().parseFromString(s, "application/xml");
        if (!doc.querySelector("parsererror")) {
          const o: Record<string, unknown> = {};
          o[doc.documentElement.tagName] = xmlNode(doc.documentElement, c.opt("attrs", "include") === "include");
          out = JSON.stringify(o, null, c.opt("format", "pretty") === "compact" ? 0 : 2);
        }
      }
      return (
        <Dual ctx={c} src="src" placeholder='<recipe name="Cake"><servings>8</servings></recipe>'
          toolbar={<><Group label="Attributes"><Seg group="attrs" items={[["include", "Include (@attr)"], ["ignore", "Ignore"]]} ctx={c} /></Group><Divider /><Group label="Format"><Seg group="format" items={[["pretty", "Pretty"], ["compact", "Compact"]]} ctx={c} /></Group></>}
          copyText={out} download={{ text: out, ext: "json" }} inMeta={`${s.length} characters`} outMeta={`${out.length} characters`} />
      );
    },
  },
  "html-entity-encoder": {
    sample: (c) => c.set("src", '<p>Café & "Tea" - 100%</p>'),
    clear: (c) => c.set("src", ""),
    render: (c) => {
      const s = c.get("src");
      let out = s;
      if (s.trim()) {
        if (c.opt("mode", "encode") === "decode") out = decodeEnt(s);
        else {
          const named: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "©": "&copy;", "™": "&trade;" };
          out = Array.from(s).map((ch) => {
            if (c.opt("fmt", "named") === "named") return named[ch] || ch;
            if (c.opt("fmt", "named") === "hex") return `&#x${ch.codePointAt(0)?.toString(16)};`;
            return `&#${ch.codePointAt(0)};`;
          }).join("");
        }
      }
      return (
        <Dual ctx={c} src="src" placeholder='<p>Café & "Tea" - 100%</p>'
          toolbar={<><Group label="Mode"><Seg group="mode" items={[["encode", "Encode"], ["decode", "Decode"]]} ctx={c} /></Group><Divider /><Group label="Format"><Seg group="fmt" items={[["named", "Named (&amp;)"], ["decimal", "Decimal (&#38;)"], ["hex", "Hex (&#x26;)"]]} ctx={c} /></Group></>}
          copyText={out} inMeta={`${s.length} characters`} outMeta={`${out.length} characters`} />
      );
    },
  },
};

export default TOOLS;
