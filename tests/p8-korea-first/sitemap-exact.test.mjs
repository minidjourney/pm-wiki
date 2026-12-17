// Runs the real app/sitemap.ts (Supabase client replaced by an in-memory stand-in) and compares
// the whole URL list with the expected Korean set. A filter that lets one English section through,
// or drops a Korean section, changes this list.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";

const SLUGS = ["en", "en-route", "english-model", "a b", "한글", "a/b", "%2Fen", "percent%value", "ninebot-max-g2"];
const ROWS = SLUGS.map((slug, i) => ({
  id: String(i + 1).padStart(3, "0"),
  slug,
  updated_at: i % 2 ? "2026-12-01T00:00:00+00:00" : null,
}));

registerAliases();
register("./helpers/stub-hooks.mjs", { parentURL: import.meta.url, data: { rows: ROWS } });

const BASE = "https://www.pmwiki.kr";
const { default: sitemap } = await import(srcUrl("app/sitemap.ts"));
const { listGuides } = await import(srcUrl("lib/guides.ts"));
const { MODEL_CATEGORIES } = await import(srcUrl("lib/model-index.ts"));
const { isEnglishPath, isBlogPath } = await import(srcUrl("lib/search-scope.ts"));

test("the sitemap is exactly the Korean set: static pages, brand list, categories, guides and every model", async () => {
  const entries = await sitemap();
  const urls = entries.map((e) => e.url);
  // No /blog: the blog is unlisted (lib/search-scope.ts BLOG_LISTED, owner decision 2026-12-16).
  const expected = [
    BASE,
    `${BASE}/guides`,
    `${BASE}/models`,
    `${BASE}/brands`,
    ...MODEL_CATEGORIES.map((c) => `${BASE}/categories/${c}`),
    `${BASE}/privacy`,
    `${BASE}/terms`,
    `${BASE}/about`,
    ...listGuides().map((g) => `${BASE}/guides/${g.slug}`),
    ...SLUGS.map((s) => `${BASE}/models/${encodeURIComponent(s)}`),
  ];
  assert.ok(listGuides().length >= 2 && MODEL_CATEGORIES.length === 4);
  assert.deepEqual([...urls].sort(), [...expected].sort());
  assert.equal(new Set(urls).size, urls.length, "no duplicate URL");
  for (const u of urls) assert.equal(isEnglishPath(new URL(u).pathname), false, u);
  for (const u of urls) assert.equal(isBlogPath(new URL(u).pathname), false, u);
  // Models whose slug merely starts with "en" are Korean pages and must stay listed.
  for (const s of ["en", "en-route", "english-model"]) assert.ok(urls.includes(`${BASE}/models/${s}`), s);
});

test("sitemap entries keep their dates and priorities for the Korean pages", async () => {
  const entries = await sitemap();
  const home = entries.find((e) => e.url === BASE);
  assert.equal(home.priority, 1.0);
  const dated = entries.find((e) => e.url === `${BASE}/models/en-route`);
  assert.equal(dated.lastModified, "2026-12-01T00:00:00.000Z");
  const undated = entries.find((e) => e.url === `${BASE}/models/en`);
  assert.equal("lastModified" in undated, false);
});
