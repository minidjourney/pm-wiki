/**
 * Hub data: everything the brand hubs, the category/home summaries and the model page's
 * "same brand" and "compared with its category" blocks derive from one list of published models.
 *
 * Every figure here is computed from stored values only: nothing is estimated, converted or
 * filled in. A value counts when lib/seo.ts accepts it (positive finite number; a price band needs
 * both ends in order), so the summaries agree with what the model pages show. Medians are taken
 * over the models that have the value, and each summary says how many that is.
 *
 * Pure module (no Next/Supabase imports): tested with plain `node --test`.
 */
import { positiveNumber, validPriceBand, formatKrw, type FaqItem } from "@/lib/seo";
import { brandKey, brandName, brandPath, spellingKey, type BrandName } from "@/lib/brand";
import { indexLinkText, isModelCategory, MODEL_CATEGORIES, type ModelCategory } from "@/lib/model-index";
import { CATEGORY_LABELS, displayModelName } from "@/lib/locale";
import { modelDay, modelModified } from "@/lib/model-date";

/** Columns read for the hubs (all public; checked against the public gateway 2026-12-17). */
export const HUB_SELECT =
  "id,slug,category,manufacturer,model_name,model_name_en,sub_model,original_price,used_price_min,used_price_max,range_official,weight,max_speed,battery_wh,release_year,is_discontinued,created_at,updated_at";

/** One published model as the hubs see it (the `id` column is read for paging only and not kept). */
export type HubRow = {
  slug: string;
  category: string;
  manufacturer: string | null;
  model_name: string | null;
  model_name_en: string | null;
  sub_model: string | null;
  original_price: unknown;
  used_price_min: unknown;
  used_price_max: unknown;
  range_official: unknown;
  weight: unknown;
  max_speed: unknown;
  battery_wh: unknown;
  release_year: unknown;
  is_discontinued: unknown;
  created_at: unknown;
  updated_at: unknown;
};

export type MetricKey = "range" | "weight" | "speed" | "wh";

export type HubModel = {
  slug: string;
  /** Link text: the Korean model page H1 rule (lib/model-index.ts indexLinkText). */
  name: string;
  category: string;
  brand: string | null;
  year: number | null;
  usedBand: [number, number] | null;
  original: number | null;
  range: number | null;
  weight: number | null;
  speed: number | null;
  wh: number | null;
  discontinued: boolean;
  created: string | undefined;
  updated: string | undefined;
};

/** A brand page is offered to search engines from this many models (fewer: noindex, follow). */
export const INDEXABLE_BRAND_MIN = 3;

const collator = new Intl.Collator("ko", { numeric: true, sensitivity: "base" });
const CATEGORY_RANK = new Map<string, number>(MODEL_CATEGORIES.map((c, i) => [c, i]));
const categoryRank = (c: string) => CATEGORY_RANK.get(c) ?? MODEL_CATEGORIES.length;

export function categoryNoun(category: string): string {
  return (isModelCategory(category) ? CATEGORY_LABELS.ko[category] : undefined) ?? "기타";
}

export function toHubModel(row: HubRow): HubModel {
  const stored = typeof row.model_name === "string" && row.model_name.trim() ? row.model_name : row.model_name_en?.trim() || row.slug;
  const named = { model_name: stored, model_name_en: row.model_name_en, slug: row.slug, sub_model: row.sub_model };
  const year = positiveNumber(row.release_year);
  const original = positiveNumber(row.original_price);
  return {
    slug: row.slug,
    name: indexLinkText(named, displayModelName(named, "ko")),
    category: typeof row.category === "string" ? row.category.trim().toLowerCase() : "",
    brand: brandKey(row.manufacturer, row.category),
    year: year !== null && Number.isInteger(year) ? year : null,
    usedBand: validPriceBand(row.used_price_min, row.used_price_max),
    original: original !== null && Math.round(original) > 0 ? original : null,
    range: positiveNumber(row.range_official),
    weight: positiveNumber(row.weight),
    speed: positiveNumber(row.max_speed),
    wh: positiveNumber(row.battery_wh),
    discontinued: row.is_discontinued === true,
    created: modelModified(row.created_at),
    updated: modelModified(row.updated_at),
  };
}

