"use client";

import Link from "next/link";
import { useState, useEffect, Suspense } from "react";
import { Menu, Search, Scale } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { usePathname } from "next/navigation";
import { SearchModal } from "./SearchModal";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useCompareStore, MAX_COMPARE_COUNT } from "@/store/useCompareStore";
import { getLocaleFromPath, localePath } from "@/lib/locale";
import { uiCopy } from "@/lib/ui-copy";
import { isCurrentNav, siteNav } from "@/lib/site-nav";

export function Header() {
  const [isOpen, setIsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname() ?? "/";
  const locale = getLocaleFromPath(pathname);
  const compareCount = useCompareStore((s) => s.items.length);
  const t = uiCopy(locale);
  const homeHref = localePath("/", locale);
  // Section links (hub pages). The bar shows them on wide screens, the slide-out menu on narrow ones.
  const nav = siteNav(locale);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const compareIcon = (
    <>
      <Scale className="size-5" />
      {compareCount > 0 ? (
        <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold leading-none text-white">
          {compareCount}
        </span>
      ) : null}
      <span className="sr-only">
        {t.compareTray(compareCount, MAX_COMPARE_COUNT)}
      </span>
    </>
  );

  return (
    <>
      <header
        className="sticky top-0 z-50 border-b border-slate-200 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-3">
          <Link
            href={homeHref}
            prefetch={false}
            className="inline-flex min-h-11 shrink-0 items-center text-lg font-bold text-blue-600 transition-colors hover:text-blue-700 sm:text-xl dark:text-blue-400 dark:hover:text-blue-300"
          >
            {t.siteName}
          </Link>

          {/* prefetch={false}: the hub pages list hundreds of models; do not download them on every page view. */}
          {nav.length > 0 && (
            <nav aria-label={locale === "en" ? "Main" : "주 메뉴"} className="hidden min-w-0 flex-1 lg:block">
              <ul className="flex items-center gap-1 pl-4 text-sm">
                {nav.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={false}
                      aria-current={isCurrentNav(item, pathname) ? "page" : undefined}
                      className={
                        isCurrentNav(item, pathname)
                          ? "inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-2.5 font-semibold text-blue-700 dark:text-blue-400"
                          : "inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-2.5 font-medium text-foreground transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                      }
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <div className="flex items-center gap-0.5 sm:gap-2">
            {/* The placeholder holds the exact box of the control that replaces it: 44px high on a
                phone, and from sm up the three-language control (44px links + 2px padding + 1px
                border on each side = 50px high, about 242px wide). A smaller box made the header
                grow by 6px when the control arrived, moving the whole page down on every load. */}
            <Suspense fallback={<div className="inline-flex h-11 min-w-[4.5rem] rounded-lg border border-slate-200 dark:border-slate-700 sm:h-[3.125rem] sm:min-w-[15.125rem]" aria-hidden />}>
              <LanguageSwitcher />
            </Suspense>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-slate-100 hover:text-foreground dark:hover:bg-slate-800"
              aria-label={t.searchAria}
            >
              <Search className="size-5" />
            </button>

            {compareCount >= 2 ? (
              <Link
                href={locale === "en" ? "/en/compare" : "/compare"}
                className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-slate-100 hover:text-foreground dark:hover:bg-slate-800"
                aria-label={t.compareTitle}
              >
                {compareIcon}
              </Link>
            ) : (
              <span
                className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground"
                title={t.compareEmptyHint}
              >
                {compareIcon}
              </span>
            )}

            <Sheet open={isOpen} onOpenChange={setIsOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-slate-100 hover:text-foreground dark:hover:bg-slate-800 lg:hidden"
                  aria-label={t.openMenu}
                >
                  <Menu className="size-5" />
                </button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[280px] sm:w-[320px]">
                <SheetHeader>
                  <SheetTitle className="text-left">{t.menu}</SheetTitle>
                </SheetHeader>
                <nav className="mt-6 flex flex-col gap-1">
                  <Link
                    href={homeHref}
                    prefetch={false}
                    onClick={() => setIsOpen(false)}
                    className="flex min-h-11 items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {t.home}
                  </Link>
                  {nav.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={false}
                      onClick={() => setIsOpen(false)}
                      aria-current={isCurrentNav(item, pathname) ? "page" : undefined}
                      className="flex min-h-11 items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
                <div className="mt-8 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <Suspense fallback={null}>
                    <LanguageSwitcher variant="menu" />
                  </Suspense>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>
      <SearchModal open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
