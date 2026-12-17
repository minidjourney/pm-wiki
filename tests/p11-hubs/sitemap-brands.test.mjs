// Runs the real app/sitemap.ts (Supabase client replaced by the in-memory stand-in) on a catalogue
// with brands: brand pages enter the sitemap only from INDEXABLE_BRAND_MIN models, dated by their
// latest stored update, and every model stays listed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";

const BRANDS = [
  ["Acme", 4],
  ["킹송", 2],
  ["KingSong", 1],
  ["Tiny", 2],
  ["가나다", 3],
  [null, 2],
];
const ROWS = [];
for (const [manufacturer, n] of BRANDS) {
  for (let i = 0; i < n; i += 1) {
    const k = ROWS.length + 1;
    ROWS.push({
      id: String(k).padStart(3, "0"),
      slug: `model-${k}`,
      category: "kickboard",
      manufacturer,
      model_name: `모델 ${k}`,
      updated_at: `2026-12-${String(k).padStart(2, "0")}T00:00:00+00:00`,
    });
  }
}

registerAliases();
register("../p8-korea-first/helpers/stub-hooks.mjs", { parentURL: import.meta.url, data: { rows: ROWS } });

const BASE = "https://www.pmwiki.kr";
const { default: sitemap } = await import(srcUrl("app/sitemap.ts"));
const { INDEXABLE_BRAND_MIN } = await import(srcUrl("lib/hub-catalog.ts"));

test("brand pages are listed from the indexing threshold up, with merged spellings counted together", async () => {
  const entries = await sitemap();
  const urls = entries.map((e) => e.url);
  assert.equal(INDEXABLE_BRAND_MIN, 3);
  const brandUrls = urls.filter((u) => u.startsWith(`${BASE}/brands/`)).sort();
  // 킹송 (2) + KingSong (1) are one brand of three models; Tiny (2) stays out.
  assert.deepEqual(brandUrls, [`${BASE}/brands/acme`, `${BASE}/brands/kingsong`, `${BASE}/brands/${encodeURIComponent("가나다")}`].sort());
  assert.ok(urls.includes(`${BASE}/brands`));
  assert.equal(new Set(urls).size, urls.length, "no duplicate URL");
  for (const row of ROWS) assert.ok(urls.includes(`${BASE}/models/${row.slug}`), row.slug);
  for (const u of urls) assert.doesNotThrow(() => new URL(u));
});

test("a brand page is dated by the latest stored update among its models", async () => {
  const entries = await sitemap();
  const acme = entries.find((e) => e.url === `${BASE}/brands/acme`);
  assert.equal(acme.lastModified, "2026-12-04T00:00:00.000Z");
  const kingsong = entries.find((e) => e.url === `${BASE}/brands/kingsong`);
  assert.equal(kingsong.lastModified, "2026-12-07T00:00:00.000Z");
  assert.equal(acme.changeFrequency, "weekly");
  assert.ok(acme.priority < entries.find((e) => e.url === `${BASE}/models/model-1`).priority);
});
