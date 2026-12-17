import type { KeyFact } from "@/lib/model-specs";
import type { BrandHub, CategoryStats, HubModel, PeerRow } from "@/lib/hub-catalog";
import { bandText } from "@/lib/hub-catalog";
import { modelPath } from "@/lib/locale-routing";

/**
 * Blocks of the Korean model page that state facts as tables and lists (server-rendered, no
 * client script). Plain <a> links: a model page links to a dozen other models and must not
 * prefetch them.
 */
const CARD = "rounded-2xl border border-slate-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900";
const TH = "w-[42%] py-2 pr-3 text-left align-top text-sm font-medium text-muted-foreground";
const TD = "py-2 text-sm font-semibold tabular-nums text-foreground";

/** In-page table of contents: one anchor per section that is actually on the page. */
export function SectionNav({ items }: { items: Array<{ id: string; label: string }> }) {
  if (items.length < 2) return null;
  return (
    // One swipeable row on a phone; on a wide screen the chips wrap so none is cut off at the edge.
    <nav aria-label="이 페이지 목차" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:thin] md:mx-0 md:overflow-visible md:px-0">
      <ul className="flex w-max gap-2 text-sm md:w-auto md:flex-wrap">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className="inline-flex min-h-11 items-center rounded-full border border-slate-200 bg-white px-3.5 font-medium text-foreground hover:border-blue-300 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900"
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** "At a glance": kind, brand, year, prices and the figures compared first. */
export function KeyFactsTable({ name, facts }: { name: string; facts: KeyFact[] }) {
  if (!facts.length) return null;
  return (
    <section id="summary" className={`scroll-mt-20 ${CARD}`} aria-labelledby="summary-heading">
      <h2 id="summary-heading" className="mb-2 text-base font-semibold text-foreground">
        {name} 한눈에 보기
      </h2>
      <table className="w-full border-collapse">
        <caption className="sr-only">{name} 주요 정보</caption>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {facts.map((fact) => (
            <tr key={fact.key}>
              <th scope="row" className={TH}>{fact.label}</th>
              <td className={TD}>
                {fact.href ? (
                  <a href={fact.href} className="py-1 text-blue-700 underline-offset-2 hover:underline dark:text-blue-400">{fact.value}</a>
                ) : (
                  fact.value
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Every stored spec as one two-column table (label, value). */
export function SpecTable({ name, specs }: { name: string; specs: Array<{ key: string; label: string; value: string }> }) {
  if (!specs.length) return null;
  return (
    <table className="w-full border-collapse">
      <caption className="sr-only">{name} 스펙</caption>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
        {specs.map((spec) => (
          <tr key={spec.key}>
            <th scope="row" className={TH}>{spec.label}</th>
            <td className={TD}>{spec.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** This model's stored figures next to the median of its category. */
export function PeerComparisonTable({ name, stats, rows }: { name: string; stats: CategoryStats; rows: PeerRow[] }) {
  if (!rows.length) return null;
  return (
    <section id="compare" className={`scroll-mt-20 ${CARD}`} aria-labelledby="compare-heading">
      <h2 id="compare-heading" className="text-base font-semibold text-foreground">
        {stats.noun} 중앙값과 비교
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        퍼모위키에 등록된 {stats.noun} {stats.count.toLocaleString("ko-KR")}개 모델의 중앙값과 나란히 놓은 값입니다. 중앙값은 그 값이 확인된 모델만으로 계산하며, 시세 중앙값은 참고 범위의 아래쪽 값과 위쪽 값 각각의 중앙값입니다.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[30rem] border-collapse text-sm">
          <caption className="sr-only">{name} · {stats.noun} 중앙값 비교</caption>
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs text-muted-foreground dark:border-slate-700">
              <th scope="col" className="py-2 pr-3 font-medium">항목</th>
              <th scope="col" className="py-2 pr-3 font-medium">이 모델</th>
              <th scope="col" className="py-2 pr-3 font-medium">{stats.noun} 중앙값</th>
              <th scope="col" className="py-2 font-medium">차이</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row" className="py-2 pr-3 text-left font-medium text-muted-foreground">{row.label}</th>
                <td className="py-2 pr-3 font-semibold tabular-nums text-foreground">{row.own}</td>
                <td className="py-2 pr-3 tabular-nums text-foreground">
                  {row.median} <span className="text-xs text-muted-foreground">({row.base.toLocaleString("ko-KR")}개 기준)</span>
                </td>
                <td className="py-2 text-foreground">{row.difference || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Other models of the same brand as text links, plus the way to the brand page. */
export function SameBrandLinks({ hub, models }: { hub: BrandHub; models: HubModel[] }) {
  if (!models.length) return null;
  return (
    <section id="brand-models" className={`scroll-mt-20 ${CARD}`} aria-labelledby="brand-models-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="brand-models-heading" className="text-base font-semibold text-foreground">
          {hub.label}의 다른 모델
        </h2>
        <a href={hub.path} className="inline-flex min-h-8 items-center text-sm font-medium text-blue-700 hover:underline dark:text-blue-400">
          {hub.label} 전체 {hub.total.toLocaleString("ko-KR")}개 보기 →
        </a>
      </div>
      <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
        {models.map((model) => {
          const price = bandText(model.usedBand);
          return (
            <li key={model.slug} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
              <a href={modelPath(model.slug, "ko")} className="inline-flex min-h-8 items-center text-sm font-medium text-blue-700 hover:underline dark:text-blue-400">
                {model.name}
              </a>
              {price && <span className="text-xs tabular-nums text-muted-foreground">중고 참고 {price}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
