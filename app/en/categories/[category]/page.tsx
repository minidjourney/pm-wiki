import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEFAULT_OG_IMAGE_EN, SITE_URL } from "@/lib/site";
import { CATEGORY_LABELS, displayModelNameWithoutBrand, hreflangLanguages } from "@/lib/locale";
import {
  groupModelIndex,
  indexLinkTextEn,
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
  kickboard: "e-kickboard",
  ebike: "e-bike",
  scooter: "e-scooter",
  unicycle: "electric unicycle",
};

function texts(category: ModelCategory) {
  const label = CATEGORY_LABELS.en[category] ?? NOUN[category];
  return {
    label,
    title: `${label} models — used prices & specs`,
    description: `Every ${NOUN[category]} model on Pumo Wiki, grouped by brand. Open a model for used prices, specs and known issues.`,
    url: `${SITE_URL}/en/categories/${category}`,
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
      locale: "en_US",
      url: t.url,
      siteName: "Pumo Wiki",
      title: t.title,
      description: t.description,
      images: [DEFAULT_OG_IMAGE_EN],
    },
    twitter: { card: "summary_large_image", title: t.title, description: t.description, images: [DEFAULT_OG_IMAGE_EN.url] },
    // An empty category (no published model yet) stays out of search results.
    ...(rows.length === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function EnCategoryIndexPage({ params }: Props) {
  const { category } = await params;
  if (!isModelCategory(category)) return notFound();
  const t = texts(category);
  // Rows are read with category = <c> exactly (the four values in the data, 2026-12-01).
  const rows = await loadModelIndex(category);
  const groups = groupModelIndex(
    rows,
    (row) => indexLinkTextEn(row, displayModelNameWithoutBrand(row, "en")),
    { locale: "en" }
  );

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 pb-12 pt-6">
      <nav aria-label="breadcrumb" className="text-xs text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <a href="/en" className="hover:text-foreground">Home</a>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <a href="/en/models" className="hover:text-foreground">All models</a>
          </li>
          <li aria-hidden="true">/</li>
          <li className="text-foreground">{t.label}</li>
        </ol>
      </nav>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">{t.label} models</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {rows.length === 0
          ? `No published ${NOUN[category]} models yet. Browse the other types.`
          : `${rows.length.toLocaleString("en-US")} ${NOUN[category]} models on Pumo Wiki, grouped by brand. Open a model for used prices, specs and known issues.`}
      </p>
      <nav aria-label="Other types" className="mt-4 flex flex-wrap gap-2">
        {MODEL_CATEGORIES.filter((other) => other !== category).map((other) => (
          <a
            key={other}
            href={`/en/categories/${other}`}
            className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-4 text-sm text-foreground hover:bg-slate-50"
          >
            {CATEGORY_LABELS.en[other] ?? NOUN[other]}
          </a>
        ))}
        <a
          href="/en/models"
          className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-400"
        >
          All models →
        </a>
      </nav>
      {rows.length > 0 && <ModelIndexList groups={groups} locale="en" categoryHeadings={false} />}
    </main>
  );
}
