"use client";

import type { ReactNode } from "react";
import { Badge, Check, Divider, Dual, Group, MiniBtn, Seg, type Ctx } from "./code-ui";
import { formatCss, formatHtml, formatSql, highlightJson, jsonToTs, jsonTree, minify } from "./code-utils";

export type ToolDef = {
  render: (ctx: Ctx) => ReactNode;
  sample: (ctx: Ctx) => void;
  clear: (ctx: Ctx) => void;
  action?: (ctx: Ctx, a: string, value?: string) => void;
};

const TOOLS: Record<string, ToolDef> = {
  "json-formatter": {
    sample: (c) => c.set("src", '{\n  "name": "Toolpika",\n  "category": "code",\n  "tools": 17,\n  "live": true,\n  "features": ["format", "validate", "minify"]\n}'),
    clear: (c) => { c.set("src", ""); c.set("out", ""); },
    action: (c, a) => { if (a === "minify") { try { c.set("src", JSON.stringify(JSON.parse(c.get("src")))); } catch { /* keep raw */ } } },
    render: (c) => {
      const s = c.get("src");
      let out = "", tree = "", tone: "ok" | "bad" | undefined, status = "", meta = "";
      if (s.trim()) {
        try {
          const o = JSON.parse(s), ind = Number(c.opt("indent", "2"));
          out = JSON.stringify(o, null, ind);
          tree = jsonTree(o, "");
          status = "Valid JSON"; tone = "ok";
          meta = `${out.split("\n").length} lines · ${out.length} bytes`;
        } catch (e) {
          status = "Invalid JSON"; tone = "bad"; meta = e instanceof Error ? e.message : "Invalid JSON";
        }
      }
      
      return (
        <Dual ctx={c} copyText={out} src="src" placeholder='{"name":"Toolpika","live":true}'
          toolbar={<><Group label="Indent"><Seg group="indent" items={[["2", "2 Spaces"], ["3", "3 Spaces"], ["4", "4 Spaces"]]} ctx={c} /></Group><Divider />
            <Badge text={status} tone={tone} /><MiniBtn onClick={() => c.action?.("minify")}>Minify</MiniBtn></>}
          tabGroup="view" tabs={[["code", "Code"], ["tree", "Tree"]]}
          output={<div dangerouslySetInnerHTML={{ __html: highlightJson(out) }} />}
          extraPanels={{ tree: <div className="tp-code-view tree" dangerouslySetInnerHTML={{ __html: tree }} /> }}
          copyLabel="Copy JSON" downloadExt="json"
          inMeta={`${s.length} characters`} outMeta={meta} />
      );
    },
  },
  "html-formatter": {
    sample: (c) => c.set("src", "<div><h1>Toolpika</h1><p>Formatted <b>locally</b>.</p></div>"),
    clear: (c) => { c.set("src", ""); c.set("out", ""); },
    action: (c, a) => { if (a === "minify") c.set("src", minify(c.get("src"))); },
    render: (c) => {
      const s = c.get("src"), out = s.trim() ? formatHtml(s) : "";
      
      return <Dual ctx={c} copyText={out} src="src" placeholder="<div><p>Hello</p></div>"
        toolbar={<MiniBtn onClick={() => c.action?.("minify")}>Minify</MiniBtn>}
        output={out} outText={out} copyLabel="Copy HTML" downloadExt="html"
        inMeta={`${s.length} characters`} outMeta={s.trim() ? "Formatted HTML" : ""} />;
    },
  },
  "css-formatter": {
    sample: (c) => c.set("src", ".box{color:#5b4bff;padding:12px;margin:0;} .box:hover{color:#14151a;}"),
    clear: (c) => { c.set("src", ""); c.set("out", ""); },
    action: (c, a) => { if (a === "minify") c.set("src", minify(c.get("src"))); },
    render: (c) => {
      const s = c.get("src"), out = s.trim() ? formatCss(s) : "";
      
      return <Dual ctx={c} copyText={out} src="src" placeholder=".box { color: red; }"
        toolbar={<MiniBtn onClick={() => c.action?.("minify")}>Minify</MiniBtn>}
        output={out} outText={out} copyLabel="Copy CSS" downloadExt="css"
        inMeta={`${s.length} characters`} outMeta={s.trim() ? "Formatted CSS" : ""} />;
    },
  },
  "css-minifier": {
    sample: (c) => c.set("src", "/* card */\n.card {\n  color: #5b4bff;\n  padding: 12px;\n}\n.card:hover { color: #14151a; }"),
    clear: (c) => { c.set("src", ""); c.set("out", ""); },
    render: (c) => {
      const s = c.get("src"), out = minify(s);
      
      return <Dual ctx={c} copyText={out} src="src" placeholder=".box { color: red; }" output={out} outText={out}
        copyLabel="Copy minified" downloadExt="css" inMeta={`${s.length} bytes`}
        outMeta={s ? `${out.length} bytes · ${Math.round((1 - out.length / s.length) * 100)}% saved` : ""} />;
    },
  },
  "js-minifier": {
    sample: (c) => c.set("src", '// greet\nfunction greet(name) {\n  const text = "Hello " + name;\n  return text;\n}\nconsole.log(greet("Toolpika"));'),
    clear: (c) => { c.set("src", ""); c.set("out", ""); },
    action: (c, a) => { if (a === "minify") c.set("src", minify(c.get("src"))); },
    render: (c) => {
      const s = c.get("src"), out = minify(s);
      
      return <Dual ctx={c} copyText={out} src="src" placeholder="const x = 1;"
        toolbar={<MiniBtn onClick={() => c.action?.("minify")}>Minify</MiniBtn>}
        output={out} outText={out} copyLabel="Copy minified" downloadExt="js"
        inMeta={`${s.length} bytes`}
        outMeta={s ? `${out.length} bytes · ${Math.round((1 - out.length / s.length) * 100)}% saved` : ""} />;
    },
  },
  "sql-formatter": {
    sample: (c) => c.set("src", 'select id, name, email from users where active = 1 and role = "admin" order by name limit 20'),
    clear: (c) => { c.set("src", ""); c.set("out", ""); },
    action: (c, a) => { if (a === "minify") c.set("src", minify(c.get("src"))); },
    render: (c) => {
      const s = c.get("src"), out = s.trim() ? formatSql(s) : "";
      
      return <Dual ctx={c} copyText={out} src="src" placeholder="select id, name from users where active = 1"
        toolbar={<MiniBtn onClick={() => c.action?.("minify")}>Minify</MiniBtn>}
        output={out} outText={out} copyLabel="Copy SQL" downloadExt="sql"
        inMeta={`${s.length} characters`} outMeta={s.trim() ? "Keywords uppercased, clauses on new lines" : ""} />;
    },
  },
  "json-to-typescript": {
    sample: (c) => { c.set("root", "User"); c.set("src", '{"id":1,"name":"Toolpika","active":true,"tags":["code","converter"]}'); },
    clear: (c) => { c.set("src", ""); c.set("out", ""); },
    render: (c) => {
      const s = c.get("src");
      let out = "", meta = "";
      if (s.trim()) {
        try { out = jsonToTs(JSON.parse(s), c.get("root") || "Root"); meta = "Interface generated"; }
        catch { meta = "Invalid JSON"; }
      }
      
      return <Dual ctx={c} copyText={out} src="src" placeholder='{"id":1,"name":"Toolpika"}'
        toolbar={<Group label="Root name"><input className="tp-code-input short" value={c.get("root")} onChange={(e) => c.set("root", e.target.value)} /></Group>}
        output={out} outText={out} copyLabel="Copy TypeScript" downloadExt="ts"
        inMeta={`${s.length} characters`} outMeta={meta} />;
    },
  },
  "svg-optimizer": {
    sample: (c) => c.set("src", '<!-- icon -->\n<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24">\n  <title>Icon</title>\n  <circle cx="12" cy="12" r="10" fill="#5b4bff"/>\n</svg>'),
    clear: (c) => { c.set("src", ""); c.set("out", ""); },
    render: (c) => {
      let s = c.get("src");
      if (c.chk("comments")) s = s.replace(/<!--[\s\S]*?-->/g, "");
      if (c.chk("meta")) s = s.replace(/<(title|desc|metadata)[\s\S]*?<\/\1>/g, "");
      const out = s.replace(/>\s+</g, "><").trim();
      
      const src = c.get("src");
      return <Dual ctx={c} copyText={out} src="src" placeholder='<svg xmlns="http://www.w3.org/2000/svg">...</svg>'
        toolbar={<><Check name="comments" label="Remove comments" ctx={c} /><Check name="meta" label="Remove metadata" ctx={c} /></>}
        output={out} outText={out} copyLabel="Copy SVG" downloadExt="svg"
        inMeta={`${src.length} bytes`}
        outMeta={out ? `${out.length} bytes · ${Math.round((1 - out.length / src.length) * 100)}% saved` : ""} />;
    },
  },
  "robots-txt-generator": {
    sample: (c) => { c.set("agent", "*"); c.set("sitemap", "https://example.com/sitemap.xml"); c.set("src", "Disallow: /admin\nDisallow: /private\nAllow: /public"); },
    clear: (c) => { c.set("src", ""); c.set("out", ""); },
    render: (c) => {
      const lines = ["User-agent: " + c.get("agent")];
      c.get("src").split("\n").filter((x) => x.trim()).forEach((x) => lines.push(x.trim()));
      if (c.get("sitemap").trim()) lines.push("Sitemap: " + c.get("sitemap").trim());
      const out = lines.join("\n");
      
      return <Dual ctx={c} copyText={out} src="src" placeholder="Disallow: /admin&#10;Allow: /public"
        toolbar={<><Group label="Default"><input className="tp-code-input short" value={c.get("agent")} onChange={(e) => c.set("agent", e.target.value)} /></Group><Divider />
          <Group label="Sitemap"><input className="tp-code-input wide" value={c.get("sitemap")} onChange={(e) => c.set("sitemap", e.target.value)} /></Group></>}
        output={out} outText={out} copyLabel="Copy" downloadExt="txt"
        inMeta={`${c.get("src").split("\n").filter(Boolean).length} rules`} outMeta={`${lines.length} lines`} />;
    },
  },
};

export default TOOLS;
