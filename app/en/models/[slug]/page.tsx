import { modelSpecs } from "@/lib/model-specs";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase/url";
import { DEFAULT_OG_IMAGE_EN } from "@/lib/site";
import type { ReactElement } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient as createStaticClient } from "@supabase/supabase-js";
import {
  Battery,
  Gauge,
  Weight,
  Wrench,
  Zap,
  Plug,
  Activity,
  Timer,
  CircleDashed,
  Octagon,
  Ruler,
  Calendar,
  Clock,
  User,
} from "lucide-react";
import {
  absoluteUrl,
  modelSearchTitle,
  knownDefects,
  buildAnswerCapsuleEn,
  buildModelDescriptionEn,
  buildModelFaqsEn,
} from "@/lib/seo";
import {
  displayModelNameWithoutBrand,
  hreflangLanguages,
  pickLocalizedArray,
  pickLocalizedStringArray,
  pickLocalizedText,
} from "@/lib/locale";
import { decodeSlugParam, modelPath } from "@/lib/locale-routing";
import { uiCopy } from "@/lib/ui-copy";
import { EnModelView } from "./EnModelView";
import { loadRelatedModels } from "@/lib/model-recommendations";

// Same window as the Korean model page (was 5 minutes, rebuilt on almost every crawler visit).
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
      "model_name, model_name_en, sub_model, manufacturer, one_line_summary, one_line_summary_en, used_price_min_usd, used_price_max_usd, original_price_usd, range_official, weight, image_url, category, max_speed, motor_power_rated, motor_power_peak, battery_wh, nominal_voltage, battery_capacity, tire_size, release_year, chronic_defects, chronic_defects_en"
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  // A failed read must not be cached as "Model not found" (ISR keeps the last good page).
  if (error) throw new Error(`[model metadata] query failed: ${error.message}`);
  if (!data) return { title: "Model not found", robots: { index: false, follow: true }, alternates: null };

  const modelForMeta = { ...data, slug };
  const title = modelSearchTitle(modelForMeta, "en");
  const description = buildModelDescriptionEn(modelForMeta);
  const url = absoluteUrl(modelPath(slug, "en"));
  const images = data.image_url ? [{ url: data.image_url }] : [DEFAULT_OG_IMAGE_EN];

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: hreflangLanguages(modelPath(slug, "ko"), modelPath(slug, "en")),
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      url,
      siteName: "Pumo Wiki",
      title,
      description,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: data.image_url ? [data.image_url] : [DEFAULT_OG_IMAGE_EN.url],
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

  const similarModels = await loadRelatedModels(supabase, model, "en");

  const displayName = displayModelNameWithoutBrand(model, "en");
  const t = uiCopy("en");
  const oneLineSummary = pickLocalizedText(
    model.one_line_summary_en,
    model.one_line_summary
  );
  const faqs = buildModelFaqsEn(model, displayName);
  const answerCapsule = buildAnswerCapsuleEn(model, displayName);

  const defects = knownDefects(model, "en");
  const checklist = pickLocalizedArray(model.used_checklist_en, model.used_checklist) as any[];
  const pros = pickLocalizedStringArray(model.pros_en, model.pros);
  const cons = pickLocalizedStringArray(model.cons_en, model.cons);
  const brakeType = pickLocalizedText(model.brake_type_en, model.brake_type);
  const suspensionType = pickLocalizedText(model.suspension_type_en, model.suspension_type);
  const batteryCheckMethod = pickLocalizedText(
    model.battery_check_method_en,
    model.battery_check_method
  );
  const dimensions = pickLocalizedText(model.dimensions_en, model.dimensions);
  const chargerSpec = pickLocalizedText(model.charger_spec_en, model.charger_spec);

  const icons: Record<string,ReactElement> = {release_year:<Calendar className="size-3.5" />,max_speed:<Timer className="size-3.5" />,range_official:<Gauge className="size-3.5" />,motor_power_rated:<Activity className="size-3.5" />,motor_power_peak:<Zap className="size-3.5" />,battery_wh:<Battery className="size-3.5" />,battery_detail:<Plug className="size-3.5" />,charge_time:<Clock className="size-3.5" />,max_load:<User className="size-3.5" />,weight:<Weight className="size-3.5" />,tire_size:<CircleDashed className="size-3.5" />,brake_type:<Octagon className="size-3.5" />,suspension_type:<Wrench className="size-3.5" />,dimensions:<Ruler className="size-3.5" />};
  const specCards = modelSpecs(model, "en").map(spec=>({...spec,icon:icons[spec.key]}));

  return (
    <EnModelView
      model={model}
      displayName={displayName}
      t={t}
      oneLineSummary={oneLineSummary}
      answerCapsule={answerCapsule}
      faqs={faqs}
      defects={defects}
      checklist={checklist}
      pros={pros}
      cons={cons}
      brakeType={brakeType}
      suspensionType={suspensionType}
      batteryCheckMethod={batteryCheckMethod}
      chargerSpec={chargerSpec}
      dimensions={dimensions}
      specCards={specCards}
      similarModels={similarModels}
    />
  );
}

// 전체 모델을 빌드하지 않고, 첫 방문에 만든 저장본을 기존 주기로 재생성한다.
export function generateStaticParams() {
  return [];
}
