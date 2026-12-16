/**
 * Search scope switches (Korea first).
 *
 * English pages stay reachable through the language switcher. While
 * ENGLISH_SEARCH_ENABLED is false they are kept out of search:
 *   - every /en page answers `noindex, follow` (app/en/layout.tsx, app/en/page.tsx),
 *   - no /en URL is listed in the sitemap (app/sitemap.ts),
 *   - pages publish no KO/EN hreflang pair (lib/locale.ts hreflangLanguages).
 * Set it to true to offer the English pages to search engines again.
 *
 * No runtime imports, so middleware and plain `node --test` can both load it.
 */
export const ENGLISH_SEARCH_ENABLED: boolean = false;

/** Robots for /en pages. `undefined` means "no robots tag" (indexable by default). */
export const ENGLISH_PAGE_ROBOTS: { index: false; follow: true } | undefined =
  ENGLISH_SEARCH_ENABLED ? undefined : { index: false, follow: true };

/**
 * Automatic language choice on the first screen from Accept-Language or the visitor's
 * country. Off: a visitor without a saved language choice stays on the URL requested.
 * A choice saved by the language switcher is still honoured (middleware.ts).
 */
export const AUTO_LOCALE_REDIRECT_ENABLED: boolean = false;

/**
 * Blog listing switch (owner decision 2026-12-16).
 *
 * The blog holds one thin post (three sentences, a list image that fails to load, spec cards
 * that never render). While BLOG_LISTED is false the blog opens by address only:
 *   - /blog and every /blog/<slug> answer `noindex, follow` (app/(ko)/blog/page.tsx, [slug]/page.tsx),
 *   - /blog is not listed in the sitemap (app/sitemap.ts, through inSearchScope),
 *   - posts are not offered in the RSS feed (app/rss.xml/route.ts),
 *   - the footer has no blog link (components/layout/SiteFooter.tsx).
 * Set it to true to bring all four back.
 */
export const BLOG_LISTED: boolean = false;

/** Robots for blog pages. `undefined` means "no robots tag" (indexable by default). */
export const BLOG_PAGE_ROBOTS: { index: false; follow: true } | undefined =
  BLOG_LISTED ? undefined : { index: false, follow: true };

/** True for the English home and anything below `/en/`. */
export function isEnglishPath(pathname: string): boolean {
  return pathname === "/en" || pathname.startsWith("/en/");
}

/** True for the blog list and anything below `/blog/`. */
export function isBlogPath(pathname: string): boolean {
  return pathname === "/blog" || pathname.startsWith("/blog/");
}

/**
 * Whether a URL may be offered to search engines (sitemap filter).
 * Accepts an absolute URL or a path; anything else is left in scope.
 */
export function inSearchScope(
  url: string,
  englishEnabled: boolean = ENGLISH_SEARCH_ENABLED,
  blogListed: boolean = BLOG_LISTED
): boolean {
  let pathname = url;
  try {
    pathname = new URL(url).pathname;
  } catch {
    // Not an absolute URL: judge the value as a path.
  }
  if (!englishEnabled && isEnglishPath(pathname)) return false;
  if (!blogListed && isBlogPath(pathname)) return false;
  return true;
}
