/**
 * RSS 2.0 XML builder. Pure functions only (no runtime imports), so it can be
 * tested with plain `node --test`.
 *
 * - Items are newest first (items without a readable date go last), capped at
 *   RSS_MAX_ITEMS.
 * - All text is XML-escaped (& < > " '); characters XML 1.0 cannot carry are dropped.
 * - Channel, self and item links must start with RSS_SITE_ORIGIN; otherwise throws.
 */

/** Origin every feed link must start with. Must equal SITE_URL in lib/site.ts (tested). */
export const RSS_SITE_ORIGIN = "https://www.pmwiki.kr";

/** Maximum items per feed (models + blog posts together). */
export const RSS_MAX_ITEMS = 50;

export type RssChannel = {
  title: string;
  link: string;
  description: string;
  language: string;
  /** The feed's own URL (atom:link rel="self"). */
  selfLink: string;
};

export type RssItem = {
  title: string;
  /** Absolute URL. Also used as the guid (isPermaLink="true"). */
  link: string;
  description: string;
  /** Sort and pubDate source (ISO string or similar). Unreadable -> no pubDate, sorted last. */
  date: string | null | undefined;
  /** Optional HTML body, written as <content:encoded> in a CDATA section (Naver asks for the body in RSS). */
  contentHtml?: string | null;
};

// Code points XML 1.0 does not allow. The `u` flag matches surrogate pairs as one
// code point, so only lone surrogates are removed.
const XML_INVALID_CHAR = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

/** Remove characters XML 1.0 cannot carry (control chars, lone surrogates). */
export function stripInvalidXmlChars(text: string): string {
  return text.replace(XML_INVALID_CHAR, "");
}

/** Make text safe for XML element content and attribute values. */
export function escapeXml(text: string): string {
  return stripInvalidXmlChars(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Text for a CDATA section: invalid XML characters dropped, and any "]]>" split so it cannot
 * end the section early.
 */
export function cdataSafe(text: string): string {
  return stripInvalidXmlChars(text).split("]]>").join("]]]]><![CDATA[>");
}

/** RFC 822 date, e.g. "Wed, 25 Nov 2026 01:02:03 GMT". Returns null when unreadable. */
export function toRfc822(value: string | Date | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const time = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toUTCString() : null;
}

function assertOwnUrl(url: string, label: string): void {
  if (!url.startsWith(`${RSS_SITE_ORIGIN}/`)) {
    throw new Error(`[rss] ${label} link must start with ${RSS_SITE_ORIGIN}/: ${url}`);
  }
}

function timeOf(date: string | null | undefined): number {
  if (!date) return Number.NEGATIVE_INFINITY;
  const time = Date.parse(date);
  return Number.isFinite(time) ? time : Number.NEGATIVE_INFINITY;
}

/** Newest first; equal times are ordered by link so the output is deterministic. */
function newestFirst(a: RssItem, b: RssItem): number {
  const ta = timeOf(a.date);
  const tb = timeOf(b.date);
  if (ta !== tb) return ta < tb ? 1 : -1;
  if (a.link === b.link) return 0;
  return a.link < b.link ? -1 : 1;
}

export function buildRssXml(
  channel: RssChannel,
  items: readonly RssItem[],
  generatedAt: Date
): string {
  if (!Number.isFinite(generatedAt.getTime())) {
    throw new Error("[rss] generatedAt is not a valid date");
  }
  assertOwnUrl(channel.link, "channel");
  assertOwnUrl(channel.selfLink, "self");
  for (const item of items) assertOwnUrl(item.link, "item");

  const kept = [...items].sort(newestFirst).slice(0, RSS_MAX_ITEMS);
  const out: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">',
    "  <channel>",
    `    <title>${escapeXml(channel.title)}</title>`,
    `    <link>${escapeXml(channel.link)}</link>`,
    `    <description>${escapeXml(channel.description)}</description>`,
    `    <language>${escapeXml(channel.language)}</language>`,
    `    <lastBuildDate>${generatedAt.toUTCString()}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(channel.selfLink)}" rel="self" type="application/rss+xml" />`,
  ];
  for (const item of kept) {
    out.push("    <item>");
    out.push(`      <title>${escapeXml(item.title)}</title>`);
    out.push(`      <link>${escapeXml(item.link)}</link>`);
    out.push(`      <guid isPermaLink="true">${escapeXml(item.link)}</guid>`);
    const pubDate = toRfc822(item.date);
    if (pubDate) out.push(`      <pubDate>${pubDate}</pubDate>`);
    out.push(`      <description>${escapeXml(item.description)}</description>`);
    if (item.contentHtml) {
      out.push(`      <content:encoded><![CDATA[${cdataSafe(item.contentHtml)}]]></content:encoded>`);
    }
    out.push("    </item>");
  }
  out.push("  </channel>", "</rss>");
  return `${out.join("\n")}\n`;
}
