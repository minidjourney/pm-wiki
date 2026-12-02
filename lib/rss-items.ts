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
import { buildRssXml, escapeXml, type RssChannel, type RssItem } from "@/lib/rss-xml";

/** Only the model columns the feed needs (no body or photo columns: keeps the read small). */
export const RSS_MODEL_SELECT =
  "slug,model_name,manufacturer,one_line_summary,used_price_min,used_price_max,range_official,weight,max_speed,motor_power_rated,motor_power_peak,battery_wh,nominal_voltage,battery_capacity,tire_size,created_at,updated_at";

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
  max_speed?: number | null;
  motor_power_rated?: number | null;
  motor_power_peak?: number | null;
  battery_wh?: number | null;
  nominal_voltage?: number | null;
  battery_capacity?: number | null;
  tire_size?: number | null;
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

/** Positive finite number, else null (0, negatives, NaN and non-numbers are "no value"). */
function positive(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null;
}

/** 1234567 -> "1,234,567" (fixed format, no locale data needed). */
function groupDigits(n: number): string {
  const [int, frac] = String(n).split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return frac ? `${grouped}.${frac}` : grouped;
}

/**
 * Short HTML body for <content:encoded>: summary, used price band and the spec lines the page
 * shows (same labels and units as the model JSON-LD). Only values that exist are listed; all text
 * is escaped. Nothing new is claimed: every value is a column the model page already shows.
 */
export function modelRssContentHtml(row: RssModelRow, title: string, link: string): string {
  const lines: string[] = [];
  const add = (label: string, value: string | null) => {
    if (value) lines.push(`<li>${escapeXml(label)}: ${escapeXml(value)}</li>`);
  };
  const min = positive(row.used_price_min);
  const max = positive(row.used_price_max);
  // Only a sane band (min <= max); a reversed pair is a data error and is left out.
  add("중고 시세(퍼모위키 참고 구간)", min && max && min <= max ? `약 ${groupDigits(min)}원~${groupDigits(max)}원` : null);
  const unit = (value: unknown, suffix: string) => {
    const n = positive(value);
    return n ? `${groupDigits(n)}${suffix}` : null;
  };
  add("공식 주행거리", unit(row.range_official, "km"));
  add("최고 속도", unit(row.max_speed, "km/h"));
  add("정격 출력", unit(row.motor_power_rated, "W"));
  add("최대 출력", unit(row.motor_power_peak, "W"));
  add("배터리", unit(row.battery_wh, "Wh"));
  const volt = positive(row.nominal_voltage);
  const ah = positive(row.battery_capacity);
  add("배터리 상세", volt && ah ? `${groupDigits(volt)}V ${groupDigits(ah)}Ah` : null);
  add("무게", unit(row.weight, "kg"));
  add("타이어", unit(row.tire_size, "인치"));

  const parts: string[] = [];
  const summary = typeof row.one_line_summary === "string" ? row.one_line_summary.trim() : "";
  if (summary) parts.push(`<p>${escapeXml(summary)}</p>`);
  if (lines.length > 0) parts.push(`<ul>${lines.join("")}</ul>`);
  parts.push(
    `<p><a href="${escapeXml(link)}">${escapeXml(title)}</a> — 스펙, 장단점, 중고 직거래 체크리스트는 퍼모위키 모델 페이지에서 볼 수 있습니다.</p>`
  );
  return parts.join("\n");
}

export function modelRssItem(row: RssModelRow): RssItem {
  const title = `${brandedModelTitle(row, "ko")}${MODEL_TITLE_SUFFIX}`;
  const link = absoluteUrl(modelPath(row.slug, "ko"));
  return {
    title,
    link,
    description: buildModelDescription(row),
    date: row.updated_at || row.created_at || null,
    contentHtml: modelRssContentHtml(row, brandedModelTitle(row, "ko"), link),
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