/** Newest first, models without a year last, then by name. */
function byYearThenName(a: HubModel, b: HubModel): number {
  if (a.year !== b.year) return a.year === null ? 1 : b.year === null ? -1 : b.year - a.year;
  return collator.compare(a.name, b.name) || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);
}

export type BrandHub = {
  key: string;
  path: string;
  label: string;
  latin: string | null;
  total: number;
  /**
   * Other brand names whose models are on this hub ("Leaperkim" on the 베테랑 page), with how many
   * models are stored under each. Names the label already contains are left out.
   */
  mergedFrom: Array<{ name: string; count: number }>;
  /** In site order (kickboard, ebike, scooter, unicycle, then anything else). */
  categories: Array<{ category: string; noun: string; models: HubModel[] }>;
  models: HubModel[];
};

type Named = { manufacturer?: string | null; category?: string | null };

/**
 * Hub key → the names stored on that hub: the key of each name itself → its stored spellings →
 * models. A hub that holds two brand names (베테랑 + Leaperkim) has two entries.
 */
function hubSpellings(rows: ReadonlyArray<Named>) {
  const hubs = new Map<string, Map<string, Map<string, number>>>();
  for (const row of rows) {
    const key = brandKey(row.manufacturer, row.category);
    const source = spellingKey(row.manufacturer);
    if (!key || !source || typeof row.manufacturer !== "string") continue;
    const raw = row.manufacturer.normalize("NFC").trim();
    if (!hubs.has(key)) hubs.set(key, new Map());
    const sources = hubs.get(key)!;
    if (!sources.has(source)) sources.set(source, new Map());
    sources.get(source)!.set(raw, (sources.get(source)!.get(raw) ?? 0) + 1);
  }
  return hubs;
}

/**
 * Name of a hub. When models are stored under the hub's own name, the label comes from those
 * spellings alone, so a brand shown on another brand's hub never renames it, however many models
 * it has. Otherwise (a hub that exists only as a merge of other names) every spelling counts.
 */
function hubName(key: string, sources: ReadonlyMap<string, ReadonlyMap<string, number>>): BrandName {
  const own = sources.get(key);
  if (own?.size) return brandName(key, own);
  const all = new Map<string, number>();
  for (const spellings of sources.values()) for (const [raw, count] of spellings) all.set(raw, (all.get(raw) ?? 0) + count);
  return brandName(key, all);
}

/** Key → display name for every brand in `rows` (also used to merge spellings in the model lists). */
export function brandNames(rows: ReadonlyArray<Named>) {
  return new Map([...hubSpellings(rows).entries()].map(([key, sources]) => [key, hubName(key, sources)] as const));
}

/**
 * Same rows with every spelling of one brand replaced by that brand's hub label, so the Korean
 * model lists show one heading per brand ("카보" + "Kaabo" → "카보"). Rows without a usable
 * manufacturer are returned unchanged.
 */
export function mergeBrandSpellings<T extends { manufacturer: string; category?: string | null }>(
  rows: readonly T[],
  /** Where the brand names are taken from: the whole catalogue when `rows` is only one category. */
  nameSource: ReadonlyArray<{ manufacturer?: string | null; category?: string | null }> = rows
): { rows: T[]; links: Record<string, string> } {
  const names = brandNames(nameSource);
  const links: Record<string, string> = Object.create(null);
  const merged = rows.map((row) => {
    const key = brandKey(row.manufacturer, row.category);
    const name = key ? names.get(key) : undefined;
    if (!key || !name) return row;
    links[name.label.normalize("NFC").trim().toLowerCase()] = brandPath(key);
    return { ...row, manufacturer: name.label };
  });
  return { rows: merged, links };
}

