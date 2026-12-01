/**
 * Database side of the model index pages. It imports no Supabase or Next code
 * (only lib/model-index), so it can be tested with a fake client: published
 * rows only, the category filter on both
 * the page query and the count query, keyset pages on the primary key past the
 * gateway's 1,000-row cap, exact count before/after with one retry
 * (collectModelIndex in lib/model-index.ts). Only the seven columns the index
 * shows are read.
 *
 * Any read problem throws: at runtime ISR then keeps serving the last good page;
 * during `next build` the build stops and Vercel keeps the previous deployment.
 * Zero published models overall also throws (like the RSS feed, which refuses an
 * empty feed): 1,350 published models on 2026-12-01, so zero overall means a
 * broken read (for example an access rule hiding every row), not data — and it
 * must not turn the category pages into empty noindex pages either. One
 * category may legitimately be empty while others are not (for example every
 * model in it unpublished); its page then shows an empty state with noindex
 * instead of stopping every build.
 */
import {
  collectModelIndex,
  MODEL_INDEX_SELECT,
  type IndexCountFetcher,
  type IndexPageFetcher,
  type ModelCategory,
  type ModelIndexRow,
} from "@/lib/model-index";

/** Only the query-builder calls used below (structural, so the Supabase client fits). */
export type IndexClient = { from(table: string): any };

export async function loadModelIndexFrom(client: IndexClient, category?: ModelCategory): Promise<ModelIndexRow[]> {
  const fetchPage: IndexPageFetcher = async (afterId, pageSize) => {
    let query = client.from("pm_models").select(MODEL_INDEX_SELECT).eq("status", "published");
    if (category) query = query.eq("category", category);
    if (afterId !== null) query = query.gt("id", afterId);
    const { data, error } = await query.order("id", { ascending: true }).limit(pageSize);
    if (error) throw new Error(`[model-index] page failed: ${error.message}`);
    return data;
  };

  const countPublished = async (only?: ModelCategory): Promise<number> => {
    let query = client.from("pm_models").select("id", { count: "exact" }).eq("status", "published");
    if (only) query = query.eq("category", only);
    const { count, error } = await query.limit(1);
    if (error || typeof count !== "number") {
      throw new Error(`[model-index] count failed: ${error?.message ?? "missing count"}`);
    }
    return count;
  };
  const fetchCount: IndexCountFetcher = () => countPublished(category);

  const rows = await collectModelIndex(fetchPage, fetchCount);
  // Empty is accepted only for one category while the catalogue has published models.
  if (rows.length === 0 && (!category || (await countPublished()) === 0)) {
    throw new Error("[model-index] no published models");
  }
  return rows;
}
