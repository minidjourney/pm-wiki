import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/site";
import { displayModelName, hreflangLanguages } from "@/lib/locale";
import { groupModelIndex, indexLinkText } from "@/lib/model-index";
import { loadModelIndex } from "@/lib/model-index-source";
import { ModelIndexList } from "@/components/models/ModelIndexList";

// Rebuild hourly like the sitemap. A failed read throws, so ISR keeps serving
// the last good page instead of caching a partial list.
export const revalidate = 3600;

const TITLE = "전체 모델 목록 — 전동킥보드·전기자전거·전동스쿠터·외발휠";
const DESCRIPTION =
  "퍼모위키에 정리된 퍼스널 모빌리티 모델 전체를 종류·브랜드별로 모았어요. 모델을 누르면 중고 시세·스펙·고질병 페이지로 이동합니다.";
const PAGE_URL = `${SITE_URL}/models`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PAGE_URL, languages: hreflangLanguages("/models", "/en/models") },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: PAGE_URL,
    siteName: "퍼모위키",
    title: TITLE,
    description: DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  // The root layout's twitter title/description would otherwise be inherited.
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE.url] },
};

export default async function ModelIndexPage() {
  const rows = await loadModelIndex();
  const groups = groupModelIndex(rows, (row) => indexLinkText(row, displayModelName(row, "ko")));

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 pb-12 pt-6">
      <nav aria-label="breadcrumb" className="text-xs text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <a href="/" className="hover:text-foreground">홈</a>
          </li>
          <li aria-hidden="true">/</li>
          <li className="text-foreground">전체 모델 목록</li>
        </ol>
      </nav>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">전체 모델 목록</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        퍼모위키에 공개된 모델 {rows.length.toLocaleString("ko-KR")}개를 종류·브랜드별로 모았어요. 모델을 누르면 중고
        시세·스펙·고질병 페이지로 이동합니다.
      </p>
      <nav aria-label="종류 바로가기" className="mt-4 flex flex-wrap gap-2">
        {groups.map((group) => (
          <a
            key={group.category}
            href={`#${group.category}`}
            className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-4 text-sm text-foreground hover:bg-slate-50"
          >
            {group.label} {group.count.toLocaleString("ko-KR")}
          </a>
        ))}
      </nav>
      <ModelIndexList groups={groups} locale="ko" />
    </main>
  );
}
