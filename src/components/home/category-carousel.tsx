import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { ToolIcon } from "@/components/tools/tool-icon";

export interface CarouselCategory {
  slug: string;
  label: string;
  description: string;
  icon: string;
  countLabel: string;
}

/**
 * Endless category rail shown under the category section.
 *
 * This is deliberately a Server Component: it only renders links, so there is
 * no client boundary to hydrate (and no lazy client reference to crash on).
 * The first set is repeated once so the CSS translate loop is seamless, and
 * every category appended to the registry automatically joins the rail.
 */
export default function CategoryCardCarousel({
  items,
  label,
}: {
  items: CarouselCategory[];
  label: string;
}) {
  if (items.length === 0) return null;

  const loop = [...items, ...items];

  return (
    <div
      className="tp-category-carousel tp-category-carousel--cards"
      role="region"
      aria-label={label}
    >
      <div className="tp-category-carousel-track">
        {loop.map((item, index) => {
          const isClone = index >= items.length;
          return (
            <Link
              key={`${item.slug}-${index}`}
              href={`/category/${item.slug}`}
              className="tp-card tp-category-card tp-category-carousel-big-card"
              aria-hidden={isClone || undefined}
              tabIndex={isClone ? -1 : undefined}
            >
              <span className="tp-category-carousel-top">
                <span className="tp-icon-tile" aria-hidden="true">
                  <ToolIcon name={item.icon} className="tp-icon" />
                </span>
                <span className="tp-tool-arrow" aria-hidden="true">
                  <ArrowRight className="tp-icon" />
                </span>
              </span>
              <span className="tp-category-name">{item.label}</span>
              <span className="tp-category-desc">{item.description}</span>
              <span className="tp-category-count">{item.countLabel}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
