"use client";

import { Divider, Dual, Field, Group, MiniBtn, SectionHead, Seg, Toolbar } from "./code-ui";
import { esc } from "./code-utils";
import type { ToolDef } from "./code-tools-a";

const TOOLS: Record<string, ToolDef> = {
  "uuid-generator": {
    sample: (c) => { c.set("count", "5"); c.action?.("generate"); },
    clear: (c) => c.set("uuids", ""),
    action: (c, a) => {
      if (a !== "generate") return;
      const n = Math.max(1, Math.min(50, Number(c.get("count")) || 5)), arr: string[] = [];
      for (let i = 0; i < n; i++) {
        if (c.opt("version", "v4") === "v7") {
          const t = Date.now().toString(16).padStart(12, "0"), r = crypto.randomUUID().slice(13);
          arr.push(`${t.slice(0, 8)}-${t.slice(8)}-7${r.slice(1, 4)}-a${r.slice(5, 8)}-${r.slice(13)}`);
        } else arr.push(crypto.randomUUID());
      }
      c.set("uuids", arr.join("\n"));
    },
    render: (c) => {
      const list = c.get("uuids").split("\n").filter(Boolean);
      return (
        <>
          <Toolbar><Group label="Version"><Seg group="version" items={[["v4", "v4"], ["v7", "v7"]]} ctx={c} /></Group><Divider />
            <Group label="Count"><input className="tp-code-input short" type="number" min="1" max="50" value={c.get("count")} onChange={(e) => c.set("count", e.target.value)} /></Group>
            <MiniBtn primary onClick={() => c.action?.("generate")}>Generate</MiniBtn>
            <MiniBtn onClick={() => c.copy(c.get("uuids"))}>Copy all</MiniBtn></Toolbar>
          <div className="tp-code-section">
            <SectionHead title="Generated UUIDs" />
            <div className="tp-code-list">
              {list.length ? list.map((u) => (
                <div className="tp-code-row" key={u}><code>{u}</code><MiniBtn onClick={() => c.copy(u)}>Copy</MiniBtn></div>
              )) : <p className="tp-code-hint">Click Generate to create UUIDs.</p>}
            </div>
          </div>
        </>
      );
    },
  },
  "regex-tester": {
    sample: (c) => { c.set("pattern", "[a-z]+"); c.set("src", "Toolpika converts text locally. No uploads."); },
    clear: (c) => { c.set("pattern", ""); c.set("src", ""); c.set("out", ""); },
    render: (c) => {
      const p = c.get("pattern"), s = c.get("src");
      const flags = (["g", "i", "m", "s"] as const).filter((f) => c.chk(f)).join("");
      let out = "", meta = "";
      if (p && s) {
        try {
          const re = new RegExp(p, flags);
          let m: RegExpExecArray | null; const lines: string[] = []; let i = 0;
          while ((m = re.exec(s)) !== null && i < 50) {
            lines.push(`${m[0]}  @ ${m.index}${m[1] ? `  group: ${m[1]}` : ""}`);
            if (!flags.includes("g")) break;
            i++;
          }
          out = lines.join("\n") || "No matches";
          meta = `${lines.length} matches · flags: ${flags || "none"}`;
        } catch (e) { meta = e instanceof Error ? e.message : "Invalid pattern"; }
      }
      
      return (
        <>
          <Toolbar><Group label="Pattern"><input className="tp-code-input wide-pattern" value={p} placeholder="[a-z]+" onChange={(e) => c.set("pattern", e.target.value)} /></Group><Divider />
            <Group label="Flags"><div className="tp-code-pills">
              {(["g", "i", "m", "s"] as const).map((f) => (
                <button key={f} type="button" className={`tp-code-pill${c.chk(f) ? " is-on" : ""}`} aria-pressed={c.chk(f)}
                  onClick={() => c.setChk(f, !c.chk(f))}>{f}</button>
              ))}
            </div></Group></Toolbar>
          <Dual ctx={c} copyText={out} src="src" placeholder="Paste text to test..." output={out} outText={out}
            copyLabel="Copy" inMeta={`${s.length} characters`} outMeta={meta} />
        </>
      );
    },
  },
  "cron-expression-generator": {
    sample: (c) => { c.setOpt("when", "daily"); c.set("hour", "16"); c.set("minute", "0"); },
    clear: (c) => { ["hour", "minute", "dow", "dom", "min", "h", "mon"].forEach((k) => c.set(k, "")); },
    render: (c) => {
      const when = c.opt("when", "daily");
      const hour = c.get("hour") || "16", minute = c.get("minute") || "0";
      const dow = c.get("dow") || "1", dom = c.get("dom") || "1";
      const pad = (n: string) => n.padStart(2, "0");
      const hm = `${pad(hour)}:${pad(minute)}`;
      const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      let expr = "", sentence = "", next: Date[] = [];
      const now = new Date();
      if (when === "minute") { expr = "* * * * *"; sentence = "Every minute"; next = [1, 2, 3].map((m) => new Date(now.getTime() + m * 60000)); }
      else if (when === "hour") { expr = `${minute} * * * *`; sentence = `Every hour at minute ${pad(minute)}`; const d = new Date(now); d.setMinutes(Number(minute), 0, 0); if (d <= now) d.setHours(d.getHours() + 1); next = [0, 1, 2].map((i) => new Date(d.getTime() + i * 3600000)); }
      else if (when === "week") { expr = `${minute} ${hour} * * ${dow}`; sentence = `Every ${dayNames[Number(dow)] || "Monday"} at ${hm}`; const d = new Date(now); d.setHours(Number(hour), Number(minute), 0, 0); let i = 0; while (next.length < 3 && i < 40) { if (d.getDay() === Number(dow) && d > now) next.push(new Date(d)); d.setDate(d.getDate() + 1); i++; } }
      else if (when === "month") { expr = `${minute} ${hour} ${dom} * *`; sentence = `On day ${dom} of every month at ${hm}`; const d = new Date(now.getFullYear(), now.getMonth(), Number(dom), Number(hour), Number(minute)); let i = 0; while (next.length < 3 && i < 12) { if (d > now) next.push(new Date(d)); d.setMonth(d.getMonth() + 1); i++; } }
      else if (when === "custom") { expr = ["min", "h", "dom", "mon", "dow"].map((k) => c.get(k) || "*").join(" "); sentence = "Custom schedule - see the expression"; }
      else { expr = `${minute} ${hour} * * *`; sentence = `Every day at ${hm}`; const d = new Date(now); d.setHours(Number(hour), Number(minute), 0, 0); if (d <= now) d.setDate(d.getDate() + 1); next = [0, 1, 2].map((i) => new Date(d.getTime() + i * 86400000)); }
      const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
      const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));
      const fmtDate = (d: Date) => new Intl.DateTimeFormat("en", { weekday: "short", hour: "2-digit", minute: "2-digit" }).format(d);
      const fmtNext = (d: Date) => new Intl.DateTimeFormat("en", { weekday: "long", month: "short", day: "numeric" }).format(d);
      const SCHEDULES: Array<{ id: string; title: string; hint: string; icon: "timer" | "clock" | "calendar" | "calendar-days" | "calendar-check" | "sliders" }> = [
        { id: "minute", title: "Every minute", hint: "Runs 60 times an hour", icon: "timer" },
        { id: "hour", title: "Every hour", hint: "Runs once an hour on the hour", icon: "clock" },
        { id: "daily", title: "Every day", hint: "Runs once a day", icon: "calendar" },
        { id: "week", title: "Every week", hint: "Runs on one weekday", icon: "calendar-days" },
        { id: "month", title: "Every month", hint: "Runs on one day each month", icon: "calendar-check" },
        { id: "custom", title: "Custom", hint: "Write the five fields yourself", icon: "sliders" },
      ];
      const ICON_PATHS: Record<string, string> = {
        timer: "M10 2h4M12 14l3-3M12 6v6M4.5 6.5a8 8 0 1 0 15 0 8 8 0 0 0-15 0Z",
        clock: "M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Z",
        calendar: "M8 3v3M16 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z",
        "calendar-days": "M8 3v3M16 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM8 13h2M14 13h2M8 17h2",
        "calendar-check": "M8 3v3M16 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM9 15l2 2 4-4",
        sliders: "M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6",
      };
      const examples: Array<[string, string, string, string]> = [
        ["Every day at 4pm", "daily", "16", "0"],
        ["Every Monday at 9am", "week", "9", "0"],
        ["Every 15 minutes", "custom", "*", "0"],
      ];
      return (
        <div className="tp-code-build">
          <div className="tp-code-build-pane">
            <div className="tp-code-section-head"><h4>1. Pick a schedule</h4></div>
            <div className="tp-cron-cards">
              {SCHEDULES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`tp-cron-card${when === s.id ? " is-on" : ""}`}
                  aria-pressed={when === s.id}
                  onClick={() => c.setOpt("when", s.id)}
                >
                  <span className="tp-cron-card-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d={ICON_PATHS[s.icon]} />
                    </svg>
                  </span>
                  <span className="tp-cron-card-title">{s.title}</span>
                  <span className="tp-cron-card-hint">{s.hint}</span>
                </button>
              ))}
            </div>
            {(when === "daily" || when === "week" || when === "month") ? (
              <div className="tp-code-section-gap">
                <div className="tp-code-section-head"><h4>2. Set the time</h4></div>
                <div className="tp-cron-time">
                  <div className="tp-cron-time-field">
                    <label htmlFor="tp-cron-hour">Hour</label>
                    <select id="tp-cron-hour" value={hour} onChange={(e) => c.set("hour", e.target.value)}>
                      {hours.map((h) => <option key={h} value={h}>{h}:00</option>)}
                    </select>
                  </div>
                  <span className="tp-cron-time-sep" aria-hidden="true">:</span>
                  <div className="tp-cron-time-field">
                    <label htmlFor="tp-cron-minute">Minute</label>
                    <select id="tp-cron-minute" value={minute} onChange={(e) => c.set("minute", e.target.value)}>
                      {minutes.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                </div>
                {when === "week" ? (
                  <div className="tp-code-section-gap">
                    <div className="tp-code-section-head"><h4>3. Pick the weekday</h4></div>
                    <div className="tp-code-time">
                      <div className="tp-cron-time-field">
                        <label htmlFor="tp-cron-dow">Day of week</label>
                        <select id="tp-cron-dow" value={dow} onChange={(e) => c.set("dow", e.target.value)}>
                          {dayNames.map((d, i) => <option key={d} value={String(i)}>{d}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>
                ) : null}
                {when === "month" ? (
                  <div className="tp-code-section-gap">
                    <div className="tp-code-section-head"><h4>3. Pick the day of month</h4></div>
                    <Field label="Day of month" name="dom" ctx={c} type="number" />
                  </div>
                ) : null}
              </div>
            ) : null}
            {when === "hour" ? (
              <div className="tp-code-section-gap">
                <div className="tp-code-section-head"><h4>2. Set the minute</h4></div>
                <div className="tp-cron-time">
                  <div className="tp-cron-time-field">
                    <label htmlFor="tp-cron-minute-hour">Minute past the hour</label>
                    <select id="tp-cron-minute-hour" value={minute} onChange={(e) => c.set("minute", e.target.value)}>
                      {minutes.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            ) : null}
            {when === "custom" ? (
              <div className="tp-code-section-gap">
                <div className="tp-code-section-head"><h4>2. Edit the five cron fields</h4></div>
                <p className="tp-code-hint !mt-0">Minute, hour, day of month, month, weekday. Use * for every value.</p>
                <div className="tp-code-row five">
                  {[["min", "Minute"], ["h", "Hour"], ["dom", "Day"], ["mon", "Month"], ["dow", "Weekday"]].map(([k, l]) => <Field key={k} label={l} name={k} ctx={c} />)}
                </div>
              </div>
            ) : null}
            <div className="tp-code-section-gap">
              <div className="tp-code-section-head"><h4>Quick examples</h4></div>
              <div className="tp-code-pills">
                {examples.map(([label, w, h, m]) => (
                  <button key={label} type="button" className="tp-code-pill" onClick={() => { c.setOpt("when", w); c.set("hour", h); c.set("minute", m); }}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="tp-code-build-pane out">
            <div className="tp-code-section-head"><h4>What this means</h4></div>
            <div className="tp-cron-sentence">
              <span className="tp-cron-sentence-label">In plain English</span>
              <span className="tp-cron-sentence-text">{sentence}</span>
            </div>
            <div className="tp-code-section-gap">
              <div className="tp-code-section-head"><h4>Cron expression</h4><MiniBtn onClick={() => c.copy(expr)}>Copy</MiniBtn></div>
              <div className="tp-code-view short" data-f="out">{expr}</div>
            </div>
            {next.length ? (
              <div className="tp-code-section-gap">
                <div className="tp-code-section-head"><h4>Next 3 runs</h4></div>
                <div className="tp-cron-next">
                  {next.map((d, i) => (
                    <div className="tp-cron-next-item" key={i}>
                      <b>{fmtDate(d)}</b>
                      <span>{fmtNext(d)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            <p className="tp-code-hint">Pick a schedule and the expression updates instantly. You never have to remember the five-field syntax.</p>
          </div>
        </div>
      );
    },
  },
  "meta-tag-generator": {
    sample: (c) => {
      c.set("title", "Toolpika - Every tool you need");
      c.set("desc", "Fast, private browser tools that never upload your data.");
      c.set("keys", "tools,converter,formatter"); c.set("author", "Toolpika"); c.setChk("viewport", true);
    },
    clear: (c) => { ["title", "desc", "keys", "author"].forEach((k) => c.set(k, "")); c.set("out", ""); },
    render: (c) => {
      const l: string[] = [];
      if (c.get("title")) l.push(`<title>${esc(c.get("title"))}</title>`);
      if (c.get("desc")) l.push(`<meta name="description" content="${esc(c.get("desc"))}">`);
      if (c.get("keys")) l.push(`<meta name="keywords" content="${esc(c.get("keys"))}">`);
      if (c.get("author")) l.push(`<meta name="author" content="${esc(c.get("author"))}">`);
      if (c.chk("viewport")) l.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
      const out = l.join("\n");
      
      return (
        <div className="tp-code-build">
          <div className="tp-code-build-pane"><div className="tp-code-section-head"><h4>Page details</h4></div>
            <Field label="Title" name="title" ctx={c} /><Field label="Description" name="desc" ctx={c} />
            <Field label="Keywords" name="keys" ctx={c} /><Field label="Author" name="author" ctx={c} />
            <label className="tp-code-check"><input type="checkbox" checked={c.chk("viewport")} onChange={(e) => c.setChk("viewport", e.target.checked)} /> Include viewport</label>
          </div>
          <div className="tp-code-build-pane out"><div className="tp-code-section-head"><h4>Meta tags</h4><MiniBtn onClick={() => c.copy(out)}>Copy HTML</MiniBtn></div>
            <div className="tp-code-view">{out}</div><div className="tp-code-foot">{l.length} tags</div></div>
        </div>
      );
    },
  },
  "open-graph-generator": {
    sample: (c) => {
      c.set("title", "Toolpika"); c.set("desc", "Private tools that run in your browser.");
      c.set("url", "https://toolpika.site"); c.set("image", "https://toolpika.site/og.png"); c.set("type", "website");
    },
    clear: (c) => { ["title", "desc", "url", "image", "type"].forEach((k) => c.set(k, "")); c.set("out", ""); },
    render: (c) => {
      const map: Array<[string, string]> = [["og:title", "title"], ["og:description", "desc"], ["og:url", "url"], ["og:image", "image"], ["og:type", "type"]];
      const l = map.filter((x) => c.get(x[1])).map((x) => `<meta property="${x[0]}" content="${esc(c.get(x[1]))}">`);
      const out = l.join("\n"); 
      return (
        <div className="tp-code-build">
          <div className="tp-code-build-pane"><div className="tp-code-section-head"><h4>Share details</h4></div>
            {[["title", "Title"], ["desc", "Description"], ["url", "URL"], ["image", "Image URL"], ["type", "Type"]].map(([k, l]) => <Field key={k} label={l} name={k} ctx={c} />)}
          </div>
          <div className="tp-code-build-pane out"><div className="tp-code-section-head"><h4>OG tags</h4><MiniBtn onClick={() => c.copy(out)}>Copy HTML</MiniBtn></div>
            <div className="tp-code-view">{out}</div><div className="tp-code-foot">{l.length} tags</div></div>
        </div>
      );
    },
  },
  "url-parser": {
    sample: (c) => c.set("src", "https://example.com/products?id=42&sort=price&ref=newsletter#reviews"),
    clear: (c) => { c.set("src", ""); },
    render: (c) => {
      const raw = c.get("src").trim();
      const rows: Array<[string, string]> = [["protocol", "protocol"], ["host", "host"], ["pathname", "path"], ["search", "query"], ["hash", "hash"]];
      let values: Record<string, string> = { protocol: "-", host: "-", pathname: "-", search: "-", hash: "-" };
      let params: Array<[string, string]> = [];
      if (raw) {
        try {
          const u = new URL(raw);
          values = { protocol: u.protocol, host: u.host, pathname: u.pathname, search: u.search, hash: u.hash };
          params = Array.from(u.searchParams.entries());
        } catch { /* keep dashes */ }
      }
      return (
        <>
          <Toolbar><Group label="URL"><input className="tp-code-input url-input" value={c.get("src")} placeholder="https://example.com/path?q=value#hash" onChange={(e) => c.set("src", e.target.value)} /></Group></Toolbar>
          <div className="tp-code-section">
            <table className="tp-code-kv"><tbody>
              {rows.map(([k, l]) => <tr key={k}><th>{l}</th><td>{values[k]}</td></tr>)}
            </tbody></table>
            <div className="tp-code-section-gap"><SectionHead title="Query parameters" /></div>
            <div className="tp-code-pills">
              {params.length ? params.map(([k, v]) => <span className="tp-code-pill" key={k}><b>{k}</b> {v}</span>) : <span className="tp-code-pill">No query parameters</span>}
            </div>
          </div>
        </>
      );
    },
  },
};

export default TOOLS;
