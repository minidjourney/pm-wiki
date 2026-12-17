import { createClient } from "@/lib/supabase/server";
import { ModelGrid } from "@/components/home/ModelGrid";
import { CategoryTop10 } from "@/components/home/CategoryTop10";
import { AdSlot } from "@/components/ads/AdSlot";
import type { Metadata } from "next";
import type { RankingSignalScores } from "@/types/database";
import { SITE_URL, DEFAULT_OG_IMAGE } from "@/lib/site";
import { hreflangLanguages } from "@/lib/locale";
import { buildHomePayload } from "@/lib/home-payload";
import { loadHomeCatalog } from "@/lib/catalog";
import { ModelIndexNav } from "@/components/models/ModelIndexNav";
import Link from "next/link";
import { ModelFaq } from "@/components/models/ModelFaq";
import { JsonLdScript } from "@/components/seo/JsonLdScript";
import { categoryStats, homeFaqs, latestModels, shortBandText } from "@/lib/hub-catalog";
import { loadHub } from "@/lib/hub-source";
import { MODEL_CATEGORIES } from "@/lib/model-index";
import { modelPath } from "@/lib/locale-routing";
import { modelDay } from "@/lib/model-date";
import { listGuides, guidePath } from "@/lib/guides";

export const metadata: Metadata = {
  // Same segment as the root layout, so the "%s | 퍼모위키" template does not apply here: name the site explicitly.
  title: { absolute: "전동킥보드·전기자전거·전동휠 중고 시세·스펙 | 퍼모위키" },
  description:
    "전동킥보드·전기자전거·외발휠 중고 적정가와 스펙, 고질병, 직거래 체크리스트를 비교하세요. 퍼모위키.",
  alternates: {
    canonical: SITE_URL,
    languages: hreflangLanguages("/", "/en"),
  },
  openGraph: {type:"website",locale:"ko_KR",siteName:"퍼모위키",url:SITE_URL,title:"전동킥보드·전기자전거·전동휠 중고 시세·스펙 | 퍼모위키",description:"모델별 중고 시세와 스펙, 알려진 고질병을 비교하세요.",images:[DEFAULT_OG_IMAGE]},
  twitter: {card:"summary_large_image",title:"전동킥보드·전기자전거·전동휠 중고 시세·스펙 | 퍼모위키",description:"모델별 중고 시세와 스펙, 알려진 고질병을 비교하세요.",images:[DEFAULT_OG_IMAGE.url]},
};

export const revalidate = 3600;


function buildSignalsByModelId(
  rows: Array<
    {
      model_id: string;
      marketplace_score: number | null;
      demand_score: number | null;
      pv_score: number | null;
      ctr_score: number | null;
      as_bonus: number | null;
      review_score: number | null;
    }
  > | null
): Record<string, RankingSignalScores> {
  const map: Record<string, RankingSignalScores> = {};
  for (const row of rows ?? []) {
    map[row.model_id] = {
      marketplace_score: row.marketplace_score,
      demand_score: row.demand_score,
      pv_score: row.pv_score,
      ctr_score: row.ctr_score,
      as_bonus: row.as_bonus,
      review_score: row.review_score,
    };
  }
  return map;
}

