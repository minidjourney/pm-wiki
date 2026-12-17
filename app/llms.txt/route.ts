import { SITE_URL } from "@/lib/site";
import { buildBrandHubs, categoryStats } from "@/lib/hub-catalog";
import { loadHub } from "@/lib/hub-source";
import { buildLlmsTxt } from "@/lib/llms-txt";
import { guidePath, listGuides } from "@/lib/guides";
import { MODEL_CATEGORIES } from "@/lib/model-index";

// A plain-text guide to the site for AI assistants (lib/llms-txt.ts). Rebuilt hourly from the
// shared hub list. A failed read throws, so the last good copy keeps being served.
export const revalidate = 3600;

export async function GET() {
  const hub = await loadHub();
  const body = buildLlmsTxt({
    siteUrl: SITE_URL,
    site: categoryStats(hub),
    categories: MODEL_CATEGORIES.map((category) => categoryStats(hub, category)),
    hubs: buildBrandHubs(hub),
    guides: listGuides().map((guide) => ({ path: guidePath(guide.slug, "ko"), title: guide.title.ko, description: guide.description.ko })),
  });
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
