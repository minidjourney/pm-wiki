/**
 * Brand hubs (/brands and /brands/<key>): one key per brand, however the manufacturer is written.
 *
 * The data spells one brand several ways ("킹송" / "KingSong", "KuKirin" / "Kukirin",
 * "Extremebull(익스트림불)"). The key is the Latin name the English pages already show
 * (lib/en-brand.ts displayManufacturer), lower-cased and reduced to letters, digits and hyphens,
 * so those spellings land on one hub. A Hangul-only brand without a Latin alias keeps its Hangul
 * key unless it is listed in KEY_OVERRIDES (taken from that brand's own model slugs).
 *
 * Pure module (no Next/Supabase imports): tested with plain `node --test`.
 */
import { displayManufacturer } from "@/lib/en-brand";

const HANGUL = /[\uAC00-\uD7A3]/;

/** Own keys only: a value such as "constructor" must not hit Object.prototype. */
function own<T>(table: Record<string, T>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
}

/** Hangul-only brands without a Latin alias: the key their model slugs start with. */
const KEY_OVERRIDES: Record<string, string> = {
  "커넥티드": "connected",
  "레이윙": "raywing",
  "롤리고고": "lolligogo",
  "첼로": "cello",
  "나노휠": "nanowheel",
};

/** One company listed under several brand names: shown on one hub. */
const KEY_MERGE: Record<string, string> = {
  ninebot: "segway-ninebot",
  segway: "segway-ninebot",
  // Dualtron is Minimotors' kick-scooter line; most Dualtron models are stored under 미니모터스.
  dualtron: "minimotors",
  // Veteran is Leaperkim's unicycle brand (Sherman, Patton, Lynx are stored under both names).
  leaperkim: "veteran",
};

/**
 * Two different companies that share one name: the kind of vehicle tells them apart.
 * "제로" kick scooters (10X, 11X) and Zero Motorcycles (FXE, SR/S) must not share a page.
 */
const KEY_BY_CATEGORY: Record<string, Record<string, string>> = {
  zero: { scooter: "zero-motorcycles" },
};

/** Hub label when the most common spelling is not the right one for the merged hub. */
const LABEL_OVERRIDES: Record<string, string> = {
  "segway-ninebot": "세그웨이 나인봇",
  "zero-motorcycles": "Zero Motorcycles",
};

function slugify(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\uAC00-\uD7A3]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Hub key of a stored manufacturer value, or null when there is nothing to key on.
 * Pass the model's category as well: it separates the few names two companies share.
 */
export function brandKey(manufacturer: unknown, category?: unknown): string | null {
  const spelled = spellingKey(manufacturer);
  if (!spelled) return null;
  const key = own(KEY_MERGE, spelled) ?? spelled;
  const byKind = own(KEY_BY_CATEGORY, key);
  const kind = typeof category === "string" ? category.trim().toLowerCase() : "";
  return (byKind && own(byKind, kind)) ?? key;
}

/**
 * Key of the stored name itself, before any two names are put on one hub: "Leaperkim" →
 * "leaperkim" although its models are shown on the 베테랑 hub ("veteran"). Spellings of one name
 * ("킹송", "KingSong") share a key.
 */
export function spellingKey(manufacturer: unknown): string | null {
  if (typeof manufacturer !== "string") return null;
  const raw = manufacturer.normalize("NFC").trim();
  if (!raw) return null;
  return (own(KEY_OVERRIDES, raw) ?? (slugify(displayManufacturer(raw, "en")) || slugify(raw))) || null;
}

/** URL of a brand hub. The key is one path segment (Hangul keys are percent-encoded). */
export function brandPath(key: string): string {
  return `/brands/${encodeURIComponent(key)}`;
}

/** "Extremebull(익스트림불)" → "익스트림불"; other values are returned trimmed. */
function hangulSpelling(raw: string): string {
  const inside = raw.match(/[（(]([^（()）]*[\uAC00-\uD7A3][^（()）]*)[)）]/);
  return (inside ? inside[1] : raw).trim();
}

export type BrandName = {
  /** Name shown on Korean pages: the Hangul spelling when the data has one, else the Latin one. */
  label: string;
  /** Latin spelling, only when it differs from the label (shown in brackets next to it). */
  latin: string | null;
};

/**
 * Display name of a hub from the spellings found in its models (`spellings`: stored value → model count).
 * Deterministic: most models first, then plain string order.
 */
export function brandName(key: string, spellings: ReadonlyMap<string, number>): BrandName {
  const ranked = [...spellings.entries()]
    .map(([raw, count]) => [raw.normalize("NFC").trim(), count] as const)
    .filter(([raw]) => raw)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const hangul = new Map<string, number>();
  for (const [raw, count] of ranked) {
    if (!HANGUL.test(raw)) continue;
    const name = hangulSpelling(raw);
    hangul.set(name, (hangul.get(name) ?? 0) + count);
  }
  const bestHangul = [...hangul.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))[0]?.[0];
  const firstLatin = ranked.find(([raw]) => !HANGUL.test(raw))?.[0];
  const aliasLatin = ranked.map(([raw]) => displayManufacturer(raw, "en").trim()).find((name) => name && !HANGUL.test(name));
  const label = own(LABEL_OVERRIDES, key) ?? bestHangul ?? firstLatin ?? ranked[0]?.[0] ?? key;
  // The label's own English name comes first: a merged hub also holds other Latin spellings
  // (the 미니모터스 page holds models stored as "Dualtron"), and those are not its name.
  const ownLatin = displayManufacturer(label, "en").trim();
  const latin = (ownLatin && !HANGUL.test(ownLatin) ? ownLatin : null) ?? firstLatin ?? aliasLatin ?? null;
  // The Latin spelling is shown beside the label only when it adds something to it.
  return { label, latin: latin && !label.toLowerCase().includes(latin.toLowerCase()) ? latin : null };
}