/** Every brand with its models, largest brand first. */
export function buildBrandHubs(rows: readonly HubRow[]): BrandHub[] {
  const spellings = hubSpellings(rows);
  const byKey = new Map<string, HubModel[]>();
  for (const row of rows) {
    const model = toHubModel(row);
    if (!model.brand) continue;
    if (!byKey.has(model.brand)) byKey.set(model.brand, []);
    byKey.get(model.brand)!.push(model);
  }
  // Every other name stored on the hub, unless the label already says it ("나인봇" and "세그웨이"
  // are in "세그웨이 나인봇"). Independent of which name became the label.
  const mergedFrom = (key: string, name: BrandName) => {
    const sources = spellings.get(key);
    if (!sources || sources.size < 2) return [];
    const shown = `${name.label} ${name.latin ?? ""}`.toLowerCase();
    return [...sources.entries()]
      .filter(([source]) => source !== key)
      .map(([source, stored]) => {
        const other = brandName(source, stored);
        return {
          name: other.latin ? `${other.label}(${other.latin})` : other.label,
          own: other.label,
          count: [...stored.values()].reduce((n, c) => n + c, 0),
        };
      })
      .filter((entry) => !shown.includes(entry.own.toLowerCase()))
      .sort((a, b) => b.count - a.count || collator.compare(a.name, b.name))
      .map(({ name: label, count }) => ({ name: label, count }));
  };
  return [...byKey.entries()]
    .map(([key, list]) => {
      const sources = spellings.get(key);
      const name = sources ? hubName(key, sources) : { label: key, latin: null };
      const models = [...list].sort((a, b) => categoryRank(a.category) - categoryRank(b.category) || byYearThenName(a, b));
      const cats = [...new Set(models.map((m) => m.category))];
      return {
        key,
        path: brandPath(key),
        label: name.label,
        latin: name.latin,
        total: models.length,
        mergedFrom: mergedFrom(key, name),
        categories: cats.map((category) => ({ category, noun: categoryNoun(category), models: models.filter((m) => m.category === category) })),
        models,
      };
    })
    .sort((a, b) => b.total - a.total || collator.compare(a.label, b.label) || (a.key < b.key ? -1 : 1));
}

/**
 * One sentence naming the other brand names shown on this hub, or null when there are none:
 * "「Leaperkim」 이름으로 등록된 모델 4개도 이 쪽에 함께 있습니다."
 */
export function mergedFromText(hub: Pick<BrandHub, "mergedFrom">): string | null {
  if (!hub.mergedFrom.length) return null;
  const names = hub.mergedFrom.map((entry) => `「${entry.name}」`).join("·");
  const count = hub.mergedFrom.reduce((n, entry) => n + entry.count, 0);
  return `${names} 이름으로 등록된 모델 ${count.toLocaleString("ko-KR")}개도 이 쪽에 함께 있습니다.`;
}

/**
 * Groups of the brand list page: one per kind (then "other" for anything outside the four), each
 * with the brands that have models of that kind and how many. A brand that makes several kinds is
 * listed under each, so a group's size is the brand count its category page states.
 */
export function brandGroups(hubs: readonly BrandHub[]): Array<{ category: string; noun: string; brands: Array<{ hub: BrandHub; count: number }> }> {
  const known: readonly string[] = MODEL_CATEGORIES;
  const countIn = (hub: BrandHub, category: string) =>
    hub.categories
      .filter((c) => (category === "other" ? !known.includes(c.category) : c.category === category))
      .reduce((n, c) => n + c.models.length, 0);
  return [...known, "other"]
    .map((category) => ({
      category,
      noun: category === "other" ? "기타" : categoryNoun(category),
      brands: hubs
        .map((hub) => ({ hub, count: countIn(hub, category) }))
        .filter((entry) => entry.count > 0)
        .sort((a, b) => b.count - a.count || collator.compare(a.hub.label, b.hub.label) || (a.hub.key < b.hub.key ? -1 : 1)),
    }))
    .filter((group) => group.brands.length > 0);
}

