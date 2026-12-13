/** Google AdSense helpers.
 * Default client is the verified publisher for pmwiki.kr (public ca-pub).
 * Override with NEXT_PUBLIC_ADSENSE_CLIENT_ID if needed.
 */

const DEFAULT_ADSENSE_CLIENT_ID = "ca-pub-5912452512065794";

/**
 * Master switch for every ad on the site: the AdSense loader (auto ads),
 * AdSense units and the Coupang Partners slots/rails.
 * Off since 2026-12-13 (owner decision: remove all ads for now).
 * Set to true and redeploy to bring them back. ads.txt is not an ad and
 * stays published either way.
 */
export const ADS_ENABLED = false;

export function getAdSenseClientId(): string | null {
  const raw =
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim() || DEFAULT_ADSENSE_CLIENT_ID;
  if (!raw) return null;
  if (raw.startsWith("ca-pub-")) return raw;
  if (/^pub-/.test(raw)) return `ca-${raw}`;
  if (/^\d+$/.test(raw)) return `ca-pub-${raw}`;
  return null;
}

/** ads.txt용 pub-XXXXXXXX */
export function getAdSensePublisherId(): string | null {
  const client = getAdSenseClientId();
  if (!client) return null;
  return client.replace(/^ca-/, "");
}

export function isAdSenseEnabled(): boolean {
  return ADS_ENABLED && Boolean(getAdSenseClientId());
}

export type AdSlotId = "home-mid" | "model-mid" | "model-bottom";

export function getAdSlotUnitId(slot: AdSlotId): string | null {
  const map: Record<AdSlotId, string | undefined> = {
    "home-mid": process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME_MID,
    "model-mid": process.env.NEXT_PUBLIC_ADSENSE_SLOT_MODEL_MID,
    "model-bottom": process.env.NEXT_PUBLIC_ADSENSE_SLOT_MODEL_BOTTOM,
  };
  const value = map[slot]?.trim();
  return value || null;
}
