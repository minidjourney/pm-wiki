/**
 * Server-side source of the hub data (lib/hub-catalog.ts).
 *
 * One complete read of the published models is kept for an hour and shared by every page that
 * needs it (home, /brands, /brands/<key>, the category pages and the optional blocks of the
 * model pages), so regenerating 1,500 model pages does not mean 1,500 catalogue reads.
 *
 * - `loadHub()` throws when the read fails: the hub pages then keep their last good copy (ISR),
 *   exactly like the model lists.
 * - `loadHubOptional()` never throws and never waits longer than its budget: the model page shows
 *   its facts without the optional blocks rather than failing or hanging.
 */
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { loadHubCatalog } from "@/lib/hub-reader";
import type { HubRow } from "@/lib/hub-catalog";

const readHub = unstable_cache(async (): Promise<HubRow[]> => loadHubCatalog(await createClient()), ["pmwiki-hub-catalog-v1"], {
  revalidate: 3600,
});

/**
 * A short in-process copy in front of the data cache. A burst of model-page regenerations in one
 * server instance then shares one lookup, and if the data cache ever refuses the list (items over
 * 2MB are not stored) the pages still do not read the whole catalogue once each.
 * A failed read is not kept: the next call tries again.
 */
const MEMO_MS = 10 * 60 * 1000;
let memo: { at: number; rows: Promise<HubRow[]> } | null = null;

function recentHub(): Promise<HubRow[]> {
  const now = Date.now();
  if (!memo || now - memo.at > MEMO_MS) {
    const rows = readHub();
    memo = { at: now, rows };
    rows.catch(() => {
      if (memo?.rows === rows) memo = null;
    });
  }
  return memo.rows;
}

/** React cache: generateMetadata and the page share one lookup per render. */
export const loadHub = cache(async (): Promise<HubRow[]> => recentHub());

const OPTIONAL_TIMEOUT_MS = 2500;

export async function loadHubOptional(timeoutMs: number = OPTIONAL_TIMEOUT_MS): Promise<HubRow[] | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  try {
    return await Promise.race([loadHub().catch(() => null), deadline]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
