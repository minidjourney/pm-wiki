import { SITE_URL } from "@/lib/site";
import { absoluteUrl, modelSearchTitle, modelVariantTitle, type FaqItem } from "@/lib/seo";
import { modelModified } from "@/lib/model-date";
import { modelPath } from "@/lib/locale-routing";
import { categoryCrumb } from "@/lib/model-breadcrumb";
import { displayManufacturer, displayModelNameWithoutBrand, displayModelName } from "@/lib/locale";

import { modelSpecs } from "@/lib/model-specs";

export function JsonLd({
  model,
  faqs,
  locale = "ko",
  brandCrumb = null,
}: {
  model: any;
  faqs: FaqItem[];
  locale?: "ko" | "en";
  /** Brand level of the visible breadcrumb (Korean page: its brand hub). Same label and path as on screen. */
  brandCrumb?: { label: string; path: string } | null;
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
  const modelTitle = modelVariantTitle(model, isEn ? "en" : "ko");
  // Same levels as the visible breadcrumb: home → category page → (brand page) → this model.
  const crumb = categoryCrumb(model.category, isEn ? "en" : "ko");
  const crumbs: Array<{ name: string; item: string }> = [
    { name: isEn ? "Home" : "홈", item: homeUrl },
    ...(crumb ? [{ name: crumb.label, item: absoluteUrl(crumb.path) }] : []),
    ...(brandCrumb ? [{ name: brandCrumb.label, item: absoluteUrl(brandCrumb.path) }] : []),
    { name: isEn ? displayModelNameWithoutBrand(model,"en") : displayModelName(model,"ko"), item: pageUrl },
  ];

  // Organization/WebSite are emitted once per page by the layout (SiteDocument); this graph only
  // references the WebSite by @id.
  const graph: Record<string, unknown>[] = [
    {
      "@type": "WebPage",
      "@id": webpageId,
      url: pageUrl,
      name: modelSearchTitle(model, isEn ? "en" : "ko"),
      datePublished: modelModified(model.created_at),
      dateModified: modelModified(model.updated_at),
      isPartOf: { "@id": websiteId },
      publisher: { "@id": `${SITE_URL}/#organization` },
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
      image: typeof model.image_url === "string" && model.image_url && !model.image_url.includes("placeholder") ? [model.image_url] : undefined,
      description: modelSearchTitle(model, isEn ? "en" : "ko"),
      sku: model.slug,
      brand: {
        "@type": "Brand",
        name: mfr,
      },
      // The kind as the page names it ("전동킥보드" / "E-Kickboard"), not the internal key.
      category: crumb?.label ?? model.category,
      additionalProperty: modelSpecs(model, isEn ? "en" : "ko").map(spec=>({"@type":"PropertyValue",name:spec.label,value:spec.value})),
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
