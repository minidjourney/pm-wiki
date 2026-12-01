// Model index (/models, /categories/<c> and the /en pairs) — lib/model-index.ts.
// Ported from the round-6 review tests (2026-11-04..05, seven independent reviews, last
// passed=true) so the reviewed KO behaviour stays pinned, plus the 2026-12 EN additions.
// Self-contained: no npm packages, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SRC, registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";

registerAliases();
const load = () => import(srcUrl("lib/model-index.ts"));
const locale = () => import(srcUrl("lib/locale.ts"));
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const stripComments = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
const key = (s) => s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
const quiet = async (fn) => {
  const w = console.warn;
  console.warn = () => {};
  try {
    return await fn();
  } finally {
    console.warn = w;
  }
};

const row = (i, extra = {}) => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
  slug: `m-${i}`,
  category: ["kickboard", "ebike", "scooter", "unicycle"][i % 4],
  manufacturer: `브랜드${i % 3}`,
  model_name: `모델 ${i}`,
  model_name_en: null,
  ...extra,
});
const mk = (id, slug, name) => ({ id, slug, category: "ebike", manufacturer: "B", model_name: name, model_name_en: null, sub_model: null });
const names = async (rows) => {
  const { groupModelIndex } = await load();
  return groupModelIndex(rows, (r) => r.model_name)[0].brands[0].models.map((m) => m.name);
};

function pager(rows, cap) {
  const sorted = [...rows].sort((a, b) => (a.id < b.id ? -1 : 1));
  return async (afterId, size) =>
    sorted.filter((r) => afterId === null || r.id.toLowerCase() > afterId).slice(0, Math.min(size, cap));
}

// ---- collection (round 6) ----

test("collects every published row past a server cap smaller than the page size", async () => {
  const { collectModelIndex } = await load();
  const rows = Array.from({ length: 1350 }, (_, i) => row(i));
  const got = await collectModelIndex(pager(rows, 1000), async () => 1350, { pageSize: 1000 });
  assert.equal(got.length, 1350);
  assert.equal(new Set(got.map((r) => r.slug)).size, 1350);
  const capped = await collectModelIndex(pager(rows, 123), async () => 1350, { pageSize: 1000 });
  assert.equal(capped.length, 1350);
});

test("fails loudly on count mismatch, duplicates, invalid ids or non-list pages; skips only rows without slug", async () => {
  const { collectModelIndex } = await load();
  const rows = Array.from({ length: 5 }, (_, i) => row(i));
  await assert.rejects(collectModelIndex(pager(rows, 10), async () => 6));
  const dup = [...rows, { ...rows[1], id: rows[1].id.toUpperCase() }];
  await assert.rejects(collectModelIndex(async (a) => (a === null ? dup : []), async () => 6));
  await assert.rejects(collectModelIndex(async (a) => (a === null ? [row(0, { id: 5 })] : []), async () => 1));
  const noSlug = await quiet(() =>
    collectModelIndex(async (a) => (a === null ? [row(0, { slug: "" }), row(1)] : []), async () => 2)
  );
  assert.deepEqual(noSlug.map((r) => r.slug), [row(1).slug]);
  const noName = await collectModelIndex(async (a) => (a === null ? [row(0, { model_name: null }), row(1)] : []), async () => 2);
  assert.deepEqual(noName.map((r) => r.slug), [row(0).slug, row(1).slug]);
  const cat7 = await collectModelIndex(async (a) => (a === null ? [row(0, { category: 7 })] : []), async () => 1);
  assert.equal(cat7[0].category, "");
  await assert.rejects(collectModelIndex(async () => ({}), async () => 0));
  await assert.rejects(collectModelIndex(async (a, size) => (a === null ? Array.from({ length: size + 1 }, (_, i) => row(i)) : []), async () => 3, { pageSize: 2 }));
});

test("a count that changes during the read is retried once, then fails", async () => {
  const { collectModelIndex } = await load();
  const rows = Array.from({ length: 4 }, (_, i) => row(i));
  let calls = 0;
  const flaky = async () => (++calls === 1 ? 5 : 4); // first count is stale, later ones agree
  assert.equal((await collectModelIndex(pager(rows, 10), flaky)).length, 4);
  await assert.rejects(collectModelIndex(pager(rows, 10), async () => 5), /count mismatch/);
});

