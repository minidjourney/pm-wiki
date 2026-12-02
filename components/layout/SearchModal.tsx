"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search, Trophy, Bike, Zap, Circle, CircleDot } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { loadSearchCatalog, selectSearchResults, type SearchModel } from "@/lib/catalog";
import { modelPath } from "@/lib/locale-routing";
import { cn } from "@/lib/utils";
import {
  CATEGORY_LABELS,
  displayModelName,
  displayManufacturer,
  getLocaleFromPath,
  shouldShowSubModel,
} from "@/lib/locale";
import { uiCopy } from "@/lib/ui-copy";

interface SearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function getCategoryIcon(category: string) {
  switch (category) {
    case "ebike":
      return <Bike className="size-4 shrink-0 text-slate-400" />;
    case "kickboard":
      return <Zap className="size-4 shrink-0 text-slate-400" />;
    case "scooter":
      return <Circle className="size-4 shrink-0 text-slate-400" />;
    case "unicycle":
      return <CircleDot className="size-4 shrink-0 text-slate-400" />;
    default:
      return <Search className="size-4 shrink-0 text-slate-400" />;
  }
}

// Reuse a successful read for five minutes and coalesce concurrent opens. Failures are not cached.
let cached: { rows: SearchModel[]; at: number } | null = null;
let inFlight: Promise<SearchModel[]> | null = null;
function getCatalog() {
  if (cached && Date.now() - cached.at < 300_000) return Promise.resolve(cached.rows);
  if (!inFlight) inFlight = loadSearchCatalog(createClient()).then(rows => {
    cached = { rows, at: Date.now() }; return rows;
  }).finally(() => { inFlight = null; });
  return inFlight;
}

export function SearchModal({ open, onOpenChange }: SearchModalProps) {
  const router = useRouter();
  const locale = getLocaleFromPath(usePathname() ?? "/");
  const t = uiCopy(locale);
  const [models, setModels] = useState<SearchModel[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [visibleCount, setVisibleCount] = useState(30);
  const matches = useMemo(() => selectSearchResults(models, query), [models, query]);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    setQuery(""); setVisibleCount(30); setModels([]); setFailed(false); setLoading(true);
    getCatalog().then(rows => { if(alive) setModels(rows); }, () => { if(alive) setFailed(true); })
      .finally(() => { if(alive) setLoading(false); });
    return () => { alive = false; };
  }, [open]);

  const handleSelect = (slug: string) => {
    onOpenChange(false);
    router.push(modelPath(slug, locale === "en" ? "en" : "ko"));
  };

  return (
    <CommandDialog
      open={open}
      shouldFilter={false}
      onOpenChange={onOpenChange}
      title={t.searchTitle}
      description={t.searchDescription}
      footer={matches.length>0 && <div className="flex items-center justify-between gap-2 border-t p-3 text-xs text-muted-foreground">
        <span role="status">{locale === "en" ? `Showing ${Math.min(visibleCount,matches.length)} of ${matches.length}` : `검색 결과 ${matches.length}개 중 ${Math.min(visibleCount,matches.length)}개`}</span>
        {visibleCount<matches.length && <button type="button" onClick={()=>setVisibleCount(n=>n+30)} className="min-h-11 rounded-md border px-3 font-medium text-foreground">{locale === "en" ? "Show more" : "더 보기"}</button>}
      </div>}
      className="max-w-2xl"
    >
      <CommandInput value={query} onValueChange={value => {setQuery(value);setVisibleCount(30);}} placeholder={t.searchPlaceholder} />
      <CommandList>
        <CommandEmpty>
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12">
              <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              <p className="text-sm text-muted-foreground">{t.searchLoading}</p>
            </div>
          ) : (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-foreground">{failed ? (locale === "en" ? "Could not load models" : "모델 목록을 불러오지 못했습니다") : t.searchEmpty}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {failed ? (locale === "en" ? "Close and reopen search to try again." : "검색창을 닫고 다시 열어 주세요.") : t.searchEmptyHint}
              </p>
            </div>
          )}
        </CommandEmpty>
        <CommandGroup heading={t.searchGroupModels}>
          {matches.slice(0, visibleCount).map((m) => (
            <CommandItem
              key={m.id}
              value={m.id}
              onSelect={() => handleSelect(m.slug)}
              className="min-h-11 cursor-pointer py-3"
            >
              <div className="flex w-full items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  {getCategoryIcon(m.category ?? "")}
                  <div className="flex min-w-0 flex-col">
                    <span className="line-clamp-2 break-words text-sm font-medium text-slate-900 dark:text-slate-100">
                      {displayModelName(m, locale)}
                      {shouldShowSubModel(displayModelName(m, locale), m.sub_model, [
                        m.model_name,
                        m.model_name_en,
                      ])
                        ? ` ${m.sub_model}`
                        : ""}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      {displayManufacturer(m.manufacturer, locale)}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {(m as { pm_score?: number }).pm_score != null && (
                    <span className="flex items-center gap-1 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                      <Trophy className="size-3" />
                      {t.scoreSuffix((m as { pm_score?: number }).pm_score!)}
                    </span>
                  )}
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[10px] font-medium",
                      "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                    )}
                  >
                    {(CATEGORY_LABELS[locale][m.category ?? ""] ?? m.category ?? "—")}
                  </span>
                </div>
              </div>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>

    </CommandDialog>
  );
}
