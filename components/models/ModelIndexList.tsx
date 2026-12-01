import type { IndexLocale, ModelIndexGroup } from "@/lib/model-index";
import { modelPath } from "@/lib/locale-routing";

/**
 * Server-rendered model index: every model is a plain <a> link in the HTML.
 * No next/link here on purpose — a page with 1,000+ links must not prefetch
 * model pages as they scroll into view (each prefetch is a request that can
 * also regenerate a model page).
 */
export function ModelIndexList({
  groups,
  locale,
  categoryHeadings = true,
}: {
  groups: ModelIndexGroup[];
  locale: IndexLocale;
  /** false on a single-category page: the h1 already names the category, brands become h2. */
  categoryHeadings?: boolean;
}) {
  const nf = locale === "en" ? "en-US" : "ko-KR";
  const prefix = locale === "en" ? "/en" : "";
  const BrandHeading = categoryHeadings ? "h3" : "h2";

  return (
    <>
      {groups.map((group) => (
        <section key={group.category} id={group.category} className="mt-8 scroll-mt-20">
          {categoryHeadings && (
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="text-lg font-semibold text-foreground">
                {group.label}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  ({locale === "en" ? group.count.toLocaleString(nf) : `${group.count.toLocaleString(nf)}개`})
                </span>
              </h2>
              {group.category !== "other" && (
                <a
                  href={`${prefix}/categories/${group.category}`}
                  className="inline-flex min-h-8 items-center text-sm text-blue-700 hover:underline dark:text-blue-400"
                >
                  {locale === "en" ? `${group.label} page →` : `${group.label}만 보기 →`}
                </a>
              )}
            </div>
          )}
          {group.brands.map((brand) => (
            <div key={brand.brand} className="mt-4">
              <BrandHeading className="text-sm font-semibold text-foreground">{brand.brand}</BrandHeading>
              <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {brand.models.map((model) => (
                  <li key={model.slug}>
                    <a
                      href={modelPath(model.slug, locale)}
                      className="inline-flex min-h-8 items-center text-blue-700 hover:underline dark:text-blue-400"
                    >
                      {model.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
