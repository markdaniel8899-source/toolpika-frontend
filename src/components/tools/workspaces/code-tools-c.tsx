"use client";

import { Field, Group, MiniBtn, Seg } from "./code-ui";
import { num } from "./code-utils";
import ColorPicker from "./color-picker";
import type { ToolDef } from "./code-tools-a";

const TOOLS: Record<string, ToolDef> = {
  "css-shadow-generator": {
    sample: (c) => { c.set("layers", "1"); c.set("x", "0"); c.set("y", "8"); c.set("blur", "24"); c.set("spread", "0"); c.set("color", "#5b4bff"); },
    clear: (c) => { ["x", "y", "blur", "spread"].forEach((k) => c.set(k, "")); c.set("out", ""); },
    render: (c) => {
      const n = Math.max(1, Math.min(4, num(c.get("layers")) || 1)), a: string[] = [];
      for (let i = 0; i < n; i++) a.push(`${c.get("x")}px ${(Number(c.get("y")) || 0) + (i + 1) * 4}px ${(Number(c.get("blur")) || 0) + (i + 1) * 6}px ${c.get("spread")}px ${c.get("color")}`);
      const css = a.join(", "); const output = `box-shadow: ${css};`;
      return (
        <div className="tp-code-build">
          <div className="tp-code-build-pane"><div className="tp-code-section-head"><h4>Shadow layers</h4></div>
            <Field label="Layers" name="layers" ctx={c} type="number" />
            <div className="tp-code-row"><Field label="Offset X" name="x" ctx={c} type="number" /><Field label="Offset Y" name="y" ctx={c} type="number" /><Field label="Blur" name="blur" ctx={c} type="number" /><Field label="Spread" name="spread" ctx={c} type="number" /></div>
            <div className="tp-code-field">
              <span className="tp-code-label">Color</span>
              <ColorPicker
                value={c.get("color") || "#5b4bff"}
                onChange={(value) => c.set("color", value)}
              />
            </div>
          </div>
          <div className="tp-code-build-pane out"><div className="tp-code-section-head"><h4>Preview</h4><MiniBtn onClick={() => c.copy(output)}>Copy CSS</MiniBtn></div>
            <div className="tp-code-stage"><div className="tp-code-stage-card" style={{ boxShadow: css }}>Preview</div></div>
            <div className="tp-code-view short" data-f="out">{output}</div>
            <div className="tp-code-foot">{n} layer{n > 1 ? "s" : ""}</div></div>
        </div>
      );
    },
  },
  "css-gradient-generator": {
    sample: (c) => { c.set("stops", JSON.stringify([{ id: "s0", c: "#5b4bff", p: 0 }, { id: "s1", c: "#efedff", p: 100 }])); c.set("active", "s0"); c.set("angle", "135"); },
    clear: (c) => { c.set("stops", ""); c.set("active", ""); c.set("angle", ""); },
    render: (c) => {
      const fallback = [{ id: "s0", c: "#5b4bff", p: 0 }, { id: "s1", c: "#efedff", p: 100 }];
      let stops: Array<{ id: string; c: string; p: number }> = fallback;
      try { const parsed = JSON.parse(c.get("stops")); if (Array.isArray(parsed) && parsed.length >= 2) stops = parsed; } catch { /* keep fallback */ }
      const activeId = c.get("active") || stops[0].id;
      const active = stops.find((s) => s.id === activeId) || stops[0];
      const type = c.opt("type", "linear");
      const sorted = [...stops].sort((a, b) => a.p - b.p);
      const list = sorted.map((s) => `${s.c} ${Math.round(s.p)}%`).join(", ");
      const css = type === "radial" ? `radial-gradient(circle, ${list})` : `linear-gradient(${c.get("angle") || "135"}deg, ${list})`;
      const output = `background: ${css};`;
      const save = (next: typeof stops) => c.set("stops", JSON.stringify(next));
      const position = (e: React.PointerEvent<HTMLElement> | React.MouseEvent<HTMLElement>) => {
        const bar = e.currentTarget.parentElement;
        if (!bar) return 0;
        const r = bar.getBoundingClientRect();
        return Math.max(0, Math.min(100, Math.round(((e.clientX - r.left) / r.width) * 100)));
      };
      return (
        <div className="tp-code-build">
          <div className="tp-code-build-pane">
            <div className="tp-code-section-head"><h4>Gradient</h4></div>
            <Group label="Type"><Seg group="type" items={[["linear", "Linear"], ["radial", "Radial"]]} ctx={c} /></Group>
            {type === "linear" ? <Field label="Angle" name="angle" ctx={c} type="number" /> : null}
            <div className="tp-code-section-gap"><div className="tp-code-section-head"><h4>Color stops</h4><MiniBtn onClick={() => { const id = `s${Date.now()}`; save([...stops, { id, c: "#ffffff", p: 50 }]); c.set("active", id); }}>Add stop</MiniBtn></div></div>
            <div className="tp-code-grad-bar" style={{ background: css }}
              onClick={(e) => { const id = `s${Date.now()}`; save([...stops, { id, c: "#ffffff", p: position(e) }]); c.set("active", id); }}>
              {stops.map((s) => (
                <button key={s.id} type="button" className={`tp-code-grad-stop${s.id === activeId ? " is-active" : ""}`}
                  style={{ left: `${s.p}%`, background: s.c }} aria-label={`Color stop at ${s.p}%`}
                  onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); c.set("active", s.id); e.stopPropagation(); }}
                  onPointerMove={(e) => { if (!e.buttons) return; const p = position(e); save(stops.map((x) => (x.id === s.id ? { ...x, p } : x))); }}
                  onClick={(e) => { e.stopPropagation(); c.set("active", s.id); }} />
              ))}
            </div>
            <div className="tp-code-grad-ctrl">
              <ColorPicker
                value={active.c}
                onChange={(value) => save(stops.map((x) => (x.id === active.id ? { ...x, c: value.toUpperCase() } : x)))}
              />
              <input type="number" min="0" max="100" value={Math.round(active.p)} aria-label="Selected stop position"
                onChange={(e) => save(stops.map((x) => (x.id === active.id ? { ...x, p: Math.max(0, Math.min(100, Number(e.target.value) || 0)) } : x)))} />
              <MiniBtn onClick={() => { if (stops.length > 2) { save(stops.filter((x) => x.id !== active.id)); c.set("active", stops[0].id); } }}>Delete stop</MiniBtn>
            </div>
            <p className="tp-code-hint">Click the bar to add a stop. Drag a point to move it.</p>
          </div>
          <div className="tp-code-build-pane out">
            <div className="tp-code-section-head"><h4>Preview &amp; CSS</h4><MiniBtn onClick={() => c.copy(output)}>Copy CSS</MiniBtn></div>
            <div className="tp-code-gradient" style={{ background: css }} />
            <div className="tp-code-view short" data-f="out">{output}</div>
            <div className="tp-code-foot">{stops.length} stops</div>
          </div>
        </div>
      );
    },
  },

};

export default TOOLS;
