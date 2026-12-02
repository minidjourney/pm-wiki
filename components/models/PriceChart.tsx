"use client";

import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface ChartDataItem {
  category: string;
  price: number;
  label: string;
  fill: string;
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartDataItem }>;
}) {
  if (!active || !payload?.length) return null;
  const { category, label } = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-100 bg-white px-4 py-3 shadow-lg">
      <p className="text-xs font-medium text-muted-foreground">{category}</p>
      <p className="mt-1 font-semibold tabular-nums text-foreground">{label}</p>
    </div>
  );
}

function formatUsd(n: number): string {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

import { validPriceBand, positiveNumber, formatUsd as displayUsd, formatKrw } from "@/lib/seo";

// Text is rendered in the initial HTML as well as the interactive chart.
function PriceSummary({items}:{items:ChartDataItem[]}) {
  return <dl className="mb-3 space-y-2 rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-900">
    {items.map(item=><div key={item.category} className="flex flex-wrap justify-between gap-x-3 gap-y-1"><dt className="text-muted-foreground">{item.category}</dt><dd className="font-semibold tabular-nums">{item.label}</dd></div>)}
  </dl>;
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
        <div className="flex h-[240px] w-full items-center justify-center rounded-xl bg-slate-50 text-sm font-medium text-muted-foreground dark:bg-slate-900/40">
          USD price data not available
        </div>
      );
    }

    const chartData: ChartDataItem[] = [
      ...(orig !== null
        ? [
            {
              category: "MSRP",
              price: orig,
              label: formatUsd(orig),
              fill: "#f97316",
            },
          ]
        : []),
      ...(band
        ? [
            {
              category: "Used-price estimate",
              price: band[1],
              label: `${formatUsd(band[0])}–${formatUsd(band[1])}`,
              fill: "#0f766e",
            },
          ]
        : []),
    ];

    const maxPrice = Math.max(...chartData.map((d) => d.price), 1);

    return (
      <div>
        <PriceSummary items={chartData} />
        <div className="h-[240px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 28, right: 12, left: 0, bottom: 0 }}
          >
            <XAxis
              dataKey="category"
              tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            />
            <YAxis
              domain={[0, maxPrice * 1.1]}
              tickFormatter={(v) => `$${Math.round(Number(v)).toLocaleString("en-US")}`}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              width={48}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: "var(--muted)" }} />
            <Bar dataKey="price" radius={[4, 4, 0, 0]} maxBarSize={80}>
              <LabelList dataKey="label" position="top" className="text-xs font-medium" />
              {chartData.map((entry, index) => (
                <Cell key={index} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        </div>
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
  const maxPrice = Math.max(1, ...chartData.map(d=>d.price));

  return (
    <div>
      <PriceSummary items={chartData} />
      <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 28, right: 12, left: 0, bottom: 0 }}
        >
          <XAxis
            dataKey="category"
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
          />
          <YAxis
            domain={[0, maxPrice * 1.1]}
            tickFormatter={(v) => `${(v / 10000).toFixed(0)}만`}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            width={36}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "var(--muted)" }} />
          <Bar dataKey="price" radius={[4, 4, 0, 0]} maxBarSize={80}>
            <LabelList dataKey="label" position="top" className="text-xs font-medium" />
            {chartData.map((entry, index) => (
              <Cell key={index} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      </div>
    </div>
  );
}
