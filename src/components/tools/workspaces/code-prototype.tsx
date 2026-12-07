"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { ShieldCheck } from "lucide-react";
import { ToolIcon } from "@/components/tools/tool-icon";
import { ShareLinkButton } from "@/components/tools/share-link-button";
import { WishlistButton } from "@/components/tools/wishlist-button";
import { getTool } from "@/lib/tools/registry";
import TOOLS_A from "./code-tools-a";
import TOOLS_B from "./code-tools-b";
import TOOLS_C from "./code-tools-c";
import type { Ctx } from "./code-ui";

const ALL = { ...TOOLS_A, ...TOOLS_B, ...TOOLS_C };

export default function CodePrototype({ slug }: { slug: string }) {
  const [v, setV] = useState<Record<string, string>>({});
  const [opts, setOpts] = useState<Record<string, string>>({});
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const locale = useLocale();

  const set = (k: string, val: string) => setV((p) => (p[k] === val ? p : { ...p, [k]: val }));
  const setOpt = (k: string, val: string) => setOpts((p) => (p[k] === val ? p : { ...p, [k]: val }));
  const setChk = (k: string, val: boolean) => setChecks((p) => (p[k] === val ? p : { ...p, [k]: val }));
  const copy = (text: string) => { if (text) navigator.clipboard.writeText(text).catch(() => undefined); };

  const def = ALL[slug];
  const ctx: Ctx = {
    v, opts, checks, locale,
    get: (k) => v[k] ?? "",
    set, setOpt, setChk,
    opt: (k, fallback) => opts[k] ?? fallback ?? "",
    chk: (k) => Boolean(checks[k]),
    copy,
    action: (a, value) => def?.action?.(ctx, a, value),
  };

  if (!def) return null;
  const tool = getTool(slug);
  const title = tool?.title ?? slug;
  const icon = tool?.icon ?? "Code";

  return (
    <div className="tp-code">
      <div className="tp-code-bar">
        <span className="tp-code-mark" aria-hidden="true"><ToolIcon name={icon} /></span>
        <div className="tp-code-actions">
          <WishlistButton slug={slug} title={title} />
          <ShareLinkButton />
          <button type="button" className="tp-code-sample" onClick={() => def.sample(ctx)}>Try Sample</button>
          <button type="button" className="tp-code-clear" onClick={() => def.clear(ctx)}>Clear</button>
        </div>
      </div>
      {def.render(ctx)}
      <div className="tp-code-ribbon"><span>Processed locally in your browser - zero server uploads</span><ShieldCheck className="tp-code-shield" aria-hidden="true" /></div>
    </div>
  );
}
