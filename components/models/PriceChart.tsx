import { validPriceBand, positiveNumber, formatUsd as displayUsd, formatKrw } from "@/lib/seo";

/**
 * Price block of a model page: the figures as text first, then two plain bars.
 * Server-rendered HTML only (no chart library, no client script): the amounts are readable in the
 * page source without layout or hydration. The bars repeat the same figures for the eye and are
 * hidden from assistive technology.
 */
interface ChartDataItem {
  category: string;
  price: number;
  label: string;
  fill: string;
}

// The figures as text in the initial HTML; the bars below only repeat them.
function PriceSummary({items}:{items:ChartDataItem[]}) {
  return <dl className="mb-3 space-y-2 rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-900">
    {items.map(item=><div key={item.category} className="flex flex-wrap justify-between gap-x-3 gap-y-1"><dt className="text-muted-foreground">{item.category}</dt><dd className="font-semibold tabular-nums">{item.label}</dd></div>)}
  </dl>;
}

function PriceBars({ items }: { items: ChartDataItem[] }) {
  const max = Math.max(1, ...items.map((d) => d.price));
  return (
    <div className="space-y-2" aria-hidden="true">
      {items.map((item) => (
        <div key={item.category} className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="w-28 shrink-0 truncate sm:w-36">{item.category}</span>
          <span className="h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <span
              className="block h-full rounded-full"
              style={{ width: `${Math.max(4, Math.round((item.price / max) * 100))}%`, backgroundColor: item.fill }}
            />
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * "56~76%": the used reference band as a share of the list price. Plain arithmetic on the two
 * figures shown above it; null unless both are valid.
 */
export function usedShareOfList(original: unknown, min: unknown, max: unknown): string | null {
  const list = positiveNumber(original);
  const band = validPriceBand(min, max);
  if (list === null || !band || Math.round(list) === 0) return null;
  const low = Math.round((band[0] / list) * 100);
  const high = Math.round((band[1] / list) * 100);
  if (low <= 0 || high <= 0) return null;
  return low === high ? `${low}%` : `${low}~${high}%`;
}

interface PriceChartProps {
  /** KO MSRP (KRW). Ignored on EN when USD fields are used. */
  originalPrice: number | null;
  usedPriceMin: number | null;
  usedPriceMax: number | null;
  locale?: "ko" | "en";
  /** Researched EN-market USD (no FX). */
  originalPriceUsd?: number | null;
  usedPriceMinUsd?: number | null;
  usedPriceMaxUsd?: number | null;
}

export function PriceChart({
  originalPrice,
  usedPriceMin,
  usedPriceMax,
  locale = "ko",
  originalPriceUsd = null,
  usedPriceMinUsd = null,
  usedPriceMaxUsd = null,
}: PriceChartProps) {
  const isEn = locale === "en";

  if (isEn) {
    const band = validPriceBand(usedPriceMinUsd, usedPriceMaxUsd);
    const orig = displayUsd(originalPriceUsd) ? positiveNumber(originalPriceUsd) : null;

    if (!band && orig === null) {
      return (
        <p className="rounded-xl bg-slate-50 py-8 text-center text-sm font-medium text-muted-foreground dark:bg-slate-900/40">
          USD price data not available
        </p>
      );
    }

    const chartData: ChartDataItem[] = [
      ...(orig !== null ? [{ category: "MSRP", price: orig, label: displayUsd(orig)!, fill: "#f97316" }] : []),
      ...(band ? [{ category: "Used-price estimate", price: band[1], label: `${displayUsd(band[0])}–${displayUsd(band[1])}`, fill: "#0f766e" }] : []),
    ];

    return (
      <div>
        <PriceSummary items={chartData} />
        <PriceBars items={chartData} />
      </div>
    );
  }

  // KO — only real positive numbers, never a zero placeholder.
  const band = validPriceBand(usedPriceMin, usedPriceMax);
  const orig = formatKrw(originalPrice) ? positiveNumber(originalPrice) : null;
  if (orig === null && !band) return <p className="py-8 text-center text-sm text-muted-foreground">시세 정보 미확인</p>;
  const chartData: ChartDataItem[] = [
    ...(orig !== null ? [{category:"신품가",price:orig,label:formatKrw(orig)!,fill:"#f97316"}] : []),
    ...(band ? [{category:"중고 시세 참고 범위",price:band[1],label:`${formatKrw(band[0])}~${formatKrw(band[1])}`,fill:"#0f766e"}] : []),
  ];
  const share = usedShareOfList(orig, usedPriceMin, usedPriceMax);

  return (
    <div>
      <PriceSummary items={chartData} />
      <PriceBars items={chartData} />
      {share && (
        <p className="mt-3 text-sm leading-relaxed text-foreground">
          중고 시세 참고 범위는 신품가의 약 {share} 수준입니다.
        </p>
      )}
    </div>
  );
}