/**
 * Sitemap entries of the brand pages: only brands the page itself offers for indexing
 * (INDEXABLE_BRAND_MIN models or more), dated with the latest stored update among their models.
 */
export function brandSitemapEntries(
  baseUrl: string,
  hubs: readonly BrandHub[]
): Array<{ url: string; lastModified?: string; changeFrequency: "weekly"; priority: number }> {
  return hubs
    .filter((hub) => hub.total >= INDEXABLE_BRAND_MIN)
    .map((hub) => {
      let latest: string | undefined;
      for (const m of hub.models) if (m.updated && (!latest || m.updated > latest)) latest = m.updated;
      return { url: `${baseUrl}${hub.path}`, ...(latest ? { lastModified: latest } : {}), changeFrequency: "weekly" as const, priority: 0.7 };
    });
}

export function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export type CategoryStats = {
  category: string;
  noun: string;
  count: number;
  brandCount: number;
  median: Record<MetricKey, number | null>;
  /** How many models have each value (the base of its median). */
  n: Record<MetricKey, number>;
  used: { n: number; lowMedian: number; highMedian: number; min: number; max: number } | null;
  /** Latest stored update among the models, as a Korea-time day (YYYY-MM-DD). */
  latestDay: string | undefined;
  topBrands: Array<{ key: string; path: string; label: string; count: number }>;
};

const METRICS: MetricKey[] = ["range", "weight", "speed", "wh"];

function latestDay(models: readonly HubModel[]): string | undefined {
  let latest: string | undefined;
  for (const m of models) if (m.updated && (!latest || m.updated > latest)) latest = m.updated;
  return modelDay(latest);
}

function usedSummary(models: readonly HubModel[]) {
  const bands = models.map((m) => m.usedBand).filter((b): b is [number, number] => b !== null);
  if (!bands.length) return null;
  return {
    n: bands.length,
    lowMedian: median(bands.map((b) => b[0]))!,
    highMedian: median(bands.map((b) => b[1]))!,
    min: Math.min(...bands.map((b) => b[0])),
    max: Math.max(...bands.map((b) => b[1])),
  };
}

