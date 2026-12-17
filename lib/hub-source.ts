/**
 * Server-side source of the hub data (lib/hub-catalog.ts).
 *
 * One complete read of the published models is kept and shared by every page that needs it, so
 * regenerating 1,500 model pages does not mean 1,500 catalogue reads.
 *
 * A cached read with a shorter life than the page that makes it shortens the life of that page.
 * So there are two copies, each living exactly as long as the pages that read it:
 *
 * - `loadHub()` reads the hourly copy, for the pages rebuilt every hour (home, /brands,
 *   /brands/<key>, the category pages, about, llms.txt). It throws when the read fails: those
 *   pages then keep their last good copy (ISR), exactly like the model lists.
 * - `loadHubOptional()` reads the daily copy, for the optional blocks of the model pages, which
 *   are kept for a day. (Reading the hourly copy there made a model page an hourly page.)
 *   It never throws and never waits longer than its budget (plus a quarter of a second when it
 *   has to ask for a short life): the model page shows its facts without the optional blocks
 *   rather than failing or hanging. A page built without them is given a short life, so it is
 *   rebuilt on the first visit after a few minutes instead of staying without the blocks for
 *   its day.
 */
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { loadHubCatalog } from "@/lib/hub-reader";
import type { HubRow } from "@/lib/hub-catalog";

const readCatalogue = async (): Promise<HubRow[]> => loadHubCatalog(await createClient());

/** Hourly copy: as long-lived as the hub pages (`revalidate = 3600`). */
const readHourly = unstable_cache(readCatalogue, ["pmwiki-hub-catalog-v1"], { revalidate: 3600 });
/** Daily copy: as long-lived as the model pages (`revalidate = 86400`). Its own key, so each copy has one writer and one life. */
const readDaily = unstable_cache(readCatalogue, ["pmwiki-hub-catalog-v1", "model-pages"], { revalidate: 86400 });

/**
 * A short in-process copy in front of each data-cache copy. A burst of page regenerations in one
 * server instance then shares one lookup, and if the data cache ever refuses the list (items over
 * 2MB are not stored) the pages still do not read the whole catalogue once each.
 * A failed read is not kept: the next call tries again.
 */
const MEMO_MS = 10 * 60 * 1000;

function shared(read: () => Promise<HubRow[]>): () => Promise<HubRow[]> {
  let memo: { at: number; rows: Promise<HubRow[]> } | null = null;
  return () => {
    const now = Date.now();
    if (!memo || now - memo.at > MEMO_MS) {
      const rows = read();
      memo = { at: now, rows };
      rows.catch(() => {
        if (memo?.rows === rows) memo = null;
      });
    }
    return memo.rows;
  };
}

const recentHourly = shared(readHourly);
const recentDaily = shared(readDaily);

/** React cache: generateMetadata and the page share one lookup per render. */
export const loadHub = cache(async (): Promise<HubRow[]> => recentHourly());
const loadHubForModelPages = cache(async (): Promise<HubRow[]> => recentDaily());

const OPTIONAL_TIMEOUT_MS = 2500;

/**
 * Reading this gives the page that reads it a life of five minutes (see the note at the top).
 * That is all it is for: its function always fails, so nothing is ever stored and no write is
 * left for the framework to finish after the page has gone out.
 */
const NOTHING_TO_STORE = new Error("rebuild-soon marker: nothing to store");
const rebuildSoon = unstable_cache(async (): Promise<never> => Promise.reject(NOTHING_TO_STORE), ["pmwiki-hub-optional-retry-v2"], { revalidate: 300 });

/**
 * The short life is registered with the page as soon as the read above has made its key, before
 * the cache layer is asked for a stored copy (there never is one). The wait gives that
 * registration time to happen and is cut off here, so a slow or hanging cache layer cannot hold
 * the page. (If the registration itself fails, nothing else can shorten the page's life: it then
 * keeps its usual one.)
 */
const REBUILD_MARK_WAIT_MS = 250;

function timeout(ms: number): { ended: Promise<null>; clear: () => void } {
  let id: ReturnType<typeof setTimeout> | undefined;
  const ended = new Promise<null>((resolve) => {
    id = setTimeout(() => resolve(null), ms);
  });
  return { ended, clear: () => clearTimeout(id) };
}

async function askForRebuild(): Promise<void> {
  const wait = timeout(REBUILD_MARK_WAIT_MS);
  try {
    await Promise.race([rebuildSoon().catch(() => undefined), wait.ended]);
  } finally {
    wait.clear();
  }
}

export async function loadHubOptional(timeoutMs: number = OPTIONAL_TIMEOUT_MS): Promise<HubRow[] | null> {
  const budget = timeout(timeoutMs);
  let rows: HubRow[] | null;
  try {
    rows = await Promise.race([loadHubForModelPages().catch(() => null), budget.ended]);
  } finally {
    budget.clear();
  }
  // Without the rows the page goes out without its optional blocks: ask for it to be rebuilt soon.
  if (rows === null) await askForRebuild();
  return rows;
}
