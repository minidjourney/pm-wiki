/**
 * Crawlable "all models" index (/models): every published model gets at least
 * one plain HTML link from an indexable hub page, not only from the sitemap.
 *
 * Reads follow lib/published-models.ts: keyset pagination on the primary key
 * past the gateway row cap, exact count before/after with one retry, and a
 * loud failure instead of a partial list (only rows without a slug are counted
 * but skipped so one bad row cannot take the hub down; a blank name falls back to
 * the English name, then the slug). Each request is its own READ COMMITTED
 * transaction, so this is not a single snapshot (same limitation).
 * Link text follows the model page H1 rule (lib/locale.ts shouldShowSubModel).
 *
 * 2026-12: the same index also feeds /en/models and the category pages
 * (/categories/<c>, /en/categories/<c>). The KO grouping below is the reviewed
 * round-6 behaviour, unchanged; `locale: "en"` only swaps labels, the brand key
 * (the brand the EN model page shows, so "비고드" and "Begode" are one group
 * instead of two groups both labelled "Begode") and the sort locale.
 */
import { CATEGORY_LABELS, displayManufacturer, shouldShowSubModel } from "@/lib/locale";

export type ModelIndexRow = {
  id: string;
  slug: string;
  category: string;
  manufacturer: string;
  model_name: string;
  model_name_en: string | null;
  sub_model: string | null;
};

export type IndexPageFetcher = (afterId: string | null, pageSize: number) => Promise<unknown>;
export type IndexCountFetcher = () => Promise<number>;

export const MODEL_INDEX_SELECT = "id,slug,category,manufacturer,model_name,model_name_en,sub_model";
const PAGE_SIZE = 1000;
const MAX_PAGES = 100;

export async function collectModelIndex(
  fetchPage: IndexPageFetcher,
  fetchCount: IndexCountFetcher,
  opts: { pageSize?: number; maxPages?: number; attempts?: number } = {}
): Promise<ModelIndexRow[]> {
  const pageSize = opts.pageSize ?? PAGE_SIZE;
  const maxPages = opts.maxPages ?? MAX_PAGES;
  const attempts = opts.attempts ?? 2;
  let problem = "no attempt";
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const before = await fetchCount();
    const { rows, read } = await readAll(fetchPage, pageSize, maxPages);
    const after = await fetchCount();
    // Completeness is judged on every row read; rows that cannot be listed are skipped, not fatal.
    if (read === before && read === after) return rows;
    problem = `count mismatch (before ${before}, read ${read}, after ${after})`;
  }
  throw new Error(`[model-index] ${problem}`);
}

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

async function readAll(fetchPage: IndexPageFetcher, pageSize: number, maxPages: number) {
  const rows: ModelIndexRow[] = [];
  const ids = new Set<string>();
  const slugs = new Set<string>();
  let cursor: string | null = null;
  let read = 0;
  for (let page = 0; page < maxPages; page += 1) {
    const batch = await fetchPage(cursor, pageSize);
    if (!Array.isArray(batch)) throw new Error("[model-index] page is not a list");
    if (batch.length === 0) return { rows, read }; // a short page is not the end (server cap)
    if (batch.length > pageSize) throw new Error("[model-index] page larger than requested");
    for (const raw of batch) {
      const r = (raw ?? {}) as Record<string, unknown>;
      const id = str(r.id);
      if (!id) throw new Error("[model-index] row without id (cannot paginate)");
      const key = id.toLowerCase();
      if (cursor !== null && !(key > cursor)) throw new Error("[model-index] rows not in ascending id order");
      if (ids.has(key)) throw new Error("[model-index] duplicate id");
      ids.add(key);
      cursor = key;
      read += 1;
      const slug = str(r.slug);
      // Only a row without a slug cannot be linked; it is counted and skipped so one
      // bad row cannot take the whole hub down. A blank name falls back to the
      // English name, then the slug, so every linkable published model keeps a link.
      if (!slug) {
        console.warn(`[model-index] skipped row ${id}: missing slug`);
        continue;
      }
      const modelName = str(r.model_name)?.trim() || str(r.model_name_en)?.trim() || slug;
      if (slugs.has(slug)) throw new Error("[model-index] duplicate slug");
      slugs.add(slug);
      rows.push({
        id, slug,
        category: str(r.category) ?? "",
        manufacturer: typeof r.manufacturer === "string" ? r.manufacturer : "",
        model_name: modelName,
        model_name_en: str(r.model_name_en), sub_model: str(r.sub_model),
      });
    }
  }
  throw new Error("[model-index] too many pages");
}