/** Summary of one category (or of every model when `category` is omitted). */
export function categoryStats(rows: readonly HubRow[], category?: string): CategoryStats {
  const hubs = buildBrandHubs(rows);
  const all = rows.map(toHubModel);
  const models = category ? all.filter((m) => m.category === category) : all;
  const stat = {} as Record<MetricKey, number | null>;
  const n = {} as Record<MetricKey, number>;
  for (const key of METRICS) {
    const values = models.map((m) => m[key]).filter((v): v is number => v !== null);
    stat[key] = median(values);
    n[key] = values.length;
  }
  const brands = hubs
    .map((hub) => ({ key: hub.key, path: hub.path, label: hub.label, count: category ? hub.models.filter((m) => m.category === category).length : hub.total }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count || collator.compare(a.label, b.label));
  return {
    category: category ?? "all",
    noun: category ? categoryNoun(category) : "퍼스널 모빌리티",
    count: models.length,
    brandCount: brands.length,
    median: stat,
    n,
    used: usedSummary(models),
    latestDay: latestDay(models),
    topBrands: brands.slice(0, 12),
  };
}

/** A stored figure exactly as stored ("22.18", "70"): the same text the model page shows. */
export function storedNumber(value: number): string {
  return String(value);
}

/**
 * A computed figure (a median of an even count is the mean of two stored values; a difference is
 * a subtraction). Shown with two decimals at most; when that drops something, the text says "약".
 * Only binary float noise is not treated as a real digit (22.18 - 20 = 2.1799999999999997): the
 * allowance is a few units in the last place of the numbers that were combined (`scale`, by
 * default the figure itself), so a real difference of 0.0000000005 is still "약 0", never "0".
 */
export function computedNumber(value: number, scale: number = Math.abs(value)): string {
  const shown = Math.round(value * 100) / 100;
  const noise = 8 * Number.EPSILON * Math.max(1, Math.abs(scale), Math.abs(value));
  return Math.abs(value - shown) <= noise ? String(shown) : `약 ${shown}`;
}

const METRIC_TEXT: Record<MetricKey, { label: string; unit: string; more: string; less: string }> = {
  range: { label: "공식 주행거리", unit: "km", more: "더 김", less: "더 짧음" },
  weight: { label: "무게", unit: "kg", more: "더 무거움", less: "더 가벼움" },
  speed: { label: "최고 속도", unit: "km/h", more: "더 빠름", less: "더 느림" },
  wh: { label: "배터리 전력량", unit: "Wh", more: "더 큼", less: "더 작음" },
};

/** Medians are shown only when at least this many models of the category have the value. */
export const PEER_MIN_MODELS = 10;

export type PeerRow = { key: MetricKey | "used"; label: string; own: string; median: string; base: number; difference: string };

/**
 * "This model next to its category": the model's stored value beside the category median.
 * A row appears only when the model has the value and enough models of the category have it too.
 */
export function peerComparison(model: Record<string, unknown>, stats: CategoryStats): PeerRow[] {
  const own: Record<MetricKey, number | null> = {
    range: positiveNumber(model.range_official),
    weight: positiveNumber(model.weight),
    speed: positiveNumber(model.max_speed),
    wh: positiveNumber(model.battery_wh),
  };
  const out: PeerRow[] = [];
  const band = validPriceBand(model.used_price_min, model.used_price_max);
  if (band && stats.used && stats.used.n >= PEER_MIN_MODELS) {
    out.push({
      key: "used",
      label: "중고 시세 참고 범위",
      own: `${formatKrw(band[0])}~${formatKrw(band[1])}`,
      median: `${formatKrw(stats.used.lowMedian)}~${formatKrw(stats.used.highMedian)}`,
      base: stats.used.n,
      difference: "",
    });
  }
  for (const key of METRICS) {
    const value = own[key];
    const mid = stats.median[key];
    if (value === null || mid === null || stats.n[key] < PEER_MIN_MODELS) continue;
    const text = METRIC_TEXT[key];
    // "같음" only for an exact match; a small real difference is stated, not rounded away, and
    // two figures that differ never have a difference printed as an exact 0.
    const gap = value - mid;
    const size = computedNumber(Math.abs(gap), Math.max(Math.abs(value), Math.abs(mid)));
    out.push({
      key,
      label: text.label,
      own: `${storedNumber(value)}${text.unit}`,
      median: `${computedNumber(mid)}${text.unit}`,
      base: stats.n[key],
      difference: value === mid ? "같음" : `${size === "0" ? "약 0" : size}${text.unit} ${gap > 0 ? text.more : text.less}`,
    });
  }
  return out;
}

/** Other models of the same brand: same category first, newest first. */
export function sameBrandModels(
  current: { slug: string; manufacturer?: string | null; category?: string | null },
  hubs: readonly BrandHub[],
  limit = 12
): { hub: BrandHub; models: HubModel[] } | null {
  const key = brandKey(current.manufacturer, current.category);
  const hub = key ? hubs.find((h) => h.key === key) : undefined;
  if (!hub) return null;
  const category = typeof current.category === "string" ? current.category.trim().toLowerCase() : "";
  const others = hub.models.filter((m) => m.slug !== current.slug);
  if (!others.length) return null;
  const models = [...others].sort((a, b) => Number(b.category === category) - Number(a.category === category) || byYearThenName(a, b));
  return { hub, models: models.slice(0, limit) };
}

/** Most recently added models (stored created_at), newest first. */
export function latestModels(rows: readonly HubRow[], limit = 12): HubModel[] {
  return rows
    .map(toHubModel)
    .filter((m) => m.created)
    .sort((a, b) => (a.created! < b.created! ? 1 : a.created! > b.created! ? -1 : collator.compare(a.name, b.name)))
    .slice(0, limit);
}

/** "550,000원~750,000원" for a band; null when there is none. */
export function bandText(band: [number, number] | null): string | null {
  if (!band) return null;
  const low = formatKrw(band[0]);
  const high = formatKrw(band[1]);
  return low && high ? (low === high ? low : `${low}~${high}`) : null;
}

/**
 * Compact band for long lists: "55~75만 원". Used only when both ends are whole multiples of
 * 10,000 won, so the short form says exactly what the full one does; any other band is written
 * out in won.
 */
export function shortBandText(band: [number, number] | null): string | null {
  if (!band) return null;
  const man = (n: number) => (n >= 10000 && n % 10000 === 0 ? String(n / 10000) : null);
  const low = man(band[0]);
  const high = man(band[1]);
  if (low && high) return low === high ? `${low}만 원` : `${low}~${high}만 원`;
  return bandText(band);
}

const PRICE_NOTE = "시세는 참고용 추정 범위이며 실제 거래 완료 가격이 아닙니다.";

function pickExtreme(models: readonly HubModel[], key: "range" | "weight", pick: "max" | "min"): HubModel | null {
  const withValue = models.filter((m) => m[key] !== null);
  if (withValue.length < 2) return null;
  const sorted = [...withValue].sort((a, b) => (pick === "max" ? b[key]! - a[key]! : a[key]! - b[key]!) || collator.compare(a.name, b.name));
  // A tie at the top is not an answer to "which one".
  return sorted[0][key] === sorted[1][key] ? null : sorted[0];
}

/** Brand page questions. The visible FAQ and its FAQPage JSON-LD use this one list. */
export function brandFaqs(hub: BrandHub): FaqItem[] {
  const faqs: FaqItem[] = [];
  const split = hub.categories.map((c) => `${c.noun} ${c.models.length}개`).join(", ");
  faqs.push({
    question: `퍼모위키에 등록된 ${hub.label} 모델은 몇 개인가요?`,
    answer: `${hub.label} 모델은 ${hub.total}개가 등록되어 있습니다(${split}).`,
  });
  const used = usedSummary(hub.models);
  if (used) {
    faqs.push({
      question: `${hub.label} 중고 시세는 어느 정도인가요?`,
      answer: `등록된 ${hub.label} 모델 ${used.n}개의 중고 시세 참고 범위는 모델에 따라 ${formatKrw(used.min)}~${formatKrw(used.max)}입니다. ${PRICE_NOTE}`,
    });
  }
  const far = pickExtreme(hub.models, "range", "max");
  if (far) {
    faqs.push({
      question: `${hub.label}에서 공식 주행거리가 가장 긴 모델은 무엇인가요?`,
      answer: `등록 자료 기준으로 「${far.name}」이며 공식 주행거리는 ${storedNumber(far.range!)}km입니다. 공식 주행거리는 제조사 표기 값이며 실제 주행거리와 다를 수 있습니다.`,
    });
  }
  const light = pickExtreme(hub.models, "weight", "min");
  if (light) {
    faqs.push({
      question: `${hub.label}에서 가장 가벼운 모델은 무엇인가요?`,
      answer: `등록 자료 기준으로 「${light.name}」이며 무게는 ${storedNumber(light.weight!)}kg입니다.`,
    });
  }
  return faqs;
}

/** Category page questions (same list for the visible FAQ and the JSON-LD). */
export function categoryFaqs(stats: CategoryStats): FaqItem[] {
  if (!stats.count) return [];
  const faqs: FaqItem[] = [];
  const top = stats.topBrands.slice(0, 3).map((b) => `${b.label}(${b.count}개)`).join(", ");
  faqs.push({
    question: `퍼모위키에 등록된 ${stats.noun} 모델은 몇 개인가요?`,
    answer: `${stats.noun} ${stats.count.toLocaleString("ko-KR")}개 모델이 ${stats.brandCount.toLocaleString("ko-KR")}개 브랜드로 등록되어 있습니다.${top ? ` 등록 모델이 많은 브랜드는 ${top}입니다.` : ""}`,
  });
  if (stats.used && stats.used.n >= PEER_MIN_MODELS) {
    faqs.push({
      question: `${stats.noun} 중고 시세는 보통 어느 정도인가요?`,
      // Same form as the other medians: the figure, then the number of models it stands on
      // (models with a stored price band, not every model of the kind).
      answer: `${stats.noun}의 중고 시세 참고 범위 중앙값은 ${formatKrw(stats.used.lowMedian)}~${formatKrw(stats.used.highMedian)}(${stats.used.n.toLocaleString("ko-KR")}개 기준)입니다. 모델·연식·배터리 상태에 따라 차이가 크므로 모델별 페이지에서 확인하세요. ${PRICE_NOTE}`,
    });
  }
  const parts = METRICS.filter((key) => key !== "wh" && stats.median[key] !== null && stats.n[key] >= PEER_MIN_MODELS).map(
    // Each median names its own base: the three figures are known for different numbers of models.
    (key) => `${METRIC_TEXT[key].label} ${computedNumber(stats.median[key]!)}${METRIC_TEXT[key].unit}(${stats.n[key].toLocaleString("ko-KR")}개 기준)`
  );
  if (parts.length) {
    faqs.push({
      question: `${stats.noun}의 주행거리·무게·속도는 보통 어느 정도인가요?`,
      answer: `값이 확인된 등록 모델의 중앙값은 ${parts.join(", ")}입니다. 공식 주행거리는 제조사 표기 값이며 실제 주행거리와 다를 수 있습니다.`,
    });
  }
  return faqs;
}

/** Home page questions. The answers restate the About page; nothing new is claimed here. */
export function homeFaqs(stats: CategoryStats): FaqItem[] {
  const faqs: FaqItem[] = [
    {
      question: "퍼모위키는 어떤 사이트인가요?",
      answer: `퍼모위키는 전동킥보드·전기자전거·전동스쿠터·전동 외발휠의 모델별 중고 시세 참고 범위, 스펙, 알려진 고질병, 직거래 체크리스트를 정리한 참고 사이트입니다. 현재 ${stats.count.toLocaleString("ko-KR")}개 모델이 ${stats.brandCount.toLocaleString("ko-KR")}개 브랜드로 등록되어 있으며, 등록 모델을 직접 판매하지 않습니다.`,
    },
    {
      question: "퍼모위키의 중고 시세는 어떻게 정해지나요?",
      answer: "국내 중고 시세는 거래 근거가 부족한 경우 정가, 모델 연식 또는 유사 모델을 바탕으로 추정한 참고 범위입니다. 실제 거래 완료 금액이나 견적이 아니므로 같은 연식·구성의 다른 매물과 함께 비교하세요.",
    },
    {
      question: "중고 전동킥보드를 살 때 무엇을 확인해야 하나요?",
      answer: "정확한 모델명과 배터리 용량·제조 시기, 공유 킥보드 출신 여부, 시승 상태, 판매자 설명과 점검 기록을 순서대로 확인하세요. 자세한 순서는 「중고 전동킥보드 살 때 체크리스트」 가이드에 정리되어 있습니다.",
    },
    {
      question: "비어 있는 스펙이나 고질병 항목은 문제가 없다는 뜻인가요?",
      answer: "아닙니다. 비어 있는 항목은 아직 확인하지 못한 정보일 수 있으며, 문제가 없음을 보증하지 않습니다.",
    },
  ];
  if (stats.latestDay) {
    faqs.push({
      question: "모델 정보는 언제 갱신되나요?",
      answer: `모델마다 자료 갱신일을 표시합니다. 가장 최근 갱신일은 ${stats.latestDay}(한국 시간)입니다. 갱신일은 저장된 기록 기준이며, 그날 모든 항목을 다시 확인했다는 뜻은 아닙니다.`,
    });
  }
  return faqs;
}