test("a count that changes after the rows were read is refused (after check: before 4, read 4, after 5)", async () => {
  const { collectModelIndex } = await load();
  const rows = Array.from({ length: 4 }, (_, i) => row(i));
  const counts = [4, 5, 5, 5, 5];
  let call = 0;
  await assert.rejects(
    collectModelIndex(pager(rows, 10), async () => counts[Math.min(call++, counts.length - 1)]),
    /count mismatch \(before 5, read 4, after 5\)/
  );
});

test("rows that arrive out of id order are refused", async () => {
  const { collectModelIndex } = await load();
  await assert.rejects(collectModelIndex(async (a) => (a === null ? [row(3), row(1)] : []), async () => 2), /ascending id order/);
});

test("two rows with the same slug (different ids) are refused — one href would be listed twice", async () => {
  const { collectModelIndex } = await load();
  await assert.rejects(
    collectModelIndex(async (a) => (a === null ? [row(1, { slug: "same" }), row(2, { slug: "same" })] : []), async () => 2),
    /duplicate slug/
  );
});

test("blank model_name falls back to the English name, then the slug", async () => {
  const { collectModelIndex } = await load();
  const page = [
    { id: "a1", slug: "s1", category: "kickboard", manufacturer: "M", model_name: "One" },
    { id: "a2", slug: "bad-name", category: "kickboard", manufacturer: "M", model_name: "   ", model_name_en: null },
    { id: "a3", slug: "s3", category: "ebike", manufacturer: "M", model_name: "  ", model_name_en: "Three EN" },
    { id: "a4", slug: null, category: "ebike", manufacturer: "M", model_name: "NoSlug" },
  ];
  const got = await quiet(() => collectModelIndex(async (after) => (after === null ? page : []), async () => 4));
  assert.deepEqual(got.map((r) => r.slug), ["s1", "bad-name", "s3"]);
  assert.equal(got.find((r) => r.slug === "bad-name").model_name, "bad-name");
  assert.equal(got.find((r) => r.slug === "s3").model_name, "Three EN");
});

// ---- grouping and link text, KO (round 6, unchanged behaviour) ----

test("groups by category order, then brand, keeping unknown categories visible", async () => {
  const { groupModelIndex } = await load();
  const rows = [
    row(1, { category: "ebike", manufacturer: "나", model_name: "B" }),
    row(2, { category: "kickboard", manufacturer: "다", model_name: "Z" }),
    row(3, { category: "kickboard", manufacturer: "가", model_name: "Y" }),
    row(4, { category: "kickboard", manufacturer: "가", model_name: "X" }),
    row(5, { category: "hoverboard", manufacturer: "라", model_name: "Q" }),
  ];
  const groups = groupModelIndex(rows, (r) => r.model_name);
  assert.deepEqual(groups.map((g) => g.category), ["kickboard", "ebike", "other"]);
  assert.equal(groups[0].label, "전동킥보드");
  assert.equal(groups[0].count, 3);
  assert.deepEqual(groups[0].brands.map((b) => b.brand), ["가", "다"]);
  assert.deepEqual(groups[0].brands[0].models.map((m) => m.name), ["X", "Y"]);
  assert.equal(groups.reduce((n, g) => n + g.count, 0), rows.length);
  assert.equal(groups[2].label, "기타");
});

test("brand and category normalisation (case, spaces, NFC/NFD)", async () => {
  const { groupModelIndex } = await load();
  const nfd = "샤오미".normalize("NFD");
  const rows = [
    { id: "1", slug: "a", category: "kickboard", manufacturer: "Segway", model_name: "A" },
    { id: "2", slug: "b", category: " kickboard", manufacturer: "segway", model_name: "B" },
    { id: "3", slug: "c", category: "Kickboard", manufacturer: "샤오미", model_name: "C" },
    { id: "4", slug: "d", category: "kickboard", manufacturer: nfd, model_name: "D" },
  ];
  const groups = groupModelIndex(rows, (r) => r.model_name);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].category, "kickboard");
  assert.equal(groups[0].brands.length, 2);
  assert.equal(groups[0].count, 4);
});

