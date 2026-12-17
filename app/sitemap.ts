import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase/url";
import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { listGuides } from "@/lib/guides";
import { SITE_URL } from "@/lib/site";
import { listPublishedModels, modelSitemapEntries } from "@/lib/published-models";
import { MODEL_CATEGORIES } from "@/lib/model-index";
import { inSearchScope } from "@/lib/search-scope";
import { brandSitemapEntries, buildBrandHubs } from "@/lib/hub-catalog";
import { loadHubCatalog } from "@/lib/hub-reader";

// Rebuild hourly so newly published models appear without a redeploy. If a
// rebuild throws, Next keeps serving the last successful sitemap.
export const revalidate = 3600;

const getSupabase = () =>
  createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  );

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL;

  const guideEntries: MetadataRoute.Sitemap = listGuides().flatMap((g) => [
    {
      url: `${baseUrl}/guides/${g.slug}`,
      lastModified: new Date(g.publishedAt),
      changeFrequency: "monthly" as const,
      priority: 0.85,
    },
    {
      url: `${baseUrl}/en/guides/${g.slug}`,
      lastModified: new Date(g.publishedAt),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    },
  ]);

  // No lastModified here: the build time is not a content change date.
  const staticUrls: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/en`,
      changeFrequency: "daily",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/guides`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/en/guides`,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/blog`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    // Model index pages: every published model is linked from these.
    {
      url: `${baseUrl}/models`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/en/models`,
      changeFrequency: "daily",
      priority: 0.85,
    },
    // Brand list (Korean only); the brand pages themselves are added below from the catalogue.
    {
      url: `${baseUrl}/brands`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    ...MODEL_CATEGORIES.flatMap((category) => [
      {
        url: `${baseUrl}/categories/${category}`,
        changeFrequency: "daily" as const,
        priority: 0.85,
      },
      {
        url: `${baseUrl}/en/categories/${category}`,
        changeFrequency: "daily" as const,
        priority: 0.8,
      },
    ]),
    {
      url: `${baseUrl}/privacy`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/terms`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    { url: `${baseUrl}/about`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/en/about`, changeFrequency: "monthly", priority: 0.5 },
    ...guideEntries,
  ];

  // Throws on any read problem: a partial sitemap must not be served as a
  // successful one (one unpaged query silently dropped 229 models).
  const models = await listPublishedModels(getSupabase());
  // A read that "succeeds" with zero rows is refused like a failed one (same rule as the RSS feed
  // and the model lists): the catalogue is never legitimately empty, and a sitemap rebuilt without
  // models would replace the good one until the next successful rebuild.
  if (models.length === 0) throw new Error("[sitemap] no published models; refusing to build a sitemap without models");
  // English URLs are listed above and by modelSitemapEntries, then dropped here while
  // English pages are kept out of search (lib/search-scope.ts). One switch brings them back.
  // The same filter drops /blog while the blog is unlisted (BLOG_LISTED in the same file).
  // Brand pages with enough models to be offered for indexing (same rule as the page's own robots
  // tag). Same complete-or-throw read: a failed read keeps the last good sitemap.
  const brands = brandSitemapEntries(baseUrl, buildBrandHubs(await loadHubCatalog(getSupabase())));
  return [...staticUrls, ...brands, ...modelSitemapEntries(baseUrl, models)].filter((entry) => inSearchScope(entry.url));
}
