/**
 * Server-side reader for the model index pages (/models, /categories/<c> and
 * their /en pairs): the cookie-free public client (lib/supabase/server, so ISR
 * stays on) handed to the tested query code in lib/model-index-query.ts.
 */
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { ModelCategory, ModelIndexRow } from "@/lib/model-index";
import { loadModelIndexFrom } from "@/lib/model-index-query";

// React cache: a category page's generateMetadata and the page itself share one read per render.
export const loadModelIndex = cache(async (category?: ModelCategory): Promise<ModelIndexRow[]> =>
  loadModelIndexFrom(await createClient(), category)
);
