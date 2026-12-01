// Model index against a real public snapshot (all published rows, the seven columns the
// index reads). Skipped unless PMWIKI_INDEX_SNAPSHOT points at a JSON file
// {rows:[...]} (2026-12-01: a public snapshot of all 1,350 published rows).
// Runs the real collect path (collectModelIndex with a 1,000-row server cap) → groupModelIndex
// with the same name functions the pages use, and compares every link with the model page H1.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";

registerAliases();
const SNAP = process.env.PMWIKI_INDEX_SNAPSHOT;
const skip = SNAP ? false : "PMWIKI_INDEX_SNAPSHOT not set";
const HANGUL = /[\u3131-\u318e\uac00-\ud7a3]/;

async function setup() {
  const mi = await import(srcUrl("lib/model-index.ts"));
  const loc = await import(srcUrl("lib/locale.ts"));
  const all = JSON.parse(readFileSync(SNAP, "utf8")).rows;
  const sorted = [...all].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const fetchPage = async (after, size) =>
    sorted.filter((r) => after === null || r.id.toLowerCase() > after).slice(0, Math.min(size, 1000));
  const rows = await mi.collectModelIndex(fetchPage, async () => all.length);
  return { mi, loc, all, rows, bySlug: new Map(all.map((r) => [r.slug, r])) };
}

// Same composition as the KO model page H1 (app/(ko)/models/[slug]/page.tsx).
function koH1(loc, r) {
  const name = loc.displayModelName(r, "ko");
  const sub = typeof r.sub_model === "string" ? r.sub_model.trim() : "";
  return sub && loc.shouldShowSubModel(name, r.sub_model, [r.model_name_en]) ? `${name} ${sub}` : name;
}
// Same composition as the EN model page H1 (app/en/models/[slug]/page.tsx + EnModelView.tsx).
function enH1(loc, r) {
  const name = loc.displayModelNameWithoutBrand(r, "en");
  const sub = typeof r.sub_model === "string" ? r.sub_model.trim() : "";
  return sub && loc.shouldShowSubModel(name, r.sub_model, [r.model_name, r.model_name_en]) ? `${name} ${sub}` : name;
}

function flatten(groups) {
  const out = [];
  for (const g of groups) for (const b of g.brands) for (const m of b.models) out.push({ cat: g.category, brand: b.brand, ...m });
  return out;
}

test("KO /models: every published model exactly once, link text = KO H1", { skip }, async () => {
  const { mi, loc, all, rows, bySlug } = await setup();
  assert.equal(rows.length, all.length);
  const links = flatten(mi.groupModelIndex(rows, (r) => mi.indexLinkText(r, loc.displayModelName(r, "ko"))));
  assert.equal(links.length, all.length);
  assert.equal(new Set(links.map((l) => l.slug)).size, all.length);
  const diff = links.filter((l) => l.name !== koH1(loc, bySlug.get(l.slug)));
  assert.equal(diff.length, 0, `first: ${JSON.stringify(diff.slice(0, 3))}`);
});

test("EN /en/models: every published model exactly once, link text = EN H1, brand groups unique", { skip }, async () => {
  const { mi, loc, all, rows, bySlug } = await setup();
  const groups = mi.groupModelIndex(rows, (r) => mi.indexLinkTextEn(r, loc.displayModelNameWithoutBrand(r, "en")), { locale: "en" });
  const links = flatten(groups);
  assert.equal(links.length, all.length);
  assert.equal(new Set(links.map((l) => l.slug)).size, all.length);
  const diff = links.filter((l) => l.name !== enH1(loc, bySlug.get(l.slug)));
  assert.equal(diff.length, 0, `first: ${JSON.stringify(diff.slice(0, 3))}`);
  for (const g of groups) {
    const labels = g.brands.map((b) => b.brand.toLowerCase());
    assert.equal(new Set(labels).size, labels.length, `${g.category}: duplicate brand label`);
  }
});

test("category pages together cover the catalogue (counts per category match the data)", { skip }, async () => {
  const { mi, loc, all } = await setup();
  let total = 0;
  for (const c of mi.MODEL_CATEGORIES) {
    const part = all.filter((r) => r.category === c);
    const groups = mi.groupModelIndex(part, (r) => mi.indexLinkText(r, loc.displayModelName(r, "ko")));
    assert.equal(groups.length, 1, c);
    assert.equal(groups[0].category, c);
    assert.equal(groups[0].count, part.length, c);
    total += part.length;
  }
  assert.equal(total, all.length, "every row is in one of the four categories");
});

test("snapshot facts the pages rely on", { skip }, async () => {
  const { all } = await setup();
  assert.ok(all.length > 1000, "more rows than the gateway cap (paging matters)");
  assert.ok(all.every((r) => typeof r.slug === "string" && r.slug.trim()));
  assert.ok(all.every((r) => ["kickboard", "ebike", "scooter", "unicycle"].includes(r.category)));
  // EN brand headings must be Latin (2026-12: 알톤 → Alton, 이지베이션 → EZVATION added to lib/en-brand).
  const { mi, loc, rows } = await setup();
  const en = mi.groupModelIndex(rows, (r) => mi.indexLinkTextEn(r, loc.displayModelNameWithoutBrand(r, "en")), { locale: "en" });
  const hangulBrands = new Set(en.flatMap((g) => g.brands.map((b) => b.brand)).filter((b) => HANGUL.test(b)));
  console.log(`[snapshot] rows ${all.length}; EN brand labels with Hangul: ${hangulBrands.size}`);
  assert.deepEqual([...hangulBrands], [], "every EN brand heading is in Latin letters (lib/en-brand aliases)");
});

test("EN model titles and brand lines carry no Korean (every published row)", { skip }, async () => {
  const { loc, all } = await setup();
  const badTitle = all.filter((r) => HANGUL.test(loc.brandedModelTitle(r, "en"))).map((r) => r.slug);
  const badBrand = all.filter((r) => HANGUL.test(loc.displayManufacturer(r.manufacturer, "en"))).map((r) => r.slug);
  assert.deepEqual(badTitle.slice(0, 5), [], `EN titles with Korean: ${badTitle.length}`);
  assert.deepEqual(badBrand.slice(0, 5), [], `EN brand lines / JSON-LD brands with Korean: ${badBrand.length}`);
});

test("the two new EN brand names are spelled as in their own rows", { skip }, async () => {
  const { loc, all } = await setup();
  for (const [ko, en] of [["알톤", "Alton"], ["이지베이션", "EZVATION"]]) {
    const rows = all.filter((r) => (r.manufacturer || "").trim() === ko);
    assert.ok(rows.length > 0, ko);
    assert.equal(loc.displayManufacturer(ko, "en"), en);
    for (const r of rows) {
      assert.ok(r.model_name_en.startsWith(`${en} `), `${r.slug}: ${r.model_name_en}`);
      assert.ok(r.slug.startsWith(`${en.toLowerCase()}-`), r.slug);
    }
  }
});
