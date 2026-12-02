import { SITE_URL } from "@/lib/site";
import { absoluteUrl, type FaqItem } from "@/lib/seo";
import { modelPath } from "@/lib/locale-routing";
import { categoryCrumb } from "@/lib/model-breadcrumb";
import { brandedModelTitle, displayManufacturer } from "@/lib/locale";

function additionalProperties(model: any) {
  const props: { "@type": "PropertyValue"; name: string; value: string }[] = [];
  const push = (name: string, value: unknown, suffix = "") => {
    if (value == null || value === "") return;
    props.push({ "@type": "PropertyValue", name, value: `${value}${suffix}` });
  };
  push("공식 주행거리", model.range_official, "km");
  push("최고 속도", model.max_speed, "km/h");
  push("정격 출력", model.motor_power_rated, "W");
  push("최대 출력", model.motor_power_peak, "W");
  push("배터리", model.battery_wh, "Wh");
  if (model.nominal_voltage && model.battery_capacity) {
    push("배터리 상세", `${model.nominal_voltage}V ${model.battery_capacity}Ah`);
  }
  push("무게", model.weight, "kg");
  push("최대 하중", model.max_load, "kg");
  push("타이어", model.tire_size, "인치");
  push("브레이크", model.brake_type);
  push("서스펜션", model.suspension_type);
  push("출시 연도", model.release_year);
  if (model.pm_score != null) push("퍼모 스코어", model.pm_score);
  return props;
}

export function JsonLd({
  model,
  faqs,
  locale = "ko",
}: {
  model: any;
  faqs: FaqItem[];
  locale?: "ko" | "en";
}) {
  const isEn = locale === "en";
  // Same encoded URL as the page canonical (slugs may contain spaces).
  const pageUrl = absoluteUrl(modelPath(String(model.slug), isEn ? "en" : "ko"));
  const homeUrl = isEn ? absoluteUrl("/en") : SITE_URL;
  const websiteId = `${SITE_URL}/#website`;
  const webpageId = `${pageUrl}#webpage`;
  const productId = `${pageUrl}#product`;
  // EN names the brand the EN page shows (Latin, e.g. "알톤" → "Alton"); KO keeps the stored name.
  const mfr = isEn ? displayManufacturer(model.manufacturer, "en") || String(model.manufacturer ?? "") : model.manufacturer;
  // Same brand-once name as the page title (e.g. "킹송" + "킹송 S16 Pro …" → "킹송 S16 Pro …", not "킹송 킹송 …").
  const modelTitle = brandedModelTitle(model, isEn ? "en" : "ko");
  // Same levels as the visible breadcrumb: home → category page → this model.
  const crumb = categoryCrumb(model.category, isEn ? "en" : "ko");
  const crumbs: Array<{ name: string; item: string }> = [
    { name: isEn ? "Home" : "홈", item: homeUrl },
    ...(crumb ? [{ name: crumb.label, item: absoluteUrl(crumb.path) }] : []),
    { name: model.model_name, item: pageUrl },
  ];

  // Organization/WebSite are emitted once per page by the layout (SiteDocument); this graph only
  // references the WebSite by @id.
  const graph: Record<string, unknown>[] = [
    {
      "@type": "WebPage",
      "@id": webpageId,
      url: pageUrl,
      name: isEn
        ? `${modelTitle} used price & specs`
        : `${modelTitle} 중고 시세·스펙`,
      isPartOf: { "@id": websiteId },
      about: { "@id": productId },
      inLanguage: isEn ? "en-US" : "ko-KR",
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((crumb, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: crumb.name,
        item: crumb.item,
      })),
    },
    {
      "@type": "Product",
      "@id": productId,
      name: modelTitle,
      image: model.image_url ? [model.image_url] : undefined,
      description:
        model.one_line_summary ||
        (isEn
          ? `${model.model_name} specs and used fair price`
          : `${model.model_name} 상세 스펙 및 중고 시세`),
      sku: model.slug,
      brand: {
        "@type": "Brand",
        name: mfr,
      },
      category: model.category,
      additionalProperty: additionalProperties(model),
      // No `offers`: Pumo Wiki does not sell these items. The used price band is a reference
      // estimate shown in the page text, not an offer (seller/availability would be untrue).
    },
  ];

  if (faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${pageUrl}#faq`,
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
      isPartOf: { "@id": webpageId },
    });
  }

  const payload = {
    "@context": "https://schema.org",
    "@graph": graph,
  };

  // "<" written as \u003c: text from the database can never close the <script> below (still valid JSON).
  const json = JSON.stringify(payload).replace(/</g, "\\u003c");

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}
