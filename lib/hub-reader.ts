/**
 * Every published model with the columns the hubs summarise (brand pages, category/home summaries,
 * the model page's same-brand and category-median blocks). Same complete-or-throw reader as the
 * search and home lists (lib/catalog.ts readCatalog); lib/hub-source.ts caches the result.
 * No Next/Supabase imports: the client arrives as an argument, so a fake one can test it.
 *
 * The `id` column is needed to page through the table and is dropped afterwards: the result is
 * stored in the data cache, which refuses items over 2MB (tests/p11-hubs keeps an eye on the size).
 */
import { readCatalog } from "@/lib/catalog";
import { HUB_SELECT, type HubRow } from "@/lib/hub-catalog";

export async function loadHubCatalog(client: { from(table: string): any }): Promise<HubRow[]> {
  const rows = await readCatalog<HubRow & { id: string }>(client, "pm_models", HUB_SELECT, ["status", "published"]);
  return rows.map(({ id: _id, ...row }) => row);
}