test("KO link text follows the model page H1 rule", async () => {
  const { indexLinkText } = await load();
  assert.equal(indexLinkText({ model_name: "나인봇 맥스", sub_model: "G2" }, "나인봇 맥스"), "나인봇 맥스 G2");
  assert.equal(indexLinkText({ model_name: "나인봇 맥스 G2", sub_model: "g2" }, "나인봇 맥스 G2"), "나인봇 맥스 G2");
  assert.equal(indexLinkText({ model_name: "X", sub_model: null }, "X"), "X");
  assert.equal(indexLinkText({ model_name: "Inmotion S1", sub_model: "S" }, "Inmotion S1"), "Inmotion S1");
  assert.equal(indexLinkText({ model_name: "브이셋 11+ 60V (31.2Ah)", sub_model: "31.2Ah" }, "브이셋 11+ 60V (31.2Ah)"), "브이셋 11+ 60V (31.2Ah)");
  assert.equal(indexLinkText({ model_name: "G30/G30D", sub_model: "G30D" }, "G30/G30D"), "G30/G30D");
});

test("the KO H1 rule in model-index is the one the KO model page renders", () => {
  const page = stripComments(read("app/(ko)/models/[slug]/page.tsx"));
  assert.match(page, /const displayName = displayModelName\(model, "ko"\);/);
  assert.match(page, /shouldShowSubModel\(displayName, model\.sub_model, \[model\.model_name_en\]\)/);
  assert.match(read("lib/model-index.ts"), /shouldShowSubModel\(name, sub, \[row\.model_name_en\]\)/);
});

// ---- distinct link text inside one brand (round 6) ----

test("links whose text would collide inside one brand are told apart by slug; unique ones stay as H1", async () => {
  const { groupModelIndex, indexLinkText } = await load();
  const synth = [
    { id: "1", slug: "s1", category: "unicycle", manufacturer: "Inmotion", model_name: "Inmotion S1", model_name_en: null, sub_model: null },
    { id: "2", slug: "s1-s", category: "unicycle", manufacturer: "Inmotion", model_name: "Inmotion S1", model_name_en: null, sub_model: "S" },
    { id: "3", slug: "v11", category: "unicycle", manufacturer: "Inmotion", model_name: "Inmotion V11", model_name_en: null, sub_model: null },
  ];
  const got = groupModelIndex(synth, (r) => indexLinkText(r, r.model_name))[0].brands[0].models.map((m) => m.name);
  assert.equal(new Set(got).size, 3);
  assert.ok(got.includes("Inmotion S1 (s1)") && got.includes("Inmotion S1 (s1-s)"), JSON.stringify(got));
  assert.ok(got.includes("Inmotion V11"));
});

test("links that only differ by spacing, case or Unicode form are still told apart", async () => {
  const nfc = "인모션 S1".normalize("NFC"), nfd = "인모션 S1".normalize("NFD");
  const got = await names([mk("1", "a", "Inmotion S1"), mk("2", "b", "Inmotion  S1"), mk("3", "c", "inmotion s1"), mk("4", "d", nfc), mk("5", "e", nfd)]);
  assert.equal(new Set(got.map(key)).size, got.length, JSON.stringify(got));
});

test("a slug suffix never collides with another model name in the same brand", async () => {
  const got = await names([mk("1", "a", "X"), mk("2", "b", "X"), mk("3", "c", "X (a)")]);
  assert.equal(new Set(got).size, 3, JSON.stringify(got));
});

test("a long chain of suffix collisions ends with unique text and no position numbers", async () => {
  const got = await quiet(() =>
    names([mk("1", "a", "X"), mk("2", "b", "X"), mk("3", "c", "X (a)"), mk("4", "d", "X (a) (c)"), mk("5", "e", "X (a) (c) (d)"), mk("6", "f", "X (a) (c) (d) (e)")])
  );
  assert.equal(new Set(got.map(key)).size, 6, JSON.stringify(got));
  assert.ok(got.every((n) => !n.includes(" · ")), JSON.stringify(got));
});

