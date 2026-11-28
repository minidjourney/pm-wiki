/**
 * RSS items from public model and blog rows.
 *
 * Titles, descriptions and links come from the same functions the pages use,
 * so the feed does not invent new rules:
 * - Model: title = brandedModelTitle(ko) + MODEL_TITLE_SUFFIX (the same string the
 *   model page passes to metadata), description = buildModelDescription,
 *   link = absoluteUrl(modelPath(slug, "ko")), date = updated_at (else created_at).
 * - Blog: title = post title, description = post title (the blog page's meta
 *   description rule), link = absoluteUrl(/blog/<encoded slug>), date = created_at.
 */
import { SITE_URL } from "@/lib/site";
import { brandedModelTitle } from "@/lib/locale";
import { absoluteUrl, buildModelDescription } from "@/lib/seo";
import { modelPath } from "@/lib/locale-routing";
import { buildRssXml, type RssChannel, type RssItem } from "@/lib/rss-xml";

/** Only the model columns the feed needs (no body or photo columns: keeps the read small). */
export const RSS_MODEL_SELECT =
  "slug,model_name,manufacturer,one_line_summary,used_price_min,used_price_max,range_official,weight,created_at,updated_at";

export const RSS_BLOG_SELECT = "slug,title,created_at";

/** Suffix the model page appends to its title (see app/(ko)/models/[slug]/page.tsx). */
export const MODEL_TITLE_SUFFIX = " 중고가·스펙·고질병";

export const RSS_CHANNEL: RssChannel = {
  title: "퍼모위키",
  link: `${SITE_URL}/`,
  description:
    "전동킥보드·전기자전거·외발휠의 중고 시세, 스펙, 고질병, 직거래 체크리스트를 정리한 퍼모위키의 최신 모델과 블로그 글",
  language: "ko",
  selfLink: `${SITE_URL}/rss.xml`,
};

export type RssModelRow = {
  slug: string;
  model_name: string;
  manufacturer?: string | null;
  one_line_summary?: string | null;
  used_price_min?: number | null;
  used_price_max?: number | null;
  range_official?: number | null;
  weight?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type RssBlogRow = {
  slug: string;
  title: string;
  created_at?: string | null;
};

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/** Shape check: a non-list or a row missing a required column throws (no partial feed). */
export function parseModelRows(raw: unknown): RssModelRow[] {
  if (!Array.isArray(raw)) throw new Error("[rss] model read result is not a list");
  return raw.map((value) => {
    const row = value as Partial<RssModelRow> | null;
    if (!row || !isText(row.slug) || !isText(row.model_name)) {
      throw new Error("[rss] model row has no slug or model_name");
    }
    return row as RssModelRow;
  });
}

export function parseBlogRows(raw: unknown): RssBlogRow[] {
  if (!Array.isArray(raw)) throw new Error("[rss] blog read result is not a list");
  return raw.map((value) => {
    const row = value as Partial<RssBlogRow> | null;
    if (!row || !isText(row.slug) || !isText(row.title)) {
      throw new Error("[rss] blog row has no slug or title");
    }
    return row as RssBlogRow;
  });
}

export function modelRssItem(row: RssModelRow): RssItem {
  return {
    title: `${brandedModelTitle(row, "ko")}${MODEL_TITLE_SUFFIX}`,
    link: absoluteUrl(modelPath(row.slug, "ko")),
    description: buildModelDescription(row),
    date: row.updated_at || row.created_at || null,
  };
}

export function blogRssItem(row: RssBlogRow): RssItem {
  return {
    title: row.title,
    link: absoluteUrl(`/blog/${encodeURIComponent(row.slug)}`),
    description: row.title,
    date: row.created_at || null,
  };
}

/**
 * Model and blog read results -> RSS 2.0 XML.
 * Zero published models throws: "no rows" cannot be told apart from a failed read
 * that looks empty, so an empty feed is never produced as a good result.
 */
export function buildRssFeedXml(modelRaw: unknown, blogRaw: unknown, generatedAt: Date): string {
  const models = parseModelRows(modelRaw);
  const posts = parseBlogRows(blogRaw);
  if (models.length === 0) {
    throw new Error("[rss] no published models; refusing to build an empty feed");
  }
  const items: RssItem[] = [...models.map(modelRssItem), ...posts.map(blogRssItem)];
  return buildRssXml(RSS_CHANNEL, items, generatedAt);
}
