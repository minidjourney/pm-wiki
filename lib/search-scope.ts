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

/** True for the English home and anything below `/en/`. */
export function isEnglishPath(pathname: string): boolean {
  return pathname === "/en" || pathname.startsWith("/en/");
}

/**
 * Whether a URL may be offered to search engines (sitemap filter).
 * Accepts an absolute URL or a path; anything else is left in scope.
 */
export function inSearchScope(
  url: string,
  englishEnabled: boolean = ENGLISH_SEARCH_ENABLED
): boolean {
  if (englishEnabled) return true;
  let pathname = url;
  try {
    pathname = new URL(url).pathname;
  } catch {
    // Not an absolute URL: judge the value as a path.
  }
  return !isEnglishPath(pathname);
}
