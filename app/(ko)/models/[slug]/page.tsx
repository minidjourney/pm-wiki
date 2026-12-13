import { modelSpecs } from "@/lib/model-specs";
import { ModelInformationNote } from "@/components/models/ModelInformationNote";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase/url";
import type { ReactElement } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient as createStaticClient } from "@supabase/supabase-js";
import {
  Battery,
  Gauge,
  Weight,
  Wrench,
  CircleAlert,
  ListChecks,
  DollarSign,
  Zap,
  Plug,
  Bluetooth,
  ShieldAlert,
  ThumbsUp,
  ThumbsDown,
  AlertTriangle,
  Sparkles,
  Clock,
  User,
  Smartphone,
  Activity,
  Timer,
  CircleDashed,
  Octagon,
  Ruler,
  Calendar,
} from "lucide-react";
import { PriceChart } from "@/components/models/PriceChart";
import { UsedMarketSearch } from "@/components/models/UsedMarketSearch";
import { ChecklistAccordion } from "@/components/models/ChecklistAccordion";
import { JsonLd } from "@/components/models/JsonLd";
import { ModelFaq } from "@/components/models/ModelFaq";
import { SimilarModelsRail } from "@/components/models/SimilarModelsRail";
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

  const similarModels = await loadRelatedModels(supabase, model, "ko");

  const faqs = buildModelFaqs(model);
  const answerCapsule = buildAnswerCapsule(model);
  const displayName = displayModelName(model, "ko");
  const crumb = categoryCrumb(model.category, "ko");

  const defects = knownDefects(model, "ko");
  const checklist = (Array.isArray(model.used_checklist) ? model.used_checklist : []) as any[];
  const pros = (Array.isArray(model.pros) ? model.pros : []) as string[];
  const cons = (Array.isArray(model.cons) ? model.cons : []) as string[];

  const icons: Record<string,ReactElement> = {release_year:<Calendar className="size-3.5" />,max_speed:<Timer className="size-3.5" />,range_official:<Gauge className="size-3.5" />,motor_power_rated:<Activity className="size-3.5" />,motor_power_peak:<Zap className="size-3.5" />,battery_wh:<Battery className="size-3.5" />,battery_detail:<Plug className="size-3.5" />,charge_time:<Clock className="size-3.5" />,max_load:<User className="size-3.5" />,weight:<Weight className="size-3.5" />,tire_size:<CircleDashed className="size-3.5" />,brake_type:<Octagon className="size-3.5" />,suspension_type:<Wrench className="size-3.5" />,dimensions:<Ruler className="size-3.5" />};
  const specCards = modelSpecs(model, "ko").map(spec=>({...spec,icon:icons[spec.key]}));

  return (
    <>
      <JsonLd model={model} faqs={faqs} />
      <main className="min-h-screen bg-slate-50/80 pb-12">
        <CoupangRails seed={slug} contentMaxClassName="max-w-2xl">
        <section className="border-b border-slate-100 bg-white px-4 pt-5 pb-5">
          <p className="text-sm font-medium text-muted-foreground">{model.manufacturer}</p>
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
          <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <DollarSign className="size-4 text-muted-foreground" />
              <h2 className="text-base font-semibold text-foreground">시세 분석</h2>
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

          <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <h2 className="mb-4 text-base font-semibold text-foreground">핵심 스펙</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {specCards.map((s) => (
                <div key={s.label} className="flex flex-col gap-1 rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    {s.icon}
                    <span className="text-xs font-medium">{s.label}</span>
                  </div>
                  <span className="text-lg font-bold tabular-nums text-foreground">{s.value}</span>
                </div>
              ))}
            </div>
          </section>

          {(model.charger_spec || model.app_integration_available != null || model.battery_check_method) && (
            <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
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
            <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <h2 className="text-base font-semibold text-foreground mb-4">장점 · 단점</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {pros.length > 0 && (
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
                    <div className="mb-2 flex items-center gap-2"><ThumbsUp className="size-4 text-emerald-600" /><span className="text-sm font-semibold">장점</span></div>
                    <ul className="space-y-1.5 text-sm text-emerald-800">{pros.map((p: string, i: number) => <li key={i}>· {p}</li>)}</ul>
                  </div>
                )}
                {cons.length > 0 && (
                  <div className="rounded-xl border border-red-100 bg-red-50/60 p-4">
                    <div className="mb-2 flex items-center gap-2"><ThumbsDown className="size-4 text-red-600" /><span className="text-sm font-semibold">단점</span></div>
                    <ul className="space-y-1.5 text-sm text-red-800">{cons.map((c: string, i: number) => <li key={i}>· {c}</li>)}</ul>
                  </div>
                )}
              </div>
            </section>
          )}

          {defects.length > 0 ? (
            <section className="rounded-2xl border border-red-100 bg-white p-4 shadow-sm">
              <div className="mb-4 flex items-center gap-2"><AlertTriangle className="size-4 text-red-600" /><h2 className="text-base font-semibold text-foreground">고질병 · 주의사항</h2></div>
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
            <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <div className="mb-4 flex items-center gap-2"><ListChecks className="size-4 text-muted-foreground" /><h2 className="text-base font-semibold text-foreground">현장 직거래 체크리스트</h2></div>
              <ChecklistAccordion items={checklist} />
            </section>
          )}

          <AdSlot slot="model-bottom" className="min-h-[90px] w-full overflow-hidden rounded-xl" />

          <ModelFaq items={faqs} />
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
