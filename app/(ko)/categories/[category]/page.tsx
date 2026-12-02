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
    title: `${label} 전체 모델 — 중고 시세·스펙`,
    description: `퍼모위키에 정리된 ${NOUN[category]} 모델을 브랜드별로 모았어요. 모델을 누르면 중고 시세·스펙·고질병 페이지로 이동합니다.`,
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
  const groups = groupModelIndex(rows, (row) => indexLinkText(row, displayModelName(row, "ko")));

  return (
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
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">{t.label} 전체 모델</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {rows.length === 0
          ? `아직 공개된 ${NOUN[category]} 모델이 없어요. 다른 종류를 둘러보세요.`
          : `퍼모위키에 정리된 ${NOUN[category]} ${rows.length.toLocaleString("ko-KR")}개 모델을 브랜드별로 모았어요. 모델을 누르면 중고 시세·스펙·고질병 페이지로 이동합니다.`}
      </p>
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
      {rows.length > 0 && <ModelIndexList groups={groups} locale="ko" categoryHeadings={false} />}
    </main>
  );
}
