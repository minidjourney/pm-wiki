import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/site";
import { CATEGORY_LABELS, displayModelName, hreflangLanguages } from "@/lib/locale";
import {
  groupModelIndex,
  indexLinkText,
  isModelCategory,
  MODEL_CATEGORIES,
  type ModelCategory,
} from "@/lib/model-index";
import { loadModelIndex } from "@/lib/model-index-source";
import { ModelIndexList } from "@/components/models/ModelIndexList";
import { ModelFaq } from "@/components/models/ModelFaq";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { categoryFaqs, categoryStats, mergeBrandSpellings, computedNumber, shortBandText, toHubModel } from "@/lib/hub-catalog";
import { loadHub } from "@/lib/hub-source";
import { formatKrw } from "@/lib/seo";

// Rebuild hourly like the sitemap. A failed read throws, so ISR keeps serving
// the last good page instead of caching a partial list.
export const revalidate = 3600;
// Only the four categories exist: any other value is answered by the router's
// not-found page without reading the database.
export const dynamicParams = false;

export function generateStaticParams() {
  return MODEL_CATEGORIES.map((category) => ({ category }));
}

type Props = { params: Promise<{ category: string }> };

const NOUN: Record<ModelCategory, string> = {
  kickboard: "전동킥보드",
  ebike: "전기자전거",
  scooter: "전동스쿠터",
  unicycle: "전동 외발휠",
};

