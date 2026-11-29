"use client";

import { useTranslations } from "next-intl";
import { RotateCcw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Two-pane workspace used by every tool. Visual language matches the bespoke
 * Word Counter workspace: quiet header, compact pane labels, clear divider.
 */
export function WorkspaceLayout({
  title,
  subtitle,
  icon,
  onReset,
  onSample,
  statusRight,
  input,
  output,
}: {
  title: string;
  subtitle?: string;
  icon?: string;
  onReset: () => void;
  onSample?: () => void;
  statusRight?: string;
  input: React.ReactNode;
  output: React.ReactNode;
}) {
  const t = useTranslations("tools");
  // Status text is intentionally hidden: the workspace already shows errors
  // and results inline, so a separate badge only adds noise.
  void statusRight;
  void title;
  void subtitle;
  void icon;

  return (
    <div className="tp-workspace">
      <div className="tp-workspace-bar">
        <div className="tp-workspace-bar-actions ml-auto">
          {onSample ? (
            <Button type="button" size="sm" onClick={onSample}>
              {t("trySample")}
            </Button>
          ) : null}
          <Button type="button" variant="ghost" size="sm" onClick={onReset}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {t("reset")}
          </Button>
        </div>
      </div>

      <section className="tp-workspace-pane tp-workspace-input">{input}</section>

      <section className="tp-workspace-pane tp-workspace-output">{output}</section>

      <div className="tp-workspace-ribbon">
        <span className="tp-workspace-ribbon-note">
          <ShieldCheck className="h-[13px] w-[13px]" aria-hidden="true" />
          {t("privacyRibbon")}
        </span>
      </div>
    </div>
  );
}