test("two suffixed links that still read the same get told apart", async () => {
  for (const [s1, s2] of [["Pro 4", "Pro  4"], ["Pro", "pro"], ["프로".normalize("NFC"), "프로".normalize("NFD")]]) {
    const got = await quiet(() => names([mk("1", s1, "Xiaomi 4"), mk("2", s2, "Xiaomi 4")]));
    assert.equal(new Set(got.map(key)).size, 2, JSON.stringify(got));
  }
});

test("each normalisation axis alone (case, spaces, NFC/NFD, trim) triggers the slug suffix", async () => {
  for (const [a, b] of [["Inmotion S1", "inmotion s1"], ["Inmotion S1", "Inmotion  S1"], ["인모션 S1".normalize("NFC"), "인모션 S1".normalize("NFD")], ["g30", " g30"]]) {
    const got = await names([mk("1", "a", a), mk("2", "b", b)]);
    assert.ok(got.every((n) => /\((a|b)\)$/.test(n)), JSON.stringify(got));
  }
});

test("numbering repeats until nothing collides", async () => {
  const got = await quiet(() =>
    names([mk("1", "pro", "Xiaomi 4"), mk("2", "Pro", "Xiaomi 4"), mk("3", "z", "Xiaomi 4 (pro) · 1"), mk("4", "y", "Xiaomi 4 (Pro) · 2")])
  );
  assert.equal(new Set(got.map(key)).size, 4, JSON.stringify(got));
});

test("distinct names are never suffixed", async () => {
  assert.deepEqual(await names([mk("1", "a", "X"), mk("2", "b", "Y")]), ["X", "Y"]);
});

test("model-index comments match the code (reviewed wording kept)", () => {
  const src = read("lib/model-index.ts");
  assert.doesNotMatch(src.split("*/")[0], /without slug\/name/);
  assert.doesNotMatch(src, /repeat until nothing collides/);
  assert.doesNotMatch(src, /position in the brand list/);
  assert.match(src, /input order/i);
  assert.match(src, /parenthes/i);
});

// ---- 2026-12 additions: EN pages and category pages ----

test("EN grouping: English labels, brands merged by the brand the EN page shows", async () => {
  const { groupModelIndex } = await load();
  const { CATEGORY_LABELS, displayManufacturer } = await locale();
  assert.equal(displayManufacturer("비고드", "en"), "Begode"); // precondition from lib/en-brand
  const rows = [
    { id: "1", slug: "a", category: "unicycle", manufacturer: "비고드", model_name: "비고드 마스터", model_name_en: "Begode Master" },
    { id: "2", slug: "b", category: "unicycle", manufacturer: "Begode", model_name: "Begode T4", model_name_en: "Begode T4" },
    { id: "3", slug: "c", category: "unicycle", manufacturer: "", model_name: "무명", model_name_en: "Nameless" },
    { id: "4", slug: "d", category: "hoverboard", manufacturer: "Acme", model_name: "Hover", model_name_en: "Hover" },
  ];
  const en = groupModelIndex(rows, (r) => r.model_name_en, { locale: "en" });
  assert.deepEqual(en.map((g) => g.label), [CATEGORY_LABELS.en.unicycle, "Other"]);
  assert.deepEqual(en[0].brands.map((b) => b.brand), ["Begode", "Other brands"]);
  assert.deepEqual(en[0].brands[0].models.map((m) => m.slug), ["a", "b"]);
  // KO keeps the reviewed behaviour: the two spellings stay two groups with their own labels.
  const ko = groupModelIndex(rows, (r) => r.model_name);
  assert.deepEqual(ko[0].brands.map((b) => b.brand).sort(), ["Begode", "기타 브랜드", "비고드"].sort());
  assert.equal(ko[1].label, "기타");
});