function texts(category: ModelCategory) {
  const label = CATEGORY_LABELS.ko[category] ?? NOUN[category];
  return {
    label,
    title: `${label} 중고 시세·스펙 — 전체 모델 목록`,
    description: `퍼모위키에 정리된 ${NOUN[category]} 모델의 중고 시세 참고 범위를 브랜드별로 모았습니다. 모델을 누르면 스펙·고질병·직거래 체크리스트 페이지로 이동합니다.`,
    url: `${SITE_URL}/categories/${category}`,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  if (!isModelCategory(category)) return notFound();
  const t = texts(category);
  const rows = await loadModelIndex(category);
  return {
    title: t.title,
    description: t.description,
    alternates: {
      canonical: t.url,
      languages: hreflangLanguages(`/categories/${category}`, `/en/categories/${category}`),
    },
    openGraph: {
      type: "website",
      locale: "ko_KR",
      url: t.url,
      siteName: "퍼모위키",
      title: t.title,
      description: t.description,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: { card: "summary_large_image", title: t.title, description: t.description, images: [DEFAULT_OG_IMAGE.url] },
    // An empty category (no published model yet) stays out of search results.
    ...(rows.length === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function CategoryIndexPage({ params }: Props) {
  const { category } = await params;
  if (!isModelCategory(category)) return notFound();
  const t = texts(category);
  // Rows are read with category = <c> exactly (the four values in the data, 2026-12-01).
  const rows = await loadModelIndex(category);
  // Summary figures, price hints, brand names and questions come from the shared hub list (lib/hub-source.ts).
  const hub = await loadHub();
  // One heading per brand however it is spelled ("카보" + "Kaabo"), each linked to its brand page.
  const merged = mergeBrandSpellings(rows, hub);
  const groups = groupModelIndex(merged.rows, (row) => indexLinkText(row, displayModelName(row, "ko")));
  const stats = categoryStats(hub, category);
  const faqs = categoryFaqs(stats);
  const hints: Record<string, string> = Object.create(null);
  for (const row of hub) {
    if (row.category !== category) continue;
    const text = shortBandText(toHubModel(row).usedBand);
    if (text) hints[row.slug] = text;
  }
  const graph: Record<string, unknown>[] = [
    {
      "@type": "CollectionPage",
      "@id": `${t.url}#webpage`,
      url: t.url,
      name: t.title,
      description: t.description,
      inLanguage: "ko-KR",
      isPartOf: { "@id": `${SITE_URL}/#website` },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "홈", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "전체 모델", item: `${SITE_URL}/models` },
        { "@type": "ListItem", position: 3, name: t.label, item: t.url },
      ],
    },
    ...(faqs.length
      ? [
          {
            "@type": "FAQPage",
            "@id": `${t.url}#faq`,
            isPartOf: { "@id": `${t.url}#webpage` },
            mainEntity: faqs.map((faq) => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } })),
          },
        ]
      : []),
  ];
  const figures = [
    stats.used ? ["중고 시세 참고 범위 중앙값", `${formatKrw(stats.used.lowMedian)}~${formatKrw(stats.used.highMedian)}`, stats.used.n] : null,
    stats.median.range !== null ? ["공식 주행거리 중앙값", `${computedNumber(stats.median.range)}km`, stats.n.range] : null,
    stats.median.weight !== null ? ["무게 중앙값", `${computedNumber(stats.median.weight)}kg`, stats.n.weight] : null,
    stats.median.speed !== null ? ["최고 속도 중앙값", `${computedNumber(stats.median.speed)}km/h`, stats.n.speed] : null,
  ].filter((row): row is [string, string, number] => row !== null);

  return (
    <>
    <JsonLdScript graph={graph} />
    <main className="mx-auto min-h-screen max-w-3xl px-4 pb-12 pt-6">
      <nav aria-label="breadcrumb" className="text-xs text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <a href="/" className="hover:text-foreground">홈</a>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <a href="/models" className="hover:text-foreground">전체 모델</a>
          </li>
          <li aria-hidden="true">/</li>
          <li className="text-foreground">{t.label}</li>
        </ol>
      </nav>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">{t.label} 중고 시세·스펙 — 전체 모델</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {rows.length === 0
          ? `아직 공개된 ${NOUN[category]} 모델이 없어요. 다른 종류를 둘러보세요.`
          : `퍼모위키에 정리된 ${NOUN[category]} ${rows.length.toLocaleString("ko-KR")}개 모델을 브랜드별로 모았습니다. 모델 이름 옆 금액은 중고 시세 참고 범위이며, 모델을 누르면 스펙·고질병·직거래 체크리스트 페이지로 이동합니다.`}
      </p>
      {rows.length > 0 && figures.length > 0 && (
        <section aria-labelledby="category-figures" className="mt-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 id="category-figures" className="text-base font-semibold text-foreground">{t.label} 한눈에 보기</h2>
          <table className="mt-2 w-full border-collapse text-sm">
            <caption className="sr-only">{t.label} 등록 모델 요약</caption>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr>
                <th scope="row" className="w-[46%] py-2 pr-3 text-left font-medium text-muted-foreground">등록 모델 · 브랜드</th>
                <td className="py-2 font-semibold tabular-nums text-foreground">{stats.count.toLocaleString("ko-KR")}개 · {stats.brandCount.toLocaleString("ko-KR")}개</td>
              </tr>
              {figures.map(([label, value, base]) => (
                <tr key={label}>
                  <th scope="row" className="py-2 pr-3 text-left font-medium text-muted-foreground">{label}</th>
                  <td className="py-2 font-semibold tabular-nums text-foreground">
                    {value} <span className="text-xs font-normal text-muted-foreground">({base.toLocaleString("ko-KR")}개 기준)</span>
                  </td>
                </tr>
              ))}
              {stats.latestDay && (
                <tr>
                  <th scope="row" className="py-2 pr-3 text-left font-medium text-muted-foreground">자료 최근 갱신일</th>
                  <td className="py-2 font-semibold tabular-nums text-foreground"><time dateTime={stats.latestDay}>{stats.latestDay}</time> (한국 시간)</td>
                </tr>
              )}
            </tbody>
          </table>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            시세는 참고용 추정 범위이며 실제 거래 완료 가격이 아닙니다. 중앙값은 그 값이 확인된 모델만으로 계산하며, 시세 중앙값은 참고 범위의 아래쪽 값과 위쪽 값 각각의 중앙값입니다.{" "}
            <a className="whitespace-nowrap py-1 font-medium underline" href="/about">자료·시세 산정 기준</a>
          </p>
        </section>
      )}
      {stats.topBrands.length > 0 && (
        <nav aria-label={`${t.label} 브랜드`} className="mt-4">
          <h2 className="text-base font-semibold text-foreground">{t.label} 브랜드</h2>
          <ul className="mt-2 flex flex-wrap gap-2 text-sm">
            {stats.topBrands.map((brand) => (
              <li key={brand.key}>
                <a href={brand.path} className="inline-flex min-h-11 items-center rounded-full border border-slate-200 bg-white px-4 text-foreground hover:border-blue-300 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900">
                  {brand.label} <span className="ml-1 text-xs text-muted-foreground">{brand.count}</span>
                </a>
              </li>
            ))}
            <li>
              <a href="/brands" className="inline-flex min-h-11 items-center px-2 font-semibold text-blue-700 hover:underline dark:text-blue-400">
                브랜드 전체 보기 →
              </a>
            </li>
          </ul>
        </nav>
      )}
      <nav aria-label="다른 종류" className="mt-4 flex flex-wrap gap-2">
        {MODEL_CATEGORIES.filter((other) => other !== category).map((other) => (
          <a
            key={other}
            href={`/categories/${other}`}
            className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-4 text-sm text-foreground hover:bg-slate-50"
          >
            {CATEGORY_LABELS.ko[other] ?? NOUN[other]}
          </a>
        ))}
        <a
          href="/models"
          className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-400"
        >
          전체 모델 목록 →
        </a>
      </nav>
      {rows.length > 0 && <ModelIndexList groups={groups} locale="ko" categoryHeadings={false} brandLinks={merged.links} hints={hints} />}
      {faqs.length > 0 && (
        <div className="mt-10">
          <ModelFaq items={faqs} title={`${t.label} 자주 묻는 질문`} />
        </div>
      )}
    </main>
    </>
  );
}
