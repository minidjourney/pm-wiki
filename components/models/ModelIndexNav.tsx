import Link from "next/link";
import type { IndexLocale } from "@/lib/model-index";
import { MODEL_CATEGORIES } from "@/lib/model-index";
import { CATEGORY_LABELS } from "@/lib/locale";

/**
 * Link row to the model index pages (all models + one page per category).
 * prefetch={false}: these pages list 1,000+ models, so prefetching them on every
 * page view would download a large payload nobody asked for.
 */
export function ModelIndexNav({ locale, className = "" }: { locale: IndexLocale; className?: string }) {
  const prefix = locale === "en" ? "/en" : "";
  const labels = CATEGORY_LABELS[locale];
  return (
    <nav aria-label={locale === "en" ? "Browse all models" : "전체 모델 모아보기"} className={className}>
      {/* A visible label: the model grid's own filter chips (same category words) sit right below. */}
      <p className="mb-2 text-sm font-semibold text-foreground">
        {locale === "en" ? "Browse every model by type" : "종류별 전체 모델 모아보기"}
      </p>
      <ul className="flex flex-wrap items-center gap-2 text-sm">
        <li>
          <Link
            href={`${prefix}/models`}
            prefetch={false}
            className="inline-flex min-h-11 items-center rounded-full bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700"
          >
            {locale === "en" ? "All models" : "전체 모델 보기"}
          </Link>
        </li>
        {MODEL_CATEGORIES.map((category) => (
          <li key={category}>
            <Link
              href={`${prefix}/categories/${category}`}
              prefetch={false}
              className="inline-flex min-h-11 items-center rounded-full border border-slate-200 bg-white px-4 text-foreground hover:border-blue-300 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900"
            >
              {labels[category] ?? category}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