test("EN link text follows the EN model page H1 rule (both stored names cover the sub model)", async () => {
  const { indexLinkTextEn } = await load();
  assert.equal(indexLinkTextEn({ model_name: "나인봇 맥스", model_name_en: "Max", sub_model: "G2" }, "Max"), "Max G2");
  assert.equal(indexLinkTextEn({ model_name: "나인봇 맥스 G2", model_name_en: "Max", sub_model: "G2" }, "Max"), "Max");
  assert.equal(indexLinkTextEn({ model_name: "X", model_name_en: "Max G2", sub_model: "g2" }, "Max G2"), "Max G2");
  assert.equal(indexLinkTextEn({ model_name: "X", model_name_en: null, sub_model: null }, "X"), "X");
});

test("the EN H1 rule in model-index is the one the EN model page renders", () => {
  assert.match(stripComments(read("app/en/models/[slug]/page.tsx")), /const displayName = displayModelNameWithoutBrand\(model, "en"\);/);
  assert.match(
    stripComments(read("app/en/models/[slug]/EnModelView.tsx")),
    /shouldShowSubModel\(displayName, model\.sub_model, \[model\.model_name, model\.model_name_en\]\)/
  );
  assert.match(read("lib/model-index.ts"), /shouldShowSubModel\(name, sub, \[row\.model_name, row\.model_name_en\]\)/);
});

test("category keys, order and KO labels agree with lib/locale", async () => {
  const { MODEL_CATEGORIES, isModelCategory, groupModelIndex } = await load();
  const { CATEGORY_LABELS } = await locale();
  assert.deepEqual([...MODEL_CATEGORIES], ["kickboard", "ebike", "scooter", "unicycle"]);
  const rows = MODEL_CATEGORIES.map((c, i) => row(i, { category: c }));
  const ko = groupModelIndex(rows, (r) => r.model_name);
  assert.deepEqual(ko.map((g) => g.category), [...MODEL_CATEGORIES]);
  assert.deepEqual(ko.map((g) => g.label), MODEL_CATEGORIES.map((c) => CATEGORY_LABELS.ko[c]));
  assert.ok(isModelCategory("ebike"));
  for (const bad of ["Ebike", " ebike", "other", "", null, 3, "hoverboard"]) assert.equal(isModelCategory(bad), false);
});

test("brand names that look like object keys stay plain text (EN grouping does not crash)", async () => {
  const { groupModelIndex } = await load();
  const { displayManufacturer, brandedModelTitle } = await locale();
  for (const raw of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
    assert.equal(displayManufacturer(raw, "en"), raw);
    assert.equal(typeof brandedModelTitle({ manufacturer: raw, model_name: "X1", model_name_en: "X1" }, "en"), "string");
  }
  // a Hangul-heavy name with such a token goes through the token table (latinize) path
  assert.equal(displayManufacturer("가나다라마바사아자차카 constructor", "en"), "가나다라마바사아자차카 constructor");
  const rows = ["constructor", "__proto__", "toString"].map((m, i) => row(i, { category: "ebike", manufacturer: m, model_name: `M${i}`, model_name_en: `M${i}` }));
  const en = groupModelIndex(rows, (r) => r.model_name_en, { locale: "en" });
  assert.deepEqual(en[0].brands.map((b) => b.brand).sort(), ["__proto__", "constructor", "toString"]);
});

test("EN names drop the brand the EN page already shows (H1 rule), aliases included", async () => {
  const { displayModelNameWithoutBrand, displayManufacturer } = await locale();
  assert.equal(displayManufacturer("알톤", "en"), "Alton");
  assert.equal(displayManufacturer("이지베이션", "en"), "EZVATION");
  assert.equal(
    displayModelNameWithoutBrand({ manufacturer: "알톤", model_name: "알톤 스페이드 24", model_name_en: "Alton Spade 24 2025 model 48V (15Ah, PAS/Throttle)" }, "en"),
    "Spade 24 2025 model 48V (15Ah, PAS/Throttle)"
  );
  assert.equal(displayModelNameWithoutBrand({ manufacturer: "Apollo", model_name: "Apollo Air 36V (15Ah)", model_name_en: "Apollo Air 36V (15Ah)" }, "en"), "Air 36V (15Ah)");
});
