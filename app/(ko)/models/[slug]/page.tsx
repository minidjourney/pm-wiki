import { modelKeyFacts, modelSpecs } from "@/lib/model-specs";
import { ModelInformationNote } from "@/components/models/ModelInformationNote";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase/url";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient as createStaticClient } from "@supabase/supabase-js";
import {
  ListChecks,
  DollarSign,
  Plug,
  ThumbsUp,
  ThumbsDown,
  AlertTriangle,
  Sparkles,
  Smartphone,
} from "lucide-react";
import { PriceChart } from "@/components/models/PriceChart";
import { UsedMarketSearch } from "@/components/models/UsedMarketSearch";
import { ChecklistAccordion } from "@/components/models/ChecklistAccordion";
import { JsonLd } from "@/components/models/JsonLd";
import { ModelFaq } from "@/components/models/ModelFaq";
import { SimilarModelsRail } from "@/components/models/SimilarModelsRail";
import { KeyFactsTable, PeerComparisonTable, SameBrandLinks, SectionNav, SpecTable } from "@/components/models/ModelBlocks";
import { loadRelatedModels } from "@/lib/model-recommendations";
import { AdSlot } from "@/components/ads/AdSlot";
import { CoupangPartnersSlot } from "@/components/ads/CoupangPartnersSlot";
import { CoupangRails } from "@/components/ads/CoupangRails";
import { isCoupangPartnersEnabled } from "@/lib/coupang";
import {
  absoluteUrl,
  modelSearchTitle,
  knownDefects,
  buildAnswerCapsule,
  buildModelDescription,
  buildModelFaqs,
} from "@/lib/seo";
import { SITE_URL, DEFAULT_OG_IMAGE } from "@/lib/site";
import { displayModelName, hreflangLanguages, shouldShowSubModel } from "@/lib/locale";
import { categoryCrumb } from "@/lib/model-breadcrumb";
import { decodeSlugParam, modelPath } from "@/lib/locale-routing";
import { brandKey, brandPath } from "@/lib/brand";
import { buildBrandHubs, categoryStats, peerComparison, sameBrandModels } from "@/lib/hub-catalog";
import { loadHubOptional } from "@/lib/hub-source";

// Model facts change at most daily; a longer window keeps crawler visits from rebuilding pages.
export const revalidate = 86400;

const getSupabase = () => createStaticClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = decodeSlugParam(rawSlug);
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("pm_models")
    .select(
      "model_name, model_name_en, sub_model, manufacturer, one_line_summary, used_price_min, used_price_max, range_official, weight, image_url, category, max_speed, motor_power_rated, motor_power_peak, battery_wh, nominal_voltage, battery_capacity, tire_size, release_year, chronic_defects"
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  // A failed read must not be cached as "모델 없음" (ISR keeps the last good page).
  if (error) throw new Error(`[model metadata] query failed: ${error.message}`);
  if (!data) return { title: "모델 없음", robots: { index: false, follow: true }, alternates: null };

  const title = modelSearchTitle(data, "ko");
  const description = buildModelDescription(data);
  const url = absoluteUrl(modelPath(slug, "ko"));
  const images = data.image_url ? [{ url: data.image_url }] : [DEFAULT_OG_IMAGE];

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: hreflangLanguages(modelPath(slug, "ko"), modelPath(slug, "en")),
    },
    openGraph: {
      type: "website",
      locale: "ko_KR",
      url,
      siteName: "퍼모위키",
      title,
      description,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: data.image_url ? [data.image_url] : [DEFAULT_OG_IMAGE.url],
    },
  };
}

const CARD = "scroll-mt-20 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm";

