import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE_EN, SITE_URL } from "@/lib/site";
import { displayModelNameWithoutBrand, hreflangLanguages } from "@/lib/locale";
import { groupModelIndex, indexLinkTextEn } from "@/lib/model-index";
import { loadModelIndex } from "@/lib/model-index-source";
import { ModelIndexList } from "@/components/models/ModelIndexList";

// Rebuild hourly like the sitemap. A failed read throws, so ISR keeps serving
// the last good page instead of caching a partial list.
export const revalidate = 3600;

const TITLE = "E-kickboard, e-bike, e-scooter & unicycle models";
const DESCRIPTION =
  "Every personal mobility model on Pumo Wiki, grouped by type and brand. Open a model for used prices, specs and known issues.";
const PAGE_URL = `${SITE_URL}/en/models`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PAGE_URL, languages: hreflangLanguages("/models", "/en/models") },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: PAGE_URL,
    siteName: "Pumo Wiki",
    title: TITLE,
    description: DESCRIPTION,
    images: [DEFAULT_OG_IMAGE_EN],
  },
  // The root layout's Korean twitter title/description would otherwise be inherited.
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE_EN.url] },
};

export default async function EnModelIndexPage() {
  const rows = await loadModelIndex();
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
          <li className="text-foreground">All models</li>
        </ol>
      </nav>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">All models</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {rows.length.toLocaleString("en-US")} personal mobility models on Pumo Wiki, grouped by type and brand. Open a
        model for used prices, specs and known issues.
      </p>
      <nav aria-label="Jump to a type" className="mt-4 flex flex-wrap gap-2">
        {groups.map((group) => (
          <a
            key={group.category}
            href={`#${group.category}`}
            className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-4 text-sm text-foreground hover:bg-slate-50"
          >
            {group.label} {group.count.toLocaleString("en-US")}
          </a>
        ))}
      </nav>
      <ModelIndexList groups={groups} locale="en" />
    </main>
  );
}