export default async function Home() {
  const supabase = await createClient();
  const { models: publishedModels, signals: signalRows } = await loadHomeCatalog(supabase, "ko");

  const signalsByModelId = buildSignalsByModelId(signalRows);
  const home = buildHomePayload(publishedModels, "ko", signalsByModelId);

  // Figures, brand links and "recently added" come from the shared hub list (lib/hub-source.ts).
  const hub = await loadHub();
  const site = categoryStats(hub);
  const byCategory = MODEL_CATEGORIES.map((category) => categoryStats(hub, category)).filter((stats) => stats.count > 0);
  const latest = latestModels(hub, 12);
  const faqs = homeFaqs(site);
  const guides = listGuides();

  const graph: Record<string, unknown>[] = [
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/#webpage`,
      url: SITE_URL,
      name: "전동킥보드·전기자전거·전동휠 중고 시세·스펙 | 퍼모위키",
      inLanguage: "ko-KR",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      isPartOf: { "@id": `${SITE_URL}/#webpage` },
      mainEntity: faqs.map((faq) => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } })),
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <JsonLdScript graph={graph} />
      {/* Hero: what the site is, in one sentence, with its current size */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-blue-50 via-slate-50 to-blue-50/50 px-4 py-8 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 sm:py-12 md:py-16">
        <div className="mx-auto max-w-6xl">
          <h1 className="mb-3 text-[1.65rem] font-bold leading-tight tracking-tight text-foreground sm:text-3xl md:mb-4 md:text-4xl">
            전동킥보드·전기자전거·전동휠{" "}
            <span className="bg-gradient-to-r from-blue-600 to-blue-800 bg-clip-text text-transparent dark:from-blue-400 dark:to-blue-600">
              중고 시세·스펙·고질병
            </span>
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-foreground md:text-lg">
            퍼모위키는 전동킥보드·전기자전거·전동스쿠터·전동 외발휠 {site.count.toLocaleString("ko-KR")}개 모델의 중고 시세 참고 범위와 스펙, 알려진 고질병,
            직거래 체크리스트를 모델별로 정리한 참고 사이트입니다.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            등록 브랜드 {site.brandCount.toLocaleString("ko-KR")}개
            {site.latestDay && (
              <>
                {" · "}자료 최근 갱신일 <time dateTime={site.latestDay}>{site.latestDay}</time>
              </>
            )}
            {" · "}
            <a className="whitespace-nowrap py-1 font-medium underline" href="/about">자료·시세 산정 기준</a>
          </p>
        </div>
        <div className="absolute inset-0 -z-10 opacity-5">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(59,130,246,0.3),transparent_50%)]" />
        </div>
      </section>

      {/* Kinds: one card per category page */}
      <section className="mx-auto max-w-6xl px-4 pt-8" aria-labelledby="home-kinds">
        <h2 id="home-kinds" className="text-xl font-bold tracking-tight text-foreground">종류별 중고 시세·스펙</h2>
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {byCategory.map((stats) => {
            const band = stats.used ? shortBandText([stats.used.lowMedian, stats.used.highMedian]) : null;
            return (
              <li key={stats.category}>
                <Link
                  href={`/categories/${stats.category}`}
                  prefetch={false}
                  className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <span className="text-base font-bold text-foreground">{stats.noun}</span>
                  <span className="mt-1 text-sm text-muted-foreground">
                    {stats.count.toLocaleString("ko-KR")}개 모델 · 브랜드 {stats.brandCount.toLocaleString("ko-KR")}개
                  </span>
                  {band && stats.used && (
                    <span className="mt-2 text-sm font-medium text-foreground">
                      중고 시세 참고 중앙값 {band}{" "}
                      <span className="text-xs font-normal text-muted-foreground">({stats.used.n.toLocaleString("ko-KR")}개 기준)</span>
                    </span>
                  )}
                  <span className="mt-auto pt-3 text-sm font-semibold text-blue-700 dark:text-blue-400">{stats.noun} 전체 보기 →</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <AdSlot
        slot="home-mid"
        className="mx-auto mt-6 max-w-6xl min-h-[90px] overflow-hidden rounded-xl px-4"
      />

      <section className="mx-auto max-w-6xl px-4 pt-10 pb-4">
        {publishedModels.length > 0 ? (
          <CategoryTop10
            topByCategory={home.topByCategory}
            locale="ko"
          />
        ) : null}
      </section>

      {/* Brands and recently added models: plain links into the catalogue */}
      <section className="mx-auto grid max-w-6xl gap-8 px-4 pt-8 lg:grid-cols-2">
        <div aria-labelledby="home-brands">
          <h2 id="home-brands" className="text-xl font-bold tracking-tight text-foreground">브랜드별 모아보기</h2>
          <ul className="mt-3 flex flex-wrap gap-2 text-sm">
            {site.topBrands.map((brand) => (
              <li key={brand.key}>
                <a href={brand.path} className="inline-flex min-h-11 items-center rounded-full border border-slate-200 bg-white px-4 text-foreground hover:border-blue-300 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900">
                  {brand.label} <span className="ml-1 text-xs text-muted-foreground">{brand.count}</span>
                </a>
              </li>
            ))}
            <li>
              <a href="/brands" className="inline-flex min-h-11 items-center px-2 font-semibold text-blue-700 hover:underline dark:text-blue-400">
                브랜드 전체 {site.brandCount.toLocaleString("ko-KR")}개 보기 →
              </a>
            </li>
          </ul>
        </div>
        {latest.length > 0 && (
          <div aria-labelledby="home-latest">
            <h2 id="home-latest" className="text-xl font-bold tracking-tight text-foreground">최근 추가된 모델</h2>
            <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white px-4 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {latest.map((model) => {
                const band = shortBandText(model.usedBand);
                const day = modelDay(model.created);
                return (
                  <li key={model.slug} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
                    <a href={modelPath(model.slug, "ko")} className="inline-flex min-h-8 items-center text-sm font-medium text-blue-700 hover:underline dark:text-blue-400">
                      {model.name}
                    </a>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {band ? `중고 참고 ${band}` : ""}
                      {band && day ? " · " : ""}
                      {day ? <time dateTime={day}>{day} 등록</time> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      <ModelIndexNav locale="ko" className="mx-auto max-w-6xl px-4 pt-10" />

      <section className="mx-auto max-w-6xl px-4 py-8 sm:py-10" aria-labelledby="home-grid">
        <h2 id="home-grid" className="mb-4 text-xl font-bold tracking-tight text-foreground">전체 모델 둘러보기</h2>
        <ModelGrid models={home.grid.cards} totals={home.grid.totals} />
      </section>

      {guides.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-8" aria-labelledby="home-guides">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="home-guides" className="text-xl font-bold tracking-tight text-foreground">구매 가이드</h2>
            <Link href="/guides" prefetch={false} className="inline-flex min-h-8 items-center text-sm font-semibold text-blue-700 hover:underline dark:text-blue-400">
              가이드 전체 보기 →
            </Link>
          </div>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {guides.map((guide) => (
              <li key={guide.slug}>
                <Link
                  href={guidePath(guide.slug, "ko")}
                  prefetch={false}
                  className="block h-full rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <span className="block text-base font-semibold text-foreground">{guide.title.ko}</span>
                  <span className="mt-1.5 block text-sm leading-relaxed text-muted-foreground">{guide.description.ko}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mx-auto max-w-3xl px-4 pb-12">
        <ModelFaq items={faqs} title="퍼모위키 자주 묻는 질문" />
      </section>
    </main>
  );
}
