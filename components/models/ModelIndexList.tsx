import type { IndexLocale, ModelIndexGroup } from "@/lib/model-index";
import { modelPath } from "@/lib/locale-routing";

/**
 * Server-rendered model index: every model is a plain <a> link in the HTML.
 * No next/link here on purpose — a page with 1,000+ links must not prefetch
 * model pages as they scroll into view (each prefetch is a request that can
 * also regenerate a model page).
 */
/** Own keys only (a brand or slug such as "constructor" must not hit Object.prototype). */
function own(table: Record<string, string> | undefined, key: string): string | undefined {
  return table && Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
}
const brandHref = (links: Record<string, string> | undefined, brand: string) => own(links, brand.normalize("NFC").trim().toLowerCase());
const hint = (hints: Record<string, string> | undefined, slug: string) => own(hints, slug);

export function ModelIndexList({
  groups,
  locale,
  categoryHeadings = true,
  brandLinks,
  hints,
}: {
  groups: ModelIndexGroup[];
  locale: IndexLocale;
  /** false on a single-category page: the h1 already names the category, brands become h2. */
  categoryHeadings?: boolean;
  /** Brand heading (lower-cased) → brand page path. A heading without an entry stays plain text. */
  brandLinks?: Record<string, string>;
  /** Model slug → short text shown after its link (the used reference band on category pages). */
  hints?: Record<string, string>;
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
              <BrandHeading className="text-sm font-semibold text-foreground">
                {brandHref(brandLinks, brand.brand) ? (
                  <a href={brandHref(brandLinks, brand.brand)} className="inline-flex min-h-8 min-w-6 items-center hover:underline">
                    {brand.brand}
                  </a>
                ) : (
                  brand.brand
                )}
              </BrandHeading>
              <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {brand.models.map((model) => (
                  <li key={model.slug}>
                    <a
                      href={modelPath(model.slug, locale)}
                      className="inline-flex min-h-8 items-center text-blue-700 hover:underline dark:text-blue-400"
                    >
                      {model.name}
                    </a>
                    {hint(hints, model.slug) && (
                      <span className="ml-1.5 text-xs tabular-nums text-muted-foreground">{hint(hints, model.slug)}</span>
                    )}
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