/**
 * Link text = the KO model page H1 (app/(ko)/models/[slug]/page.tsx): the display
 * name, plus sub_model only when shouldShowSubModel says the name and the English
 * name do not already cover it. Variants whose texts still collide inside one brand
 * are told apart by groupModelIndex.
 */
export function indexLinkText(
  row: { sub_model?: string | null; model_name_en?: string | null },
  name: string
): string {
  const sub = typeof row.sub_model === "string" ? row.sub_model.trim() : "";
  return sub && shouldShowSubModel(name, sub, [row.model_name_en]) ? `${name} ${sub}` : name;
}

/**
 * EN link text = the EN model page H1 (app/en/models/[slug]/EnModelView.tsx): the name
 * without the brand (displayModelNameWithoutBrand, "en"), plus sub_model only when
 * shouldShowSubModel says neither the stored name nor the English name covers it
 * (the EN page passes both). Collisions are handled by groupModelIndex as for KO.
 */
export function indexLinkTextEn(
  row: { sub_model?: string | null; model_name?: string | null; model_name_en?: string | null },
  name: string
): string {
  const sub = typeof row.sub_model === "string" ? row.sub_model.trim() : "";
  return sub && shouldShowSubModel(name, sub, [row.model_name, row.model_name_en]) ? `${name} ${sub}` : name;
}

/** The four categories that have their own page (/categories/<c>), in display order. */
export const MODEL_CATEGORIES = ["kickboard", "ebike", "scooter", "unicycle"] as const;
export type ModelCategory = (typeof MODEL_CATEGORIES)[number];

export function isModelCategory(value: unknown): value is ModelCategory {
  return typeof value === "string" && (MODEL_CATEGORIES as readonly string[]).includes(value);
}

export type IndexLocale = "ko" | "en";

const CATEGORY_ORDER: Array<[string, string]> = [
  ["kickboard", "전동킥보드"],
  ["ebike", "전기자전거"],
  ["scooter", "전동스쿠터"],
  ["unicycle", "전동 외발휠"],
];

export type ModelIndexGroup = {
  category: string;
  label: string;
  count: number;
  brands: Array<{ brand: string; models: Array<{ slug: string; name: string }> }>;
};

/** How a link reads on screen: HTML collapses whitespace; case and Unicode form do not tell models apart. */
const linkKey = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Links that would read the same inside one brand get their (unique) slug appended; a suffixed name
 * can meet another model's plain name ("X (a)"), so this repeats while anything changes (each pass
 * suffixes at least one more row, so it ends within n passes). Two suffixed links can still read the
 * same: slugs that differ only by spacing, case or Unicode form, or slugs containing parentheses
 * ("a (b" + "X" vs "b" + "X (a"). The rows left colliding then get " · k", where k is the row's
 * 1-based input order inside this brand (rows arrive sorted by id; the list is sorted for display
 * afterwards, so k is not the on-screen position and can shift when a model with a smaller id is
 * added). Numbers are unique and end the text, so two numbered rows never read the same; a plain
 * name that happens to equal a numbered one is numbered too, again until nothing changes. Result:
 * link texts inside one brand are unique by linkKey for every input (invisible characters such as
 * U+200B are not folded by linkKey). A warning marks the data problem.
 */
