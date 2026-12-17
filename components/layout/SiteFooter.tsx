"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CATEGORY_LABELS, getLocaleFromPath } from "@/lib/locale";
import { uiCopy } from "@/lib/ui-copy";
import { BLOG_LISTED } from "@/lib/search-scope";

// Same keys and order as MODEL_CATEGORIES in lib/model-index.ts (kept inline so this
// client component does not pull the server-side index code into the browser bundle).
const INDEX_CATEGORIES = ["kickboard", "ebike", "scooter", "unicycle"] as const;

export function SiteFooter() {
  const year = new Date().getFullYear();
  const locale = getLocaleFromPath(usePathname() ?? "/");
  const t = uiCopy(locale);
  const indexPrefix = locale === "en" ? "/en" : "";

  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      {locale !== "ja" && (
        // prefetch={false}: the index pages list 1,000+ models; do not download them on every page view.
        <nav
          aria-label={locale === "en" ? "All models" : "전체 모델"}
          className="mx-auto flex max-w-6xl flex-wrap gap-x-4 gap-y-1 px-4 pt-6 text-sm"
        >
          <Link
            href={`${indexPrefix}/models`}
            prefetch={false}
            className="inline-flex min-h-11 items-center font-medium text-foreground hover:underline"
          >
            {locale === "en" ? "All models" : "전체 모델 목록"}
          </Link>
          {INDEX_CATEGORIES.map((category) => (
            <Link
              key={category}
              href={`${indexPrefix}/categories/${category}`}
              prefetch={false}
              className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground"
            >
              {CATEGORY_LABELS[locale][category] ?? category}
            </Link>
          ))}
          {/* Brand pages exist in Korean only. */}
          {locale === "ko" && (
            <Link href="/brands" prefetch={false} className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground">
              브랜드별 모델
            </Link>
          )}
          <Link href={`${indexPrefix}/guides`} prefetch={false} className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground">
            {locale === "en" ? "Buying guides" : "구매 가이드"}
          </Link>
        </nav>
      )}
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>
          © {year} {t.siteName}. {t.footerTagline}
        </p>
        <nav className="flex flex-wrap gap-x-4 gap-y-1">
          {locale !== "ja" && <Link href={`${indexPrefix}/about`} prefetch={false} className="inline-flex min-h-11 items-center hover:text-foreground">{locale === "en" ? "About & data" : "소개·시세 기준"}</Link>}
          <Link href="/privacy" className="inline-flex min-h-11 items-center hover:text-foreground">
            {t.privacy}
          </Link>
          <Link href="/terms" className="inline-flex min-h-11 items-center hover:text-foreground">
            {t.terms}
          </Link>
          {/* No blog link while the blog is unlisted (lib/search-scope.ts BLOG_LISTED). */}
          {BLOG_LISTED && (
            <Link href="/blog" className="inline-flex min-h-11 items-center hover:text-foreground">
              {t.blog}
            </Link>
          )}
        </nav>
      </div>
    </footer>
  );
}
