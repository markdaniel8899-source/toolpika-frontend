"use client";

import { ArrowRight, Heart } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useWishlist } from "@/hooks/use-wishlist";
import { PillCta } from "@/components/ui/pill-cta";
import {
  categoryKey,
  toolTitleKey,
  toolDescriptionKey,
  type Tool,
} from "@/lib/tools/registry";

export function WishlistClient({ tools }: { tools: Tool[] }) {
  const t = useTranslations("wishlist");
  const tTools = useTranslations("tools");
  const { wishlist, isLoaded, toggleWishlist } = useWishlist();

  const savedTools = wishlist
    .map((slug) => tools.find((tool) => tool.slug === slug))
    .filter((tool): tool is Tool => Boolean(tool));

  return (
    <main className="tp-container tp-page-hero">
      <div className="tp-page-title">
        <p className="tp-eyebrow">{t("label")}</p>
        <h1>{t("title")}</h1>
        <p>{t("savedTools")}</p>
      </div>

      {/* Nothing that depends on localStorage renders until it has been read. */}
      {isLoaded &&
        (savedTools.length === 0 ? (
          <div className="tp-wishlist-empty">
            <span className="tp-wishlist-empty-icon" aria-hidden="true">
              <Heart className="tp-icon" />
            </span>
            <p>{t("emptyPage")}</p>
            <PillCta href="/all-tools">{t("browseTools")}</PillCta>
          </div>
        ) : (
          <div className="tp-wishlist-grid">
            {savedTools.map((tool) => {
              const title = tTools(toolTitleKey(tool));
              return (
              <article className="tp-card tp-wishlist-item" key={tool.slug}>
                <div className="tp-tool-top">
                  <span className="tp-tool-cat">{tTools(categoryKey(tool.category))}</span>
                  <button
                    type="button"
                    className="tp-wish-remove"
                    onClick={() => toggleWishlist(tool.slug)}
                    aria-label={t("remove", { title })}
                    title={t("remove", { title })}
                  >
                    <Heart className="tp-icon" fill="currentColor" aria-hidden="true" />
                  </button>
                </div>
                <h3 className="tp-tool-title">{title}</h3>
                <p className="tp-tool-desc">{tTools(toolDescriptionKey(tool))}</p>
                <Link href={`/tools/${tool.slug}`} className="tp-text-link" style={{ marginTop: 18 }}>
                  {t("open", { title })}
                  <ArrowRight className="tp-icon" aria-hidden="true" />
                </Link>
              </article>
              );
            })}
          </div>
        ))}
    </main>
  );
}
