import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase/url";
import { RSS_MAX_ITEMS } from "@/lib/rss-xml";
import { RSS_BLOG_SELECT, RSS_MODEL_SELECT, buildRssFeedXml } from "@/lib/rss-items";
import { BLOG_LISTED } from "@/lib/search-scope";

// Rebuild hourly, same cadence as sitemap.ts. A read error must throw: Next then
// keeps serving the last successful feed. An empty or partial feed must never be
// cached as a success (in 2026-10 a DB read error was served as "model not found").
export const revalidate = 3600;

const getSupabase = () => createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export async function GET() {
  const supabase = getSupabase();

  // The newest N models are enough: the newest N of the merged list always come
  // from the top N of each list.
  const { data: models, error: modelError } = await supabase
    .from("pm_models")
    .select(RSS_MODEL_SELECT)
    .eq("status", "published")
    .order("updated_at", { ascending: false, nullsFirst: false })
    .limit(RSS_MAX_ITEMS);
  if (modelError) throw new Error(`[rss] model query failed: ${modelError.message}`);

  // While the blog is unlisted (lib/search-scope.ts BLOG_LISTED) its posts are not offered here
  // either: no read, no item. When listed, a read error still throws like the model read.
  let posts: unknown = [];
  if (BLOG_LISTED) {
    const { data, error: blogError } = await supabase
      .from("blog_posts")
      .select(RSS_BLOG_SELECT)
      .order("created_at", { ascending: false, nullsFirst: false })
      .limit(RSS_MAX_ITEMS);
    if (blogError) throw new Error(`[rss] blog query failed: ${blogError.message}`);
    posts = data;
  }

  return new Response(buildRssFeedXml(models, posts, new Date()), {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
