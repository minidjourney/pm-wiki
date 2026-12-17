"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { PmCategory } from "@/types/database";
import type { HomeTotals, ModelCardData } from "@/lib/home-payload";
import { SearchParamsSync } from "@/components/layout/SearchParamsSync";
import { CategoryFilter } from "./CategoryFilter";
import { ModelCard } from "./ModelCard";
import { getLocaleFromPath } from "@/lib/locale";
import { uiCopy } from "@/lib/ui-copy";

const PAGE_SIZE = 24;

const VALID_CATEGORIES: PmCategory[] = [
  "kickboard",
  "ebike",
  "scooter",
  "unicycle",
];

function parseCategory(
  value: string | null
): "all" | PmCategory {
  if (value && VALID_CATEGORIES.includes(value as PmCategory)) {
    return value as PmCategory;
  }
  return "all";
}

/** The whole grid as card data (app/catalog.json/route.ts), fetched once per page view on demand. */
const CATALOG_URL = "/catalog.json";
let catalogRequest: Promise<ModelCardData[]> | null = null;

function fetchCatalog(): Promise<ModelCardData[]> {
  if (!catalogRequest) {
    catalogRequest = fetch(CATALOG_URL, { headers: { accept: "application/json" } })
      .then(async (response) => {
        if (!response.ok) throw new Error(`catalog ${response.status}`);
        const data: unknown = await response.json();
        if (!Array.isArray(data) || data.some((row) => !row || typeof row.id !== "string" || typeof row.slug !== "string")) {
          throw new Error("catalog shape");
        }
        return data as ModelCardData[];
      })
      .catch((error) => {
        // A failed read is not remembered: the next press tries again.
        catalogRequest = null;
        throw error;
      });
  }
  return catalogRequest;
}

interface ModelGridProps {
  /** The first page of every filter, in grid order (lib/home-payload.ts initialGrid). */
  models: ModelCardData[];
  /** How many models each filter has in total. */
  totals: HomeTotals;
}

export function ModelGrid({ models, totals }: ModelGridProps) {
  const [queryString, setQueryString] = useState("");
  const searchParams = new URLSearchParams(queryString);
  const router = useRouter();
  const pathname = usePathname();
  const locale = getLocaleFromPath(pathname ?? "/");
  const t = uiCopy(locale);

  const selectedCategory = parseCategory(searchParams.get("category"));
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  // The page ships one screen per filter; the complete list arrives with the first "더 보기".
  const [full, setFull] = useState<ModelCardData[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    setFailed(false);
  }, [selectedCategory]);

  const setSelectedCategory = (category: "all" | PmCategory) => {
    const params = new URLSearchParams(searchParams.toString());
    if (category === "all") {
      params.delete("category");
    } else {
      params.set("category", category);
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const source = full ?? models;
  const filteredModels = useMemo(() => {
    if (selectedCategory === "all") return source;
    return source.filter((m) => m.category === selectedCategory);
  }, [source, selectedCategory]);

  // Until the complete list is here, the total comes from the server, and a filter shows its
  // first page only: the page carries the first page of every filter, so under "all" the cards
  // past the first page are other filters' first pages, not the next models in order.
  const total = full ? filteredModels.length : Math.max(totals[selectedCategory] ?? 0, Math.min(filteredModels.length, PAGE_SIZE));
  const visibleModels = filteredModels.slice(0, full ? visibleCount : PAGE_SIZE);
  const hasMore = visibleModels.length < total;
  const remaining = total - visibleModels.length;

  const showMore = async () => {
    if (loading) return;
    const next = visibleCount + PAGE_SIZE;
    if (!full) {
      setLoading(true);
      setFailed(false);
      try {
        setFull(await fetchCatalog());
      } catch {
        setFailed(true);
        return;
      } finally {
        setLoading(false);
      }
    }
    setVisibleCount(next);
  };

  const listHref = locale === "en" ? "/en/models" : "/models";

  return (
    <div className="space-y-5 sm:space-y-6">
      <Suspense fallback={null}>
        <SearchParamsSync onChange={setQueryString} />
      </Suspense>
      <CategoryFilter
        selected={selectedCategory}
        onSelect={setSelectedCategory}
        locale={locale}
      />
      {filteredModels.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {visibleModels.map((model) => (
              <ModelCard key={model.id} model={model} />
            ))}
          </div>
          {hasMore && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <p className="text-sm text-muted-foreground">
                {t.showing(visibleModels.length, total)}
              </p>
              <button
                type="button"
                onClick={showMore}
                disabled={loading}
                aria-busy={loading}
                className="min-h-11 min-w-[8rem] rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90 active:scale-95 disabled:opacity-60"
              >
                {loading ? t.searchLoading : t.loadMore(remaining)}
              </button>
              {failed && (
                <p role="alert" className="text-center text-sm text-muted-foreground">
                  {locale === "en" ? "Could not load more models. Try again, or browse " : "목록을 더 불러오지 못했습니다. 다시 눌러 보거나 "}
                  <a className="font-medium underline" href={listHref}>
                    {locale === "en" ? "the full model list" : "전체 모델 목록"}
                  </a>
                  {locale === "en" ? "." : "에서 찾아보세요."}
                </p>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="rounded-xl border border-slate-100 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-muted-foreground">
            {t.emptyCategory}
          </p>
        </div>
      )}
    </div>
  );
}
