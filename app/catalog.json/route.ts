import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadHomeModels } from "@/lib/catalog";
import { toModelCard } from "@/lib/home-payload";

/**
 * The whole model grid as card data, in grid order. The home page ships only the first page of
 * each filter; the grid fetches this file once when a visitor presses "더 보기".
 * Rebuilt hourly like the home page. A failed read throws, so the last good copy keeps being
 * served. It is data for the grid, not a page: search engines are told not to index it.
 */
export const revalidate = 3600;

export async function GET() {
  const models = await loadHomeModels(await createClient());
  return NextResponse.json(models.map(toModelCard), {
    headers: { "X-Robots-Tag": "noindex" },
  });
}
