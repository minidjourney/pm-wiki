/**
 * Main navigation: the same links in the header bar (wide screens), the slide-out menu (narrow
 * screens) and the footer. Every entry is a real page address (a hub page), never a filtered view
 * of the home page (`/?category=…`), so each click and each crawl lands on a page with its own
 * title and content. Pure module: tested with plain `node --test`.
 */
export type NavLocale = "ko" | "en" | "ja";
export type NavItem = { href: string; label: string; /** Path prefix that marks this entry as current. */ match: string };

const CATEGORIES = ["kickboard", "ebike", "scooter", "unicycle"] as const;

const LABELS = {
  ko: { kickboard: "전동킥보드", ebike: "전기자전거", scooter: "전동스쿠터", unicycle: "전동 외발휠", brands: "브랜드", guides: "구매 가이드", models: "전체 모델" },
  en: { kickboard: "E-Kickboard", ebike: "E-Bike", scooter: "E-Scooter", unicycle: "E-Unicycle", brands: "", guides: "Guides", models: "All models" },
} as const;

export function siteNav(locale: NavLocale): NavItem[] {
  // The Japanese page is a single stub: it has no sections to navigate to.
  if (locale === "ja") return [];
  const prefix = locale === "en" ? "/en" : "";
  const t = LABELS[locale];
  const items: NavItem[] = CATEGORIES.map((category) => ({
    href: `${prefix}/categories/${category}`,
    label: t[category],
    match: `${prefix}/categories/${category}`,
  }));
  // Brand pages exist in Korean only.
  if (locale === "ko") items.push({ href: "/brands", label: t.brands, match: "/brands" });
  items.push({ href: `${prefix}/guides`, label: t.guides, match: `${prefix}/guides` });
  items.push({ href: `${prefix}/models`, label: t.models, match: `${prefix}/models` });
  return items;
}

/** True when `pathname` is the entry's page or below it. */
export function isCurrentNav(item: NavItem, pathname: string): boolean {
  return pathname === item.match || pathname.startsWith(`${item.match}/`);
}
