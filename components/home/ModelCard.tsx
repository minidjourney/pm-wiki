"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ModelCardData } from "@/lib/home-payload";
import { Gauge, Weight, Zap, GaugeCircle, Scale } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CATEGORY_LABELS,
  displayManufacturer,
  displayModelNameWithoutBrand,
  getLocaleFromPath,
  shouldShowSubModel,
} from "@/lib/locale";
import { Badge } from "@/components/ui/badge";
import { calculateValueScore } from "@/lib/pm-score";
import { useCompareStore, MAX_COMPARE_COUNT } from "@/store/useCompareStore";
import { uiCopy } from "@/lib/ui-copy";
import { validPriceBand, formatUsd as displayUsd } from "@/lib/seo";
import { modelPath } from "@/lib/locale-routing";

function formatPriceKrw(value: number | null) {
  if (value == null || value === 0) return "가격 정보 없음";
  if (value >= 10000) return `${(value / 10000).toFixed(0)}만 원`;
  return `${value.toLocaleString()}원`;
}

function formatUsd(n: number) {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

/** EN: researched USD only — never KRW / never FX. */
function enPriceBlock(model: ModelCardData): { label: string; value: string } {
  const min = model.used_price_min_usd;
  const max = model.used_price_max_usd;
  const hasUsed = validPriceBand(min, max) !== null;
  if (hasUsed) {
    return {
      label: "Used-price estimate",
      value: `${formatUsd(Number(min))}–${formatUsd(Number(max))}`,
    };
  }
  const orig = model.original_price_usd;
  if (orig != null && displayUsd(orig) !== null) {
    return { label: "MSRP", value: formatUsd(Number(orig)) };
  }
  return { label: "Price", value: "USD price unavailable" };
}

interface ModelCardProps {
  model: ModelCardData;
  /** 1-based rank when shown inside category TOP 10 */
  rank?: number;
}

export function ModelCard({ model, rank }: ModelCardProps) {
  const locale = getLocaleFromPath(usePathname() ?? "/");
  const displayName = displayModelNameWithoutBrand(model, locale);
  const manufacturerLabel = displayManufacturer(model.manufacturer, locale);
  const isEn = locale === "en";
  const t = uiCopy(locale);
  const add = useCompareStore((s) => s.add);
  const remove = useCompareStore((s) => s.remove);
  const has = useCompareStore((s) => s.has);
  const count = useCompareStore((s) => s.items.length);

  const categoryLabel =
    (CATEGORY_LABELS[locale] ?? CATEGORY_LABELS.ko)[model.category] ??
    model.category;
  const modelHref = modelPath(model.slug, locale === "en" ? "en" : "ko");
  const hasPrice = model.original_price != null && model.original_price > 0;
  const hasRange = model.range_official != null && model.range_official > 0;
  const hasWeight = model.weight != null && model.weight > 0;
  const hasPowerOrSpeed =
    (model.motor_power_peak != null && model.motor_power_peak > 0) ||
    (model.max_speed != null && model.max_speed > 0);

  const valueScore = calculateValueScore(model);
  const inCompare = has(model.slug);

  const handleCompareClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (inCompare) {
      remove(model.slug);
    } else {
      if (count >= MAX_COMPARE_COUNT) return;
      add({
        slug: model.slug,
        model_name: displayName,
        manufacturer: manufacturerLabel,
      });
    }
  };

  return (
    <article
      className={cn(
        "group relative flex flex-col rounded-xl border border-slate-100 bg-white p-3.5 shadow-sm sm:p-4",
        "transition-all duration-200 hover:-translate-y-1 hover:shadow-md",
        "dark:border-slate-800 dark:bg-slate-900"
      )}
    >
      {/* 카드 링크 (비교 버튼과 중첩되지 않도록 별도 레이어) */}
      <Link
        href={modelHref}
        prefetch={false}
        className="absolute inset-0 z-0 rounded-xl"
        aria-label={isEn ? `${manufacturerLabel} ${displayName} details` : `${manufacturerLabel} ${displayName} 상세 보기`}
      />

      {/* 상단: 순위·카테고리 + 비교/가성비/단종 (모바일에서 덜 붐비게) */}
      <div className="relative z-10 mb-2.5 flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {rank != null && (
            <span
              className="pointer-events-none flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-slate-900/90 px-2 text-xs font-bold text-white"
              aria-label={isEn ? `Rank ${rank}` : `${rank}위`}
            >
              {rank}
            </span>
          )}
          <span className="pointer-events-none rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-muted-foreground dark:bg-slate-800">
            {categoryLabel}
          </span>
        </div>
        <div className="flex max-w-[58%] flex-wrap items-center justify-end gap-1 sm:max-w-none sm:gap-1.5">
          <button
            type="button"
            onClick={handleCompareClick}
            title={inCompare ? t.compareRemove : t.compareAdd}
            aria-label={inCompare ? t.compareRemove : t.compareAdd}
            aria-pressed={inCompare}
            className={cn(
              "relative z-10 inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-md px-2 text-xs font-medium transition-colors sm:px-2.5",
              inCompare
                ? "bg-primary text-primary-foreground"
                : "bg-slate-100 text-muted-foreground hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
            )}
          >
            <Scale className="size-3.5 shrink-0" />
            <span className="hidden sm:inline">{inCompare ? t.compareAdded : t.compareShort}</span>
          </button>
          {valueScore != null && (
            <Badge
              variant="default"
              className="pointer-events-none max-w-full truncate bg-gradient-to-r from-amber-500 to-orange-500 px-1.5 text-[10px] text-white shadow-sm sm:text-[11px]"
            >
              {t.valueScoreLabel(valueScore)}
            </Badge>
          )}
          {model.is_discontinued && (
            <span className="pointer-events-none rounded-md bg-red-100 px-1.5 py-0.5 text-[10px] font-medium text-red-800 dark:bg-red-900/50 dark:text-red-200 sm:px-2 sm:text-xs">
              {t.discontinued}
            </span>
          )}
        </div>
      </div>

      {/* 제목부 */}
      <div className="pointer-events-none relative z-10 mb-2.5">
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground">
          {manufacturerLabel}
        </p>
        <h3 className="mt-0.5 line-clamp-2 text-[15px] font-bold leading-snug text-foreground group-hover:text-primary sm:text-base">
          {displayName}
          {shouldShowSubModel(displayName, model.sub_model, [model.model_name, model.model_name_en]) && (
            <span className="ml-1 text-sm font-normal text-muted-foreground">
              {model.sub_model}
            </span>
          )}
        </h3>
      </div>

      {/* 가격부: EN = researched USD (or USD price unavailable); KO = KRW 신품가 */}
      {isEn ? (
        (() => {
          const en = enPriceBlock(model);
          const isTbd = en.value === "USD price unavailable";
          return (
            <div
              className={
                isTbd
                  ? "pointer-events-none relative z-10 mb-2.5 rounded-lg bg-slate-50 px-3 py-1.5 dark:bg-slate-800 sm:py-2"
                  : "pointer-events-none relative z-10 mb-2.5 rounded-lg bg-blue-50 px-3 py-1.5 dark:bg-blue-950/30 sm:py-2"
              }
            >
              <p className="text-[11px] text-muted-foreground">{en.label}</p>
              <p
                className={
                  isTbd
                    ? "text-base font-bold text-muted-foreground sm:text-lg"
                    : "text-base font-bold text-blue-600 sm:text-lg dark:text-blue-400"
                }
              >
                {en.value}
              </p>
            </div>
          );
        })()
      ) : hasPrice ? (
        <div className="pointer-events-none relative z-10 mb-2.5 rounded-lg bg-blue-50 px-3 py-1.5 dark:bg-blue-950/30 sm:py-2">
          <p className="text-[11px] text-muted-foreground">신품가</p>
          <p className="text-base font-bold text-blue-600 sm:text-lg dark:text-blue-400">
            {formatPriceKrw(model.original_price)}
          </p>
        </div>
      ) : (
        <div className="pointer-events-none relative z-10 mb-2.5 rounded-lg bg-slate-50 px-3 py-1.5 dark:bg-slate-800 sm:py-2">
          <p className="text-xs text-muted-foreground">가격 정보 없음</p>
        </div>
      )}

      {/* 스펙 요약 */}
      <div className="pointer-events-none relative z-10 mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
        {hasRange && (
          <div className="flex items-center gap-1.5">
            <Gauge className="size-3.5 shrink-0" />
            <span className="font-medium">{isEn ? "Official " : "공식 "}{model.range_official}km</span>
          </div>
        )}
        {hasWeight && (
          <div className="flex items-center gap-1.5">
            <Weight className="size-3.5 shrink-0" />
            <span className="font-medium">{model.weight}kg</span>
          </div>
        )}
        {hasPowerOrSpeed && (
          <div className="flex items-center gap-1.5">
            {model.motor_power_peak != null && model.motor_power_peak > 0 ? (
              <>
                <Zap className="size-3.5 shrink-0" />
                <span className="font-medium">{model.motor_power_peak}W</span>
              </>
            ) : model.max_speed != null && model.max_speed > 0 ? (
              <>
                <GaugeCircle className="size-3.5 shrink-0" />
                <span className="font-medium">{model.max_speed}km/h</span>
              </>
            ) : null}
          </div>
        )}
      </div>
    </article>
  );
}
