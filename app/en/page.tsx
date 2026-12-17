import { createClient } from "@/lib/supabase/server";
import { ModelGrid } from "@/components/home/ModelGrid";
import { CategoryTop10 } from "@/components/home/CategoryTop10";
import { AdSlot } from "@/components/ads/AdSlot";
import type { Metadata } from "next";
import type { RankingSignalScores } from "@/types/database";
import { SITE_URL, DEFAULT_OG_IMAGE_EN } from "@/lib/site";
import { hreflangLanguages } from "@/lib/locale";
import { ENGLISH_PAGE_ROBOTS } from "@/lib/search-scope";
import { buildHomePayload } from "@/lib/home-payload";
import { loadHomeCatalog } from "@/lib/catalog";
import { ModelIndexNav } from "@/components/models/ModelIndexNav";

export const metadata: Metadata = {
  // Same-segment page ignores `app/en/layout.tsx` title.template and would
  // otherwise inherit root `%s | 퍼모위키` — absolute keeps EN home on Pumo Wiki.
  title: {
    absolute: "Personal Mobility Used Prices & Specs | Pumo Wiki",
  },
  description:
    "Compare e-kickboards, e-bikes, scooters, and unicycles — USD price references (where available), specs, and known issues. Pumo Wiki.",
  alternates: {
    canonical: `${SITE_URL}/en`,
    languages: hreflangLanguages("/", "/en"),
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${SITE_URL}/en`,
    siteName: "Pumo Wiki",
    title: "Pumo Wiki | Personal Mobility Used Prices & Specs",
    description:
      "Compare e-kickboards, e-bikes, scooters, and unicycles — used prices, specs, and known issues.",
    images: [DEFAULT_OG_IMAGE_EN],
  },
  robots: ENGLISH_PAGE_ROBOTS ?? { index: true, follow: true },
};

export const revalidate = 3600;


function buildSignalsByModelId(
  rows: Array<
    {
      model_id: string;
      marketplace_score: number | null;
      demand_score: number | null;
      pv_score: number | null;
      ctr_score: number | null;
      as_bonus: number | null;
      review_score: number | null;
    }
  > | null
): Record<string, RankingSignalScores> {
  const map: Record<string, RankingSignalScores> = {};
  for (const row of rows ?? []) {
    map[row.model_id] = {
      marketplace_score: row.marketplace_score,
      demand_score: row.demand_score,
      pv_score: row.pv_score,
      ctr_score: row.ctr_score,
      as_bonus: row.as_bonus,
      review_score: row.review_score,
    };
  }
  return map;
}

export default async function EnglishHome() {
  const supabase = await createClient();
  const { models: publishedModels, signals: signalRows } = await loadHomeCatalog(supabase, "en");

  const signalsByModelId = buildSignalsByModelId(signalRows);
  const home = buildHomePayload(publishedModels, "en", signalsByModelId);

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950" lang="en">
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-blue-50 via-slate-50 to-blue-50/50 px-4 py-16 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 md:py-24">
        <div className="mx-auto max-w-6xl">
          <h1 className="mb-4 text-3xl font-bold tracking-tight text-foreground md:text-4xl lg:text-5xl">
            Find the right personal mobility,
            <br />
            <span className="bg-gradient-to-r from-blue-600 to-blue-800 bg-clip-text text-transparent dark:from-blue-400 dark:to-blue-600">
              Pumo Wiki
            </span>
          </h1>
          <p className="text-lg text-muted-foreground md:text-xl">
            Specs, USD price references (where available), and known issues — in one place.
          </p>
        </div>
        <div className="absolute inset-0 -z-10 opacity-5">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(59,130,246,0.3),transparent_50%)]" />
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 pt-6">
        <AdSlot slot="home-mid" className="min-h-[90px] w-full overflow-hidden rounded-xl" />
      </div>

      <section className="mx-auto max-w-6xl px-4 pt-10 pb-4">
        {publishedModels.length > 0 ? (
          <CategoryTop10
            topByCategory={home.topByCategory}
            locale="en"
          />
        ) : null}
      </section>

      <ModelIndexNav locale="en" className="mx-auto max-w-6xl px-4 pt-6" />

      <section className="mx-auto max-w-6xl px-4 py-12">
        <ModelGrid models={home.grid.cards} totals={home.grid.totals} />
      </section>
    </main>
  );
}
