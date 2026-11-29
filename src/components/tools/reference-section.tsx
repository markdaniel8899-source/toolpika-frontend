import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { REFERENCE_CONTENT } from "@/lib/tools/reference-content";
import { getToolsByCategory, toolTitleKey, type Tool } from "@/lib/tools/registry";

/**
 * Server-rendered reference block for answer engines. Everything here is
 * present in the initial HTML: no tabs, accordions or client-only fetches.
 */
export async function ReferenceSection({
  tool,
  related,
}: {
  tool: Tool;
  related: Tool[];
}) {
  const data = REFERENCE_CONTENT[tool.slug];
  if (!data) return null;

  const t = await getTranslations("tools");
  const sameCategory = (item: Tool) =>
    item.category === tool.category && item.slug !== tool.slug;
  const candidates = [
    ...related.filter(sameCategory),
    ...getToolsByCategory(tool.category).filter(sameCategory),
  ];
  const links = candidates.filter(
    (item, index) => candidates.findIndex((other) => other.slug === item.slug) === index,
  ).slice(0, 4);

  return (
    <section className="tp-reference" aria-labelledby="tp-reference-title">
      <div className="tp-reference-intro">
        <h2 id="tp-reference-title" className="tp-reference-title">{data.question}</h2>
        <p className="tp-reference-answer">{data.quickAnswer}</p>
      </div>

      <div className="tp-reference-evidence">
        {data.facts.kind === "formula" ? (
          <div className="tp-reference-formula">
            <div>
              <h3>Formula and standard</h3>
              <p><code>{data.facts.formula}</code></p>
            </div>
            <div>
              <h3>Worked example</h3>
              <p>{data.facts.example}</p>
            </div>
          </div>
        ) : (
          <div className="tp-reference-table-wrap">
            <table className="tp-reference-table">
              <thead>
                <tr>
                  {data.facts.head.map((cell) => <th key={cell} scope="col">{cell}</th>)}
                </tr>
              </thead>
              <tbody>
                {data.facts.rows.map((row, index) => (
                  <tr key={`${row[0]}-${index}`}>
                    {row.map((cell, cellIndex) => (
                      <td key={`${cell}-${cellIndex}`}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="tp-reference-qa">
        {data.faqs.map((item) => (
          <article key={item.question} className="tp-reference-qa-item">
            <h3>{item.question}</h3>
            <p>{item.answer}</p>
          </article>
        ))}
      </div>

      {links.length > 0 ? (
        <nav className="tp-reference-links" aria-label="Related tools">
          {links.map((item) => (
            <Link key={item.slug} href={`/tools/${item.slug}`} className="tp-reference-link">
              {t(toolTitleKey(item))}
              <span aria-hidden="true"> →</span>
            </Link>
          ))}
        </nav>
      ) : null}
    </section>
  );
}
