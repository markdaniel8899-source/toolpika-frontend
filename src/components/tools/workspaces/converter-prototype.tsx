"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { ToolIcon } from "@/components/tools/tool-icon";
import { ShareLinkButton } from "@/components/tools/share-link-button";
import { WishlistButton } from "@/components/tools/wishlist-button";
import { getTool } from "@/lib/tools/registry";
import TOOLS_A from "./converter-tools-a";
import TOOLS_B from "./converter-tools-b";
import TOOLS_C from "./converter-tools-c";
import type { Ctx } from "./converter-ui";

const ALL = { ...TOOLS_A, ...TOOLS_B, ...TOOLS_C };

export default function ConverterPrototype({ slug }: { slug: string }) {
  const [v, setV] = useState<Record<string, string>>({});
  const [opts, setOpts] = useState<Record<string, string>>({});
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);
  void tick;

  const set = (k: string, val: string) => setV((prev) => (prev[k] === val ? prev : { ...prev, [k]: val }));
  const setOpt = (k: string, val: string) => setOpts((prev) => (prev[k] === val ? prev : { ...prev, [k]: val }));
  const setChk = (k: string, val: boolean) => setChecks((prev) => (prev[k] === val ? prev : { ...prev, [k]: val }));
  const side = (opts["__side"] as "a" | "b") || "a";
  const copy = (text: string) => { if (text) navigator.clipboard.writeText(text).catch(() => undefined); };

  const ctx: Ctx = {
    v, opts, checks, side,
    get: (k) => k === "clock"
      ? (opts.paused === "1" ? v.clockFrozen || "" : String(Math.floor(Date.now() / 1000)))
      : (v[k] ?? ""),
    set, setOpt, setChk,
    opt: (k, fallback) => opts[k] ?? fallback ?? "",
    chk: (k) => Boolean(checks[k]),
    setSide: (s) => setOpt("__side", s),
    copy,
  };

  useEffect(() => {
    const initial = ALL[slug];
    if (initial) initial.sample(ctx);
    // Seed each workspace once when the tool changes; state updates below are
    // driven by the user afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const def = ALL[slug];
  if (!def) return null;
  const tool = getTool(slug);
  const title = tool?.title ?? slug;
  const icon = tool?.icon ?? "Wrench";

  return (
    <div className="tp-conv">
      <div className="tp-conv-bar">
        <span className="tp-conv-mark" aria-hidden="true"><ToolIcon name={icon} /></span>
        <div className="tp-conv-actions">
          <WishlistButton slug={slug} title={title} />
          <ShareLinkButton />
          <button type="button" className="tp-conv-sample" onClick={() => def.sample(ctx)}>Try Sample</button>
          <button type="button" className="tp-conv-clear" onClick={() => def.clear(ctx)}>Clear</button>
        </div>
      </div>
      {def.render(ctx)}
      <div className="tp-conv-ribbon">
        <span>Converted locally in your browser - zero server uploads</span>
        <ShieldCheck className="tp-conv-shield" aria-hidden="true" />
      </div>
    </div>
  );
}
