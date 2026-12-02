/** Canonical production site URL (always www). */
export const SITE_URL = "https://www.pmwiki.kr" as const;

/**
 * Default share images (public/og-default*.png, 1200x630, text-only artwork made in-house).
 * Absolute URLs: the KO and EN root layouts are separate, so nothing depends on metadataBase.
 * A page that defines its own `openGraph`/`twitter` replaces the layout's whole object (Next.js
 * metadata merge), so such pages must list these images again.
 */
export const DEFAULT_OG_IMAGE = {
  url: `${SITE_URL}/og-default.png`,
  width: 1200,
  height: 630,
  alt: "퍼모위키 — 전동킥보드·전기자전거·전동휠 중고 시세·스펙·고질병",
} as const;

export const DEFAULT_OG_IMAGE_EN = {
  url: `${SITE_URL}/og-default-en.png`,
  width: 1200,
  height: 630,
  alt: "Pumo Wiki — used prices, specs and known issues",
} as const;
