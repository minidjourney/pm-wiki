import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/site";
import { absoluteUrl } from "@/lib/seo";
import { brandGroups, buildBrandHubs } from "@/lib/hub-catalog";
import { loadHub } from "@/lib/hub-source";
import { JsonLdScript } from "@/components/seo/JsonLdScript";

// Every brand with a link to its page, listed under each kind it has models in.
// Refreshed hourly; a failed read throws, so ISR keeps serving the last good page.
export const revalidate = 3600;

const TITLE = "브랜드별 모델 모아보기 — 전동킥보드·전기자전거·전동스쿠터·외발휠";
const DESCRIPTION = "퍼모위키에 등록된 전동킥보드·전기자전거·전동스쿠터·전동 외발휠 브랜드를 모았습니다. 브랜드를 누르면 그 브랜드 모델의 중고 시세와 스펙을 한 표로 볼 수 있습니다.";
const PAGE_URL = `${SITE_URL}/brands`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: { type: "website", locale: "ko_KR", url: PAGE_URL, siteName: "퍼모위키", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE.url] },
};

export default async function BrandsIndexPage() {
  const hubs = buildBrandHubs(await loadHub());
  const total = hubs.reduce((n, hub) => n + hub.total, 0);
  // A brand is listed under every kind it has models in (lib/hub-catalog.ts brandGroups).
  const groups = brandGroups(hubs);

  const graph: Record<string, unknown>[] = [
    {
      "@type": "CollectionPage",
      "@id": `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: TITLE,
      description: DESCRIPTION,
      inLanguage: "ko-KR",
      isPartOf: { "@id": `${SITE_URL}/#website` },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "홈", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "브랜드", item: absoluteUrl("/brands") },
      ],
    },
  ];

  return (
    <>
      <JsonLdScript graph={graph} />
      <main className="mx-auto min-h-screen max-w-3xl px-4 pb-12 pt-6">
        <nav aria-label="breadcrumb" className="text-xs text-muted-foreground">
          <ol className="flex flex-wrap items-center gap-1">
            <li><a href="/" className="hover:text-foreground">홈</a></li>
            <li aria-hidden="true">/</li>
            <li className="text-foreground">브랜드</li>
          </ol>
        </nav>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">브랜드별 모델 모아보기</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          퍼모위키에 등록된 {hubs.length.toLocaleString("ko-KR")}개 브랜드, {total.toLocaleString("ko-KR")}개 모델을 브랜드별로 모았습니다. 브랜드를 누르면
          그 브랜드 모델의 중고 시세 참고 범위와 스펙을 한 표로 볼 수 있습니다. 여러 종류를 만드는 브랜드는 종류마다 나오며, 괄호 안 숫자는 그 종류의 등록 모델 수입니다.
        </p>
        <nav aria-label="종류 바로가기" className="mt-4 flex flex-wrap gap-2">
          {groups.map((group) => (
            <a key={group.category} href={`#${group.category}`} className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-4 text-sm text-foreground hover:bg-slate-50 dark:border-slate-700">
              {group.noun} 브랜드 {group.brands.length.toLocaleString("ko-KR")}
            </a>
          ))}
        </nav>
        {groups.map((group) => (
          <section key={group.category} id={group.category} className="mt-8 scroll-mt-20">
            <h2 className="text-lg font-semibold text-foreground">
              {group.noun} 브랜드{" "}
              <span className="text-sm font-normal text-muted-foreground">({group.brands.length.toLocaleString("ko-KR")}개)</span>
            </h2>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {group.brands.map(({ hub, count }) => (
                <li key={hub.key}>
                  <a href={hub.path} className="inline-flex min-h-8 items-center text-blue-700 hover:underline dark:text-blue-400">
                    {hub.label}
                    <span className="ml-1 text-xs text-muted-foreground">({count})</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="mt-8 text-sm">
          <a href="/models" className="inline-flex min-h-11 items-center font-semibold text-blue-700 hover:underline dark:text-blue-400">
            전체 모델 목록 →
          </a>
        </p>
      </main>
    </>
  );
}
