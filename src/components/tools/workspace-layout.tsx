"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ToolIcon } from "@/components/tools/tool-icon";
import { ToolTrustBadges } from "@/components/tools/tool-trust-badges";
import { WishlistButton } from "@/components/tools/wishlist-button";

/**
 * Two-pane workspace used by the shared-layout tools. Visual language matches
 * the custom workspaces: compact header, clear divider, quiet assurance ribbon.
 */
export function WorkspaceLayout({
  slug,
  title,
  icon = "Wrench",
  statusRight,
  onReset,
  onSample,
  input,
  output,
}: {
  slug: string;
  title: string;
  icon?: string;
  statusRight?: string;
  onReset: () => void;
  onSample?: () => void;
  input: React.ReactNode;
  output: React.ReactNode;
}) {
  const t = useTranslations("tools");
  void statusRight;

  return (
    <div className="tp-workspace">
      <div className="tp-workspace-bar">
        <div className="tp-tool-identity">
          <span className="tp-tool-mark" aria-hidden="true">
            <ToolIcon name={icon} />
          </span>
          <span className="tp-tool-name">{title}</span>
        </div>
        <div className="tp-workspace-bar-actions ml-auto">
          <WishlistButton slug={slug} title={title} />
          {onSample ? (
            <Button type="button" size="sm" onClick={onSample}>
              {t("trySample")}
            </Button>
          ) : null}
          <Button type="button" variant="ghost" size="sm" onClick={onReset}>
            {t("reset")}
          </Button>
        </div>
      </div>

      <section className="tp-workspace-pane tp-workspace-input">{input}</section>

      <section className="tp-workspace-pane tp-workspace-output">{output}</section>

      <div className="tp-workspace-ribbon">
        <ToolTrustBadges />
      </div>
    </div>
  );
}