function distinctNames(models: Array<{ slug: string; name: string }>) {
  let out = models.map((m) => ({ slug: m.slug, name: m.name }));
  const collisions = () => {
    const count = new Map<string, number>();
    for (const m of out) count.set(linkKey(m.name), (count.get(linkKey(m.name)) ?? 0) + 1);
    return (m: { name: string }) => (count.get(linkKey(m.name)) ?? 0) > 1;
  };
  const suffixed = new Set<number>();
  for (let changed = true; changed; ) {
    const clash = collisions();
    changed = false;
    out = out.map((m, i) => {
      if (!clash(m) || suffixed.has(i)) return m;
      suffixed.add(i);
      changed = true;
      return { slug: m.slug, name: `${m.name} (${m.slug})` };
    });
  }
  const numbered = new Set<number>();
  for (let changed = true; changed; ) {
    const clash = collisions();
    changed = false;
    out = out.map((m, i) => {
      if (!clash(m) || numbered.has(i)) return m;
      numbered.add(i);
      changed = true;
      return { slug: m.slug, name: `${m.name} · ${i + 1}` };
    });
  }
  if (numbered.size) console.warn(`[model-index] ${numbered.size} link(s) needed a position number; check slugs/names for near-duplicates`);
  return out;
}

/** Category order is fixed; unknown categories are kept under 기타 / Other (never dropped). */
export function groupModelIndex(
  rows: readonly ModelIndexRow[],
  nameOf: (row: ModelIndexRow) => string,
  opts: { locale?: IndexLocale } = {}
): ModelIndexGroup[] {
  const en = opts.locale === "en";
  const known = new Map(
    en ? CATEGORY_ORDER.map(([c]) => [c, CATEGORY_LABELS.en[c] ?? c] as [string, string]) : CATEGORY_ORDER
  );
  const buckets = new Map<string, Map<string, Array<{ slug: string; name: string }>>>();
  const brandLabel = new Map<string, string>();
  for (const row of rows) {
    const rawCat = row.category.trim().toLowerCase();
    const cat = known.has(rawCat) ? rawCat : "other";
    // Same brand written with different case or Unicode normalisation (NFC/NFD) is one group.
    // EN groups by the brand the EN model page shows, so Hangul and Latin spellings of one
    // brand ("비고드" / "Begode") do not become two groups with the same label.
    const stored = row.manufacturer.normalize("NFC").trim();
    const shown = (en ? (stored ? displayManufacturer(stored, "en").normalize("NFC").trim() : "") : stored) ||
      (en ? "Other brands" : "기타 브랜드");
    const brand = shown.toLowerCase();
    if (!brandLabel.has(brand)) brandLabel.set(brand, shown);
    if (!buckets.has(cat)) buckets.set(cat, new Map());
    const brands = buckets.get(cat)!;
    if (!brands.has(brand)) brands.set(brand, []);
    brands.get(brand)!.push({ slug: row.slug, name: nameOf(row) });
  }
  const collator = new Intl.Collator(en ? "en" : "ko", { numeric: true, sensitivity: "base" });
  const order = [...CATEGORY_ORDER.map(([c]) => c), "other"];
  return order
    .filter((cat) => buckets.has(cat))
    .map((cat) => {
      const brands = [...buckets.get(cat)!.entries()]
        .sort(([a], [b]) => collator.compare(brandLabel.get(a)!, brandLabel.get(b)!))
        .map(([brand, models]) => ({
          brand: brandLabel.get(brand)!,
          models: distinctNames(models).sort((x, y) => collator.compare(x.name, y.name) || collator.compare(x.slug, y.slug)),
        }));
      return {
        category: cat,
        label: known.get(cat) ?? (en ? "Other" : "기타"),
        count: brands.reduce((n, b) => n + b.models.length, 0),
        brands,
      };
    });
}
