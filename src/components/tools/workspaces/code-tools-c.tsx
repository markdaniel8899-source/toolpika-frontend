"use client";

import { Field, Group, MiniBtn, Seg } from "./code-ui";
import { num } from "./code-utils";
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
            <Field label="Color" name="color" ctx={c} type="color" />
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
    sample: (c) => { c.set("c1", "#5b4bff"); c.set("c2", "#efedff"); c.set("angle", "135"); c.set("stop", "50"); },
    clear: (c) => { ["c1", "c2", "angle", "stop"].forEach((k) => c.set(k, "")); c.set("out", ""); },
    render: (c) => {
      const type = c.opt("type", "linear");
      const css = type === "radial"
        ? `radial-gradient(circle, ${c.get("c1")} 0%, ${c.get("c2")} ${c.get("stop")}%)`
        : `linear-gradient(${c.get("angle")}deg, ${c.get("c1")} 0%, ${c.get("c2")} ${c.get("stop")}%)`;
      const output = `background: ${css};`;
      return (
        <div className="tp-code-build">
          <div className="tp-code-build-pane"><div className="tp-code-section-head"><h4>Gradient</h4></div>
            <Group label="Type"><Seg group="type" items={[["linear", "Linear"], ["radial", "Radial"]]} ctx={c} /></Group>
            <div className="tp-code-row"><Field label="Color 1" name="c1" ctx={c} type="color" /><Field label="Color 2" name="c2" ctx={c} type="color" /></div>
            <Field label="Angle" name="angle" ctx={c} type="number" /><Field label="Stop %" name="stop" ctx={c} type="number" />
          </div>
          <div className="tp-code-build-pane out"><div className="tp-code-section-head"><h4>Preview</h4><MiniBtn onClick={() => c.copy(output)}>Copy CSS</MiniBtn></div>
            <div className="tp-code-gradient" style={{ background: css }} />
            <div className="tp-code-view short" data-f="out">{output}</div>
            <div className="tp-code-foot">{type} gradient</div></div>
        </div>
      );
    },
  },
};

export default TOOLS;
