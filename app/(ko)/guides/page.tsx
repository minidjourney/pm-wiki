import Link from "next/link";
import type { Metadata } from "next";
import { listGuides, guidePath } from "@/lib/guides";
import { hreflangLanguages } from "@/lib/locale";
import { DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/site";

export const revalidate = 3600;

const TITLE = "전동킥보드·전기자전거 구매 가이드";
const DESCRIPTION =
  "중고 전동킥보드 살 때 체크리스트, 구매 전 모델 비교하는 법 등 퍼스널 모빌리티를 고르고 중고로 살 때 확인할 것을 정리한 가이드 모음입니다.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: `${SITE_URL}/guides`,
    languages: hreflangLanguages("/guides", "/en/guides"),
  },
  // Own share object: the layout's would point og:url at the home page.
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: `${SITE_URL}/guides`,
    siteName: "퍼모위키",
    title: TITLE,
    description: DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE.url] },
};

export default function GuidesIndexPage() {
  const guides = listGuides();

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">
        전동킥보드·전기자전거 구매 가이드
      </h1>
      <p className="mt-3 text-muted-foreground">
        퍼스널 모빌리티를 고르고 중고로 살 때 확인할 것을 순서대로 정리한 가이드입니다. 모델별 시세와 스펙은{" "}
        <a className="py-1 font-medium text-foreground underline" href="/models">전체 모델 목록</a>에서 볼 수 있습니다.
      </p>
      <ul className="mt-10 space-y-4">
        {guides.map((g) => (
          <li key={g.slug}>
            <Link
              href={guidePath(g.slug, "ko")}
              className="block rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              {g.tags && g.tags.length > 0 ? (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {g.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
              <h2 className="text-lg font-semibold text-foreground">
                {g.title.ko}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {g.description.ko}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">{g.publishedAt}</p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
