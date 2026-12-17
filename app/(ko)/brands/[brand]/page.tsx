import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/site";
import { absoluteUrl, formatKrw } from "@/lib/seo";
import { decodeSlugParam, modelPath } from "@/lib/locale-routing";
import { bandText, brandFaqs, buildBrandHubs, categoryNoun, INDEXABLE_BRAND_MIN, mergedFromText, storedNumber, type BrandHub } from "@/lib/hub-catalog";
import { loadHub } from "@/lib/hub-source";
import { modelDay } from "@/lib/model-date";
import { ModelFaq } from "@/components/models/ModelFaq";
import { JsonLdScript } from "@/components/seo/JsonLdScript";

// One page per brand: every model of the brand in one table (used reference band, list price,
// official range, weight, year). Built on first request and refreshed hourly from the shared hub
// list; a failed read throws, so ISR keeps serving the last good page.
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ brand: string }> };

async function findHub(raw: string): Promise<{ hub: BrandHub | undefined; hubs: BrandHub[] }> {
  const key = decodeSlugParam(raw);
  const hubs = buildBrandHubs(await loadHub());
  return { hub: hubs.find((h) => h.key === key), hubs };
}

function texts(hub: BrandHub) {
  const name = hub.latin ? `${hub.label}(${hub.latin})` : hub.label;
  const kinds = hub.categories.map((c) => c.noun).join("·");
  return {
    name,
    title: `${name} 모델 중고 시세·스펙`,
    description: `${hub.label} ${kinds} ${hub.total}개 모델${hub.mergedFrom.length ? `(${hub.mergedFrom.map((m) => m.name).join("·")} 포함)` : ""}의 중고 시세 참고 범위, 신품가, 공식 주행거리, 무게를 한 표로 정리했습니다.`,
    url: absoluteUrl(hub.path),
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { brand } = await params;
  const { hub } = await findHub(brand);
  if (!hub) return { title: "브랜드 없음", robots: { index: false, follow: true }, alternates: null };
  const t = texts(hub);
  return {
    title: t.title,
    description: t.description,
    alternates: { canonical: t.url },
    openGraph: { type: "website", locale: "ko_KR", url: t.url, siteName: "퍼모위키", title: t.title, description: t.description, images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: t.title, description: t.description, images: [DEFAULT_OG_IMAGE.url] },
    // A brand with one or two models adds nothing over those model pages: reachable, not indexed.
    ...(hub.total < INDEXABLE_BRAND_MIN ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function BrandPage({ params }: Props) {
  const { brand } = await params;
  const { hub, hubs } = await findHub(brand);
  if (!hub) notFound();
  const t = texts(hub);
  const faqs = brandFaqs(hub);
  const bands = hub.models.map((m) => m.usedBand).filter((b): b is [number, number] => b !== null);
  const latest = modelDay(hub.models.map((m) => m.updated).filter(Boolean).sort().at(-1));
  const split = hub.categories.map((c) => `${c.noun} ${c.models.length}개`).join(", ");
  const merged = mergedFromText(hub);
  const mainCategory = [...hub.categories].sort((a, b) => b.models.length - a.models.length)[0]?.category;
  const others = hubs
    .filter((h) => h.key !== hub.key && h.total >= INDEXABLE_BRAND_MIN && h.categories.some((c) => c.category === mainCategory))
    .slice(0, 12);

  const graph: Record<string, unknown>[] = [
    {
      "@type": "CollectionPage",
      "@id": `${t.url}#webpage`,
      url: t.url,
      name: t.title,
      description: t.description,
      inLanguage: "ko-KR",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@type": "Brand", name: hub.label, ...(hub.latin ? { alternateName: hub.latin } : {}) },
      mainEntity: { "@id": `${t.url}#models` },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "홈", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "브랜드", item: absoluteUrl("/brands") },
        { "@type": "ListItem", position: 3, name: hub.label, item: t.url },
      ],
    },
    {
      "@type": "ItemList",
      "@id": `${t.url}#models`,
      name: `${hub.label} 모델`,
      numberOfItems: hub.total,
      itemListElement: hub.models.map((model, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: model.name,
        url: absoluteUrl(modelPath(model.slug, "ko")),
      })),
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

  return (
    <>
      <JsonLdScript graph={graph} />
      <main className="mx-auto min-h-screen max-w-4xl px-4 pb-12 pt-6">
        <nav aria-label="breadcrumb" className="text-xs text-muted-foreground">
          <ol className="flex flex-wrap items-center gap-1">
            <li><a href="/" className="hover:text-foreground">홈</a></li>
            <li aria-hidden="true">/</li>
            <li><a href="/brands" className="hover:text-foreground">브랜드</a></li>
            <li aria-hidden="true">/</li>
            <li className="text-foreground">{hub.label}</li>
          </ol>
        </nav>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">
          {hub.label} 모델 중고 시세·스펙
          {hub.latin && <span className="ml-2 text-base font-normal text-muted-foreground">{hub.latin}</span>}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-foreground">
          퍼모위키에 등록된 {hub.label} 모델은 {hub.total.toLocaleString("ko-KR")}개입니다({split}).
          {bands.length > 0 && (
            <> 중고 시세 참고 범위는 모델에 따라 {formatKrw(Math.min(...bands.map((b) => b[0])))}~{formatKrw(Math.max(...bands.map((b) => b[1])))}입니다.</>
          )}
          {latest && <> 자료 최근 갱신일은 <time dateTime={latest}>{latest}</time>(한국 시간)입니다.</>}
          {merged && <> {merged}</>}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          시세는 참고용 추정 범위이며 실제 거래 완료 가격이 아닙니다. 빈 칸은 아직 확인하지 못한 값입니다.{" "}
          <a className="whitespace-nowrap py-1 font-medium underline" href="/about">자료·시세 산정 기준</a>
        </p>

        {hub.categories.map((group) => (
          <section key={group.category} id={group.category} className="mt-8 scroll-mt-20">
            <h2 className="text-lg font-semibold text-foreground">
              {hub.label} {group.noun}{" "}
              <span className="text-sm font-normal text-muted-foreground">({group.models.length.toLocaleString("ko-KR")}개)</span>
            </h2>
            <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full min-w-[44rem] border-collapse text-sm">
                <caption className="sr-only">{hub.label} {group.noun} 모델별 중고 시세와 주요 스펙</caption>
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-muted-foreground dark:border-slate-800 dark:bg-slate-900">
                    <th scope="col" className="px-3 py-2 font-medium">모델</th>
                    <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">중고 시세 참고 범위</th>
                    <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">신품가</th>
                    <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">공식 주행거리</th>
                    <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">무게</th>
                    <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">출시</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {group.models.map((model) => (
                    <tr key={model.slug}>
                      <th scope="row" className="px-3 py-2 text-left font-medium">
                        <a href={modelPath(model.slug, "ko")} className="inline-flex min-h-8 items-center text-blue-700 hover:underline dark:text-blue-400">
                          {model.name}
                        </a>
                        {model.discontinued && <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">단종</span>}
                      </th>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-foreground">{bandText(model.usedBand) ?? "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-foreground">{formatKrw(model.original) ?? "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-foreground">{model.range !== null ? `${storedNumber(model.range)}km` : "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-foreground">{model.weight !== null ? `${storedNumber(model.weight)}kg` : "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-foreground">{model.year !== null ? `${model.year}년` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {group.category !== "" && categoryNoun(group.category) !== "기타" && (
              <p className="mt-2 text-sm">
                <a href={`/categories/${group.category}`} className="inline-flex min-h-8 items-center text-blue-700 hover:underline dark:text-blue-400">
                  {group.noun} 전체 모델 보기 →
                </a>
              </p>
            )}
          </section>
        ))}

        <div className="mt-8">
          <ModelFaq items={faqs} title={`${hub.label} 자주 묻는 질문`} />
        </div>

        {others.length > 0 && (
          <nav aria-label="다른 브랜드" className="mt-8">
            <h2 className="text-lg font-semibold text-foreground">다른 브랜드</h2>
            <ul className="mt-2 flex flex-wrap gap-2 text-sm">
              {others.map((other) => (
                <li key={other.key}>
                  <a href={other.path} className="inline-flex min-h-11 items-center rounded-full border border-slate-200 bg-white px-4 text-foreground hover:border-blue-300 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900">
                    {other.label} <span className="ml-1 text-xs text-muted-foreground">{other.total}</span>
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
      </main>
    </>
  );
}