export default async function ModelPage({ params }: Props) {
  const { slug: rawSlug } = await params;
  const slug = decodeSlugParam(rawSlug);
  const supabase = getSupabase();
  const { data: model, error } = await supabase
    .from("pm_models")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error) throw new Error(`[model page] query failed: ${error.message}`);
  if (!model) notFound();

  // Both are optional extras with their own time budget: the model's own facts never wait on them.
  // The hub read starts first so the two run side by side.
  const hubPending = loadHubOptional();
  const similarModels = await loadRelatedModels(supabase, model, "ko");
  const hubRows = await hubPending;

  const faqs = buildModelFaqs(model);
  const answerCapsule = buildAnswerCapsule(model);
  const displayName = displayModelName(model, "ko");
  const crumb = categoryCrumb(model.category, "ko");

  const defects = knownDefects(model, "ko");
  const checklist = (Array.isArray(model.used_checklist) ? model.used_checklist : []) as any[];
  const pros = (Array.isArray(model.pros) ? model.pros : []) as string[];
  const cons = (Array.isArray(model.cons) ? model.cons : []) as string[];
  const specs = modelSpecs(model, "ko");

  // Brand page link (shown above the title, in the breadcrumb and in the summary table). The hub
  // label needs the shared list; without it the stored manufacturer name is shown instead.
  const hubs = hubRows ? buildBrandHubs(hubRows) : [];
  const key = brandKey(model.manufacturer, model.category);
  const sameBrand = hubRows ? sameBrandModels(model, hubs) : null;
  const brandLabel = (key && hubs.find((h) => h.key === key)?.label) || (typeof model.manufacturer === "string" ? model.manufacturer.trim() : "");
  const brandCrumb = key && brandLabel ? { label: brandLabel, path: brandPath(key) } : null;
  const stats = hubRows && crumb ? categoryStats(hubRows, String(model.category).trim().toLowerCase()) : null;
  const peers = stats ? peerComparison(model, stats) : [];
  const keyFacts = modelKeyFacts(model, { category: crumb, brand: brandCrumb });
  const hasTips = Boolean(model.charger_spec || model.app_integration_available != null || model.battery_check_method);

  const sections = [
    { id: "summary", label: "요약", show: keyFacts.length > 0 },
    { id: "price", label: "중고 시세", show: true },
    { id: "specs", label: "스펙", show: specs.length > 0 },
    { id: "pros-cons", label: "장단점", show: pros.length > 0 || cons.length > 0 },
    { id: "issues", label: "고질병", show: defects.length > 0 },
    { id: "checklist", label: "체크리스트", show: checklist.length > 0 },
    { id: "compare", label: "비교", show: peers.length > 0 && stats !== null },
    { id: "faq", label: "자주 묻는 질문", show: faqs.length > 0 },
    { id: "brand-models", label: "같은 브랜드", show: Boolean(sameBrand?.models.length) },
  ].filter((section) => section.show);

  return (
    <>
      <JsonLd model={model} faqs={faqs} brandCrumb={brandCrumb} />
      <main className="min-h-screen bg-slate-50/80 pb-12">
        <CoupangRails seed={slug} contentMaxClassName="max-w-3xl">
        <section className="border-b border-slate-100 bg-white px-4 pt-5 pb-5">
          <p className="text-sm font-medium text-muted-foreground">
            {brandCrumb ? (
              <a href={brandCrumb.path} className="py-1 hover:text-foreground hover:underline">{model.manufacturer}</a>
            ) : (
              model.manufacturer
            )}
          </p>
          <h1 className="mt-0.5 text-[1.65rem] font-bold leading-tight tracking-tight text-foreground md:text-3xl">
            {displayName}
            {shouldShowSubModel(displayName, model.sub_model, [model.model_name_en]) && (
              <span className="ml-1.5 text-xl font-normal text-muted-foreground">{model.sub_model}</span>
            )}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-muted-foreground">
              {crumb?.label ?? model.category}
            </span>
            {model.is_discontinued && (
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">단종</span>
            )}
          </div>
          <nav aria-label="breadcrumb" className="mt-3 text-xs text-muted-foreground">
            <ol className="flex flex-wrap items-center gap-1">
              <li>
                <a href={SITE_URL} className="hover:text-foreground">홈</a>
              </li>
              <li aria-hidden="true">/</li>
              {crumb && (
                <>
                  <li>
                    <a href={crumb.path} className="hover:text-foreground">
                      {crumb.label}
                    </a>
                  </li>
                  <li aria-hidden="true">/</li>
                </>
              )}
              {brandCrumb && (
                <>
                  <li>
                    <a href={brandCrumb.path} className="hover:text-foreground">
                      {brandCrumb.label}
                    </a>
                  </li>
                  <li aria-hidden="true">/</li>
                </>
              )}
              <li className="text-foreground">{displayName}</li>
            </ol>
          </nav>
          <p className="mt-4 text-sm leading-relaxed text-foreground" data-speakable="true">
            {answerCapsule}
          </p>
          <ModelInformationNote updatedAt={model.updated_at} locale="ko" />
          {model.one_line_summary && (
            <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/80 p-4">
              <div className="mb-2 flex items-center gap-1.5">
                <Sparkles className="size-4 text-blue-600" />
                <span className="text-sm font-bold text-blue-600">모델 한 줄 요약</span>
              </div>
              <p className="text-base font-medium leading-relaxed text-foreground">{model.one_line_summary}</p>
            </div>
          )}
        </section>

        {model.image_url && !model.image_url.includes('placeholder') && (
          <div className="px-4 pt-6">
            <div className="relative flex w-full items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-b from-slate-100 to-slate-200/50 p-8 shadow-inner dark:from-slate-800/50 dark:to-slate-900/50">
              {/* 뒷배경 은은한 빛 효과 */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-4/5 w-4/5 rounded-full bg-white/60 blur-3xl dark:bg-blue-900/20"></div>
              </div>
              {/* 실제 이미지 */}
              <div className="relative z-10 w-full max-w-[280px] drop-shadow-2xl sm:max-w-[340px]">
                <Image
                  src={model.image_url}
                  alt={displayName}
                  width={800}
                  height={800}
                  className="h-auto w-full object-contain"
                  priority
                />
              </div>
            </div>
          </div>
        )}

        <div className="space-y-6 px-4 pt-6">
          <SectionNav items={sections} />

          <KeyFactsTable name={displayName} facts={keyFacts} />

          <section id="price" className={CARD}>
            <div className="mb-3 flex items-center gap-2">
              <DollarSign className="size-4 text-muted-foreground" />
              <h2 className="text-base font-semibold text-foreground">{displayName} 중고 시세</h2>
            </div>
            <PriceChart originalPrice={model.original_price} usedPriceMin={model.used_price_min} usedPriceMax={model.used_price_max} />
            {isCoupangPartnersEnabled() ? (
              <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                <CoupangPartnersSlot seed={slug} placement="inline" variant="embedded" />
              </div>
            ) : null}
          </section>

          <AdSlot slot="model-mid" className="min-h-[90px] w-full overflow-hidden rounded-xl" />

          <UsedMarketSearch modelName={model.model_name} />

          {specs.length > 0 && (
            <section id="specs" className={CARD}>
              <h2 className="mb-2 text-base font-semibold text-foreground">{displayName} 스펙</h2>
              <SpecTable name={displayName} specs={specs} />
            </section>
          )}

          {hasTips && (
            <section className={CARD}>
              <div className="mb-4 flex items-center gap-2">
                <Plug className="size-4 text-muted-foreground" />
                <h2 className="text-base font-semibold text-foreground">기기 사용 및 관리 팁</h2>
              </div>
              <div className="space-y-3">
                {model.app_integration_available != null && (
                  <div className="flex items-center gap-2">
                    <Smartphone className="size-4 text-muted-foreground" />
                    <span className={model.app_integration_available ? "rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800" : "rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-muted-foreground"}>
                      {model.app_integration_available ? "정품 스마트폰 앱 연동 지원" : "전용 앱 미지원"}
                    </span>
                  </div>
                )}
                {model.charger_spec && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">권장 충전기 스펙</p>
                    <p className="mt-0.5 text-sm font-medium text-foreground">{model.charger_spec}</p>
                  </div>
                )}
                {model.battery_check_method && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">배터리 상태 확인 방법</p>
                    <p className="mt-0.5 text-sm font-medium text-foreground">{model.battery_check_method}</p>
                  </div>
                )}
              </div>
            </section>
          )}

          {(pros.length > 0 || cons.length > 0) && (
            <section id="pros-cons" className={CARD}>
              <h2 className="text-base font-semibold text-foreground mb-4">장점과 단점</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {pros.length > 0 && (
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
                    <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><ThumbsUp className="size-4 text-emerald-600" />장점</h3>
                    <ul className="space-y-1.5 text-sm text-emerald-800">{pros.map((p: string, i: number) => <li key={i}>· {p}</li>)}</ul>
                  </div>
                )}
                {cons.length > 0 && (
                  <div className="rounded-xl border border-red-100 bg-red-50/60 p-4">
                    <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><ThumbsDown className="size-4 text-red-600" />단점</h3>
                    <ul className="space-y-1.5 text-sm text-red-800">{cons.map((c: string, i: number) => <li key={i}>· {c}</li>)}</ul>
                  </div>
                )}
              </div>
            </section>
          )}

          {defects.length > 0 ? (
            <section id="issues" className="scroll-mt-20 rounded-2xl border border-red-100 bg-white p-4 shadow-sm">
              <div className="mb-4 flex items-center gap-2"><AlertTriangle className="size-4 text-red-600" /><h2 className="text-base font-semibold text-foreground">{displayName} 고질병·주의사항</h2></div>
              <ul className="space-y-3">
                {defects.map((defectText: string, i: number) => {
                  return (
                    <li key={i} className="rounded-xl border border-red-200/80 bg-red-50/80 p-4 shadow-sm">
                      <div className="flex items-start gap-2">
                        <span className="mt-0.5 shrink-0 rounded-full bg-red-200 px-2 py-0.5 text-[10px] font-bold text-red-900">주의</span>
                        <p className="text-sm font-medium leading-relaxed text-red-950">{defectText}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : (<p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-muted-foreground dark:bg-slate-900">고질병 자료 미확인. 문제가 없다는 뜻은 아닙니다.</p>)}

          {checklist.length > 0 && (
            <section id="checklist" className={CARD}>
              <div className="mb-2 flex items-center gap-2"><ListChecks className="size-4 text-muted-foreground" /><h2 className="text-base font-semibold text-foreground">중고 직거래 체크리스트</h2></div>
              <ChecklistAccordion items={checklist} />
            </section>
          )}

          {stats && <PeerComparisonTable name={displayName} stats={stats} rows={peers} />}

          <AdSlot slot="model-bottom" className="min-h-[90px] w-full overflow-hidden rounded-xl" />

          <ModelFaq items={faqs} />
          {sameBrand && <SameBrandLinks hub={sameBrand.hub} models={sameBrand.models} />}
          <SimilarModelsRail models={similarModels} locale="ko" />
          {/* Bottom Coupang — after Related; mobile + desktop (no forced rails on mobile) */}
          <CoupangPartnersSlot seed={slug} placement="bottom" />
        </div>
        </CoupangRails>
      </main>
    </>
  );
}

// 전체 모델을 빌드하지 않고, 첫 방문에 만든 저장본을 기존 주기로 재생성한다.
export function generateStaticParams() {
  return [];
}
