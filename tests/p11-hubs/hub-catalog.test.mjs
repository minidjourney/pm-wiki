// Brand keys and the hub derivations (brand pages, category/home summaries, the model page's
// "same brand" and "compared with its category" blocks). Functions are run on small made-up rows
// for the rules, and on every published row for the invariants (PMWIKI_HUB_SNAPSHOT=<all
// published rows>.json; those tests are skipped without it).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";

registerAliases();

const brand = await import(srcUrl("lib/brand.ts"));
const hub = await import(srcUrl("lib/hub-catalog.ts"));
const seo = await import(srcUrl("lib/seo.ts"));
const index = await import(srcUrl("lib/model-index.ts"));
const locale = await import(srcUrl("lib/locale.ts"));

const SNAPSHOT = process.env.PMWIKI_HUB_SNAPSHOT ? JSON.parse(fs.readFileSync(process.env.PMWIKI_HUB_SNAPSHOT, "utf8")) : null;

let seq = 0;
const row = (over = {}) => {
  seq += 1;
  return {
    id: String(seq).padStart(4, "0"),
    slug: `m-${seq}`,
    category: "kickboard",
    manufacturer: "Acme",
    model_name: `모델 ${seq}`,
    model_name_en: null,
    sub_model: null,
    original_price: null,
    used_price_min: null,
    used_price_max: null,
    range_official: null,
    weight: null,
    max_speed: null,
    battery_wh: null,
    release_year: null,
    is_discontinued: false,
    created_at: null,
    updated_at: null,
    ...over,
  };
};

// ---- brand keys ----
test("one key per brand however it is written; nothing to key on gives null", () => {
  assert.equal(brand.brandKey("킹송"), brand.brandKey("KingSong"));
  assert.equal(brand.brandKey("KuKirin"), brand.brandKey("Kukirin"));
  assert.equal(brand.brandKey("  Acme  "), "acme");
  assert.equal(brand.brandKey("A & B"), "a-and-b");
  assert.equal(brand.brandKey("Ninebot"), "segway-ninebot");
  assert.equal(brand.brandKey("Segway"), "segway-ninebot");
  assert.equal(brand.brandKey("롤리고고"), "lolligogo");
  for (const empty of [null, undefined, "", "   ", 0, {}, [], "!!!"]) assert.equal(brand.brandKey(empty), null, String(empty));
  // A product line stored as a brand lands on its maker's page, and a maker on its brand's.
  assert.equal(brand.brandKey("Dualtron"), brand.brandKey("미니모터스"));
  assert.equal(brand.brandKey("Leaperkim"), brand.brandKey("베테랑"));
  assert.equal(brand.brandKey("Veteran(베테랑)"), "veteran");
});

test("two companies with one name get a page each, told apart by the kind of vehicle", () => {
  assert.equal(brand.brandKey("제로", "kickboard"), "zero");
  assert.equal(brand.brandKey("Zero", "kickboard"), "zero");
  assert.equal(brand.brandKey("Zero", "scooter"), "zero-motorcycles");
  assert.equal(brand.brandKey("제로", " Scooter "), "zero-motorcycles");
  assert.equal(brand.brandKey("Zero"), "zero", "without a kind the name alone decides");
  // Other brands are the same company in every kind.
  assert.equal(brand.brandKey("Segway", "scooter"), brand.brandKey("Ninebot", "unicycle"));
  assert.equal(brand.brandKey("Acme", "constructor"), "acme");
  const hubs = hub.buildBrandHubs([
    row({ manufacturer: "제로", category: "kickboard", slug: "zero-10x" }),
    row({ manufacturer: "Zero", category: "scooter", slug: "zero-fxe" }),
  ]);
  assert.deepEqual(hubs.map((h) => [h.key, h.label, h.latin, h.models.map((m) => m.slug)]).sort(), [
    ["zero", "제로", "Zero", ["zero-10x"]],
    ["zero-motorcycles", "Zero Motorcycles", null, ["zero-fxe"]],
  ]);
  // The lists name and link them separately too, and neither is the other's "same brand".
  const merged = hub.mergeBrandSpellings([
    { manufacturer: "제로", category: "kickboard" },
    { manufacturer: "Zero", category: "scooter" },
  ]);
  assert.deepEqual(merged.rows.map((r) => r.manufacturer), ["제로", "Zero Motorcycles"]);
  assert.deepEqual({ ...merged.links }, { "제로": "/brands/zero", "zero motorcycles": "/brands/zero-motorcycles" });
  assert.equal(hub.sameBrandModels({ slug: "zero-10x", manufacturer: "제로", category: "kickboard" }, hubs), null);
});

test("a brand named like an Object.prototype member is an ordinary brand", () => {
  for (const name of ["constructor", "toString", "__proto__", "hasOwnProperty", "valueOf"]) {
    const key = brand.brandKey(name);
    assert.equal(typeof key, "string", name);
    assert.match(key, /^[a-z0-9-]+$/, name);
  }
  const hubs = hub.buildBrandHubs([row({ manufacturer: "constructor" }), row({ manufacturer: "__proto__" })]);
  assert.equal(hubs.length, 2);
  for (const h of hubs) assert.equal(typeof h.label, "string");
  const merged = hub.mergeBrandSpellings([{ manufacturer: "constructor" }, { manufacturer: "toString" }]);
  assert.deepEqual(Object.keys(merged.links).sort(), ["constructor", "tostring"]);
  assert.equal(Object.getPrototypeOf(merged.links), null);
});

test("brand page address: one path segment, Hangul keys percent-encoded", () => {
  assert.equal(brand.brandPath("segway-ninebot"), "/brands/segway-ninebot");
  assert.equal(brand.brandPath("가나"), `/brands/${encodeURIComponent("가나")}`);
  assert.equal(brand.brandPath("a/b"), "/brands/a%2Fb");
});

test("hub label: the Hangul spelling when the data has one, the Latin one beside it", () => {
  const name = brand.brandName("kingsong", new Map([["KingSong", 3], ["킹송", 5]]));
  assert.deepEqual(name, { label: "킹송", latin: "KingSong" });
  assert.deepEqual(brand.brandName("acme", new Map([["Acme", 2]])), { label: "Acme", latin: null });
  assert.equal(brand.brandName("x", new Map([["Extremebull(익스트림불)", 1]])).label, "익스트림불");
  // Deterministic on a tie: plain string order.
  assert.equal(brand.brandName("t", new Map([["비", 1], ["가", 1]])).label, "가");
  // A merged hub is named after its label, not after another spelling stored in it.
  assert.deepEqual(brand.brandName("minimotors", new Map([["미니모터스", 27], ["Dualtron", 2], ["Minimotors", 2]])), { label: "미니모터스", latin: "Minimotors" });
  assert.deepEqual(brand.brandName("segway-ninebot", new Map([["Ninebot", 8], ["세그웨이 나인봇", 15], ["Segway", 5]])), { label: "세그웨이 나인봇", latin: "Segway Ninebot" });
  assert.deepEqual(brand.brandName("zero-motorcycles", new Map([["Zero", 2]])), { label: "Zero Motorcycles", latin: null });
});

// ---- value validity ----
test("a hub model keeps only values the model page would show", () => {
  const good = hub.toHubModel(row({ used_price_min: 100000, used_price_max: 200000, original_price: 500000, range_official: 40, weight: 18.5, max_speed: 25, battery_wh: 551, release_year: 2024 }));
  assert.deepEqual(good.usedBand, [100000, 200000]);
  assert.deepEqual([good.original, good.range, good.weight, good.speed, good.wh, good.year], [500000, 40, 18.5, 25, 551, 2024]);
  // Same rule as lib/seo.ts positiveNumber (a plain numeric string counts, as on the model page).
  assert.equal(hub.toHubModel(row({ range_official: "40" })).range, seo.positiveNumber("40"));
  for (const bad of [0, -1, "40km", "", " ", "1e3", null, undefined, NaN, Infinity, true, [40]]) {
    const m = hub.toHubModel(row({ used_price_min: bad, used_price_max: 200000, original_price: bad, range_official: bad, weight: bad, max_speed: bad, battery_wh: bad, release_year: bad }));
    assert.equal(m.usedBand, null, String(bad));
    assert.deepEqual([m.original, m.range, m.weight, m.speed, m.wh, m.year], [null, null, null, null, null, null], String(bad));
  }
  // A reversed band is not a band; a fractional year is not a year.
  assert.equal(hub.toHubModel(row({ used_price_min: 300000, used_price_max: 200000 })).usedBand, null);
  assert.equal(hub.toHubModel(row({ release_year: 2024.5 })).year, null);
  // Only the literal true marks a model discontinued.
  assert.equal(hub.toHubModel(row({ is_discontinued: "true" })).discontinued, false);
  assert.equal(hub.toHubModel(row({ is_discontinued: true })).discontinued, true);
});

test("median: middle value, mean of the two middle values, null for nothing", () => {
  assert.equal(hub.median([]), null);
  assert.equal(hub.median([7]), 7);
  assert.equal(hub.median([3, 1, 2]), 2);
  assert.equal(hub.median([4, 1, 3, 2]), 2.5);
  const input = [5, 1, 3];
  hub.median(input);
  assert.deepEqual(input, [5, 1, 3], "input order untouched");
});

// ---- hubs ----
test("brand hubs: spellings merged, largest first, models grouped by kind in site order", () => {
  const rows = [
    row({ manufacturer: "킹송", category: "unicycle", release_year: 2022 }),
    row({ manufacturer: "KingSong", category: "unicycle", release_year: 2024 }),
    row({ manufacturer: "KingSong", category: "kickboard" }),
    row({ manufacturer: "Acme" }),
    row({ manufacturer: null }),
    row({ manufacturer: "  " }),
  ];
  const hubs = hub.buildBrandHubs(rows);
  assert.deepEqual(hubs.map((h) => [h.key, h.total]), [["kingsong", 3], ["acme", 1]]);
  const ks = hubs[0];
  assert.equal(ks.path, "/brands/kingsong");
  assert.deepEqual(ks.categories.map((c) => [c.category, c.noun, c.models.length]), [["kickboard", "전동킥보드", 1], ["unicycle", "전동 외발휠", 2]]);
  // Inside a kind: newest year first.
  assert.deepEqual(ks.categories[1].models.map((m) => m.year), [2024, 2022]);
  assert.equal(ks.models.length, ks.total);
});

test("category summary counts only stored values and says how many", () => {
  const rows = [
    row({ range_official: 30, weight: 20, used_price_min: 100000, used_price_max: 300000, updated_at: "2026-12-01T00:00:00+00:00" }),
    row({ range_official: 50, weight: 0, used_price_min: 200000, used_price_max: 500000, updated_at: "2026-12-16T20:00:00+00:00" }),
    row({ range_official: null, weight: null, manufacturer: "Other" }),
    row({ category: "ebike", range_official: 999, manufacturer: "Bike" }),
  ];
  const s = hub.categoryStats(rows, "kickboard");
  assert.equal(s.count, 3);
  assert.equal(s.brandCount, 2);
  assert.equal(s.median.range, 40);
  assert.equal(s.n.range, 2);
  assert.equal(s.median.weight, 20);
  assert.equal(s.n.weight, 1);
  assert.equal(s.median.speed, null);
  assert.equal(s.n.speed, 0);
  assert.deepEqual(s.used, { n: 2, lowMedian: 150000, highMedian: 400000, min: 100000, max: 500000 });
  // Korea-time day of the latest stored update (20:00 UTC is the next day in Korea).
  assert.equal(s.latestDay, "2026-12-17");
  assert.deepEqual(s.topBrands.map((b) => [b.key, b.count]), [["acme", 2], ["other", 1]]);
  const all = hub.categoryStats(rows);
  assert.equal(all.count, 4);
  assert.equal(all.category, "all");
  assert.equal(all.brandCount, 3);
  const none = hub.categoryStats(rows, "scooter");
  assert.equal(none.count, 0);
  assert.equal(none.used, null);
  assert.equal(none.latestDay, undefined);
});

test("peer comparison: a row needs the model's own value and enough models behind the median", () => {
  const many = Array.from({ length: hub.PEER_MIN_MODELS }, (_, i) => row({ range_official: 30 + i, weight: 20, used_price_min: 100000, used_price_max: 200000 }));
  const stats = hub.categoryStats(many, "kickboard");
  const rows = hub.peerComparison({ range_official: 50, weight: 20, max_speed: 25, used_price_min: 150000, used_price_max: 250000 }, stats);
  assert.deepEqual(rows.map((r) => r.key), ["used", "range", "weight"]);
  const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));
  assert.equal(byKey.range.own, "50km");
  assert.equal(byKey.range.median, "34.5km");
  assert.equal(byKey.range.base, hub.PEER_MIN_MODELS);
  assert.equal(byKey.range.difference, "15.5km 더 김");
  assert.equal(byKey.weight.difference, "같음");
  assert.equal(byKey.used.own, "150,000원~250,000원");
  assert.equal(byKey.used.median, "100,000원~200,000원");
  // One model short of the threshold: no medians at all.
  const few = hub.categoryStats(many.slice(1), "kickboard");
  assert.deepEqual(hub.peerComparison({ range_official: 50, weight: 20, used_price_min: 150000, used_price_max: 250000 }, few), []);
  // The model's own invalid values never produce a row.
  assert.deepEqual(hub.peerComparison({ range_official: 0, weight: "20kg", used_price_min: 9, used_price_max: 1 }, stats), []);
  // Lighter / shorter wording.
  const light = hub.peerComparison({ range_official: 20, weight: 12.4 }, stats);
  assert.deepEqual(light.map((r) => r.difference), ["14.5km 더 짧음", "7.6kg 더 가벼움"]);
  // The model's own figure is shown as stored, and a small real difference is not called "같음".
  const close = hub.peerComparison({ weight: 20.02 }, stats)[0];
  assert.deepEqual([close.own, close.median, close.difference], ["20.02kg", "20kg", "0.02kg 더 무거움"]);
  const fine = hub.peerComparison({ weight: 22.18 }, stats)[0];
  assert.deepEqual([fine.own, fine.difference], ["22.18kg", "2.18kg 더 무거움"]);
  // A difference finer than two decimals is stated as approximate, never as equal.
  assert.equal(hub.peerComparison({ weight: 20.004 }, stats)[0].difference, "약 0kg 더 무거움");
});

test("same-brand models: never the model itself, same kind first, capped", () => {
  const rows = [
    row({ slug: "self", manufacturer: "Acme", category: "ebike" }),
    row({ slug: "k1", manufacturer: "Acme", category: "kickboard", release_year: 2026 }),
    row({ slug: "e1", manufacturer: "Acme", category: "ebike", release_year: 2020 }),
    row({ slug: "e2", manufacturer: "acme", category: "ebike", release_year: 2023 }),
    row({ slug: "x", manufacturer: "Other" }),
  ];
  const hubs = hub.buildBrandHubs(rows);
  const got = hub.sameBrandModels({ slug: "self", manufacturer: "ACME", category: "ebike" }, hubs);
  assert.deepEqual(got.models.map((m) => m.slug), ["e2", "e1", "k1"]);
  assert.equal(got.hub.key, "acme");
  assert.equal(hub.sameBrandModels({ slug: "self", manufacturer: "Acme", category: "ebike" }, hubs, 2).models.length, 2);
  // The only model of its brand, an unknown brand, no brand: no block.
  assert.equal(hub.sameBrandModels({ slug: "x", manufacturer: "Other" }, hubs), null);
  assert.equal(hub.sameBrandModels({ slug: "y", manufacturer: "Nobody" }, hubs), null);
  assert.equal(hub.sameBrandModels({ slug: "y", manufacturer: null }, hubs), null);
});

test("recently added: stored creation time, newest first, undated rows left out", () => {
  const rows = [
    row({ slug: "old", created_at: "2026-01-01T00:00:00+00:00" }),
    row({ slug: "new", created_at: "2026-12-16T00:00:00+00:00" }),
    row({ slug: "undated", created_at: null }),
    row({ slug: "bad", created_at: "yesterday" }),
  ];
  assert.deepEqual(hub.latestModels(rows).map((m) => m.slug), ["new", "old"]);
  assert.deepEqual(hub.latestModels(rows, 1).map((m) => m.slug), ["new"]);
});

test("price band text, long and short form", () => {
  assert.equal(hub.bandText(null), null);
  assert.equal(hub.bandText([550000, 750000]), "550,000원~750,000원");
  assert.equal(hub.bandText([550000, 550000]), "550,000원");
  assert.equal(hub.shortBandText(null), null);
  assert.equal(hub.shortBandText([550000, 750000]), "55~75만 원");
  assert.equal(hub.shortBandText([550000, 550000]), "55만 원");
  // The short form is used only when it says exactly what the long one does.
  assert.equal(hub.shortBandText([5000, 750000]), "5,000원~750,000원");
  assert.equal(hub.shortBandText([12000, 14000]), "12,000원~14,000원");
  assert.equal(hub.shortBandText([555000, 750000]), "555,000원~750,000원");
  assert.equal(hub.shortBandText([550000, 845000]), "550,000원~845,000원");
  assert.equal(hub.shortBandText([10000, 20000]), "1~2만 원");
});

test("stored figures are shown as stored; computed figures say so when they are rounded", () => {
  assert.equal(hub.storedNumber(22.18), "22.18");
  assert.equal(hub.storedNumber(70), "70");
  assert.equal(hub.storedNumber(599.04), "599.04");
  assert.equal(hub.computedNumber(26), "26");
  assert.equal(hub.computedNumber(25.95), "25.95");
  assert.equal(hub.computedNumber((25.9 + 26) / 2), "25.95");
  assert.equal(hub.computedNumber(25.955), "약 25.96");
  assert.equal(hub.computedNumber(22.18 - 20), "2.18", "binary float noise is not a digit");
  assert.equal(hub.computedNumber(1 / 3), "약 0.33");
});

// ---- questions ----
test("brand questions state counted figures; a tie is not an answer to 'which one'", () => {
  const rows = [
    row({ model_name: "가", range_official: 40, weight: 20, used_price_min: 100000, used_price_max: 200000 }),
    row({ model_name: "나", range_official: 60, weight: 15, used_price_min: 300000, used_price_max: 400000 }),
    row({ model_name: "다", range_official: null, weight: null }),
  ];
  const [acme] = hub.buildBrandHubs(rows);
  const faqs = hub.brandFaqs(acme);
  assert.deepEqual(faqs.map((f) => f.question), [
    "퍼모위키에 등록된 Acme 모델은 몇 개인가요?",
    "Acme 중고 시세는 어느 정도인가요?",
    "Acme에서 공식 주행거리가 가장 긴 모델은 무엇인가요?",
    "Acme에서 가장 가벼운 모델은 무엇인가요?",
  ]);
  assert.equal(faqs[0].answer, "Acme 모델은 3개가 등록되어 있습니다(전동킥보드 3개).");
  assert.match(faqs[1].answer, /모델 2개의 중고 시세 참고 범위는 모델에 따라 100,000원~400,000원입니다\. 시세는 참고용 추정 범위이며 실제 거래 완료 가격이 아닙니다\.$/);
  assert.equal(faqs[2].answer, "등록 자료 기준으로 「나」이며 공식 주행거리는 60km입니다. 공식 주행거리는 제조사 표기 값이며 실제 주행거리와 다를 수 있습니다.");
  assert.equal(faqs[3].answer, "등록 자료 기준으로 「나」이며 무게는 15kg입니다.");

  const tied = hub.buildBrandHubs([row({ range_official: 60, weight: 15 }), row({ range_official: 60, weight: 15 })])[0];
  assert.deepEqual(hub.brandFaqs(tied).map((f) => f.question), ["퍼모위키에 등록된 Acme 모델은 몇 개인가요?"]);
  // One model with the value is not a comparison either.
  const single = hub.buildBrandHubs([row({ range_official: 60 }), row({})])[0];
  assert.equal(hub.brandFaqs(single).some((f) => f.question.includes("가장 긴")), false);
});

test("category questions appear only with enough models behind them; home questions carry the counts", () => {
  assert.deepEqual(hub.categoryFaqs(hub.categoryStats([], "kickboard")), []);
  const few = hub.categoryFaqs(hub.categoryStats([row({ range_official: 40, used_price_min: 1, used_price_max: 2 })], "kickboard"));
  assert.deepEqual(few.map((f) => f.question), ["퍼모위키에 등록된 전동킥보드 모델은 몇 개인가요?"]);
  const many = Array.from({ length: hub.PEER_MIN_MODELS }, () => row({ range_official: 40, weight: 20, max_speed: 25, battery_wh: 500, used_price_min: 100000, used_price_max: 200000 }));
  const full = hub.categoryFaqs(hub.categoryStats(many, "kickboard"));
  assert.equal(full.length, 3);
  assert.match(full[1].answer, new RegExp(`^전동킥보드의 중고 시세 참고 범위 중앙값은 100,000원~200,000원\\(${hub.PEER_MIN_MODELS}개 기준\\)입니다\\.`));
  assert.match(full[2].answer, new RegExp(`^값이 확인된 등록 모델의 중앙값은 공식 주행거리 40km\\(${hub.PEER_MIN_MODELS}개 기준\\), 무게 20kg\\(${hub.PEER_MIN_MODELS}개 기준\\), 최고 속도 25km/h\\(${hub.PEER_MIN_MODELS}개 기준\\)입니다\\.`));
  // Every median names the number of models it stands on, which is not the size of the category.
  const uneven = [
    ...many,
    ...Array.from({ length: 5 }, () => row({ range_official: 60 })),
    ...Array.from({ length: 3 }, () => row({})),
  ];
  const stats = hub.categoryStats(uneven, "kickboard");
  assert.equal(stats.count, hub.PEER_MIN_MODELS + 8);
  const answers = hub.categoryFaqs(stats);
  assert.match(answers[1].answer, new RegExp(`^전동킥보드의 중고 시세 참고 범위 중앙값은 [\\d,]+원~[\\d,]+원\\(${hub.PEER_MIN_MODELS}개 기준\\)입니다\\.`), "the price median stands on the models with a price band, not on all of them");
  assert.match(answers[2].answer, new RegExp(`공식 주행거리 40km\\(${hub.PEER_MIN_MODELS + 5}개 기준\\), 무게 20kg\\(${hub.PEER_MIN_MODELS}개 기준\\)`));
  const home = hub.homeFaqs(hub.categoryStats(many));
  assert.match(home[0].answer, new RegExp(`현재 ${hub.PEER_MIN_MODELS}개 모델이 1개 브랜드로 등록`));
  assert.equal(home.some((f) => f.question === "모델 정보는 언제 갱신되나요?"), false, "no update question without a stored date");
  for (const f of [...full, ...home]) assert.ok(f.question.trim() && f.answer.trim());
});

// ---- lists ----
test("merging brand spellings changes the brand heading and nothing else", () => {
  const rows = [
    { id: "1", slug: "a", category: "kickboard", manufacturer: "Kaabo", model_name: "카보 맨티스", model_name_en: "Kaabo Mantis", sub_model: null },
    { id: "2", slug: "b", category: "kickboard", manufacturer: "카보", model_name: "카보 울프", model_name_en: null, sub_model: "GT" },
    { id: "3", slug: "c", category: "kickboard", manufacturer: "", model_name: "이름 없음", model_name_en: null, sub_model: null },
  ];
  const merged = hub.mergeBrandSpellings(rows);
  assert.deepEqual(merged.rows.map((r) => r.manufacturer), ["카보", "카보", ""]);
  for (let i = 0; i < rows.length; i += 1) {
    const { manufacturer: _a, ...before } = rows[i];
    const { manufacturer: _b, ...after } = merged.rows[i];
    assert.deepEqual(after, before);
  }
  assert.deepEqual({ ...merged.links }, { "카보": "/brands/kaabo" });
  assert.equal(rows[0].manufacturer, "Kaabo", "input rows untouched");
  // A category page names its brands from the whole catalogue.
  const scoped = hub.mergeBrandSpellings([rows[0]], rows);
  assert.equal(scoped.rows[0].manufacturer, "카보");
});

test("sitemap entries: only brands the page offers for indexing, dated by their latest update", () => {
  const rows = [
    ...Array.from({ length: hub.INDEXABLE_BRAND_MIN }, (_, i) => row({ manufacturer: "Big", updated_at: `2026-12-0${i + 1}T00:00:00+00:00` })),
    ...Array.from({ length: hub.INDEXABLE_BRAND_MIN - 1 }, () => row({ manufacturer: "Small", updated_at: "2026-12-09T00:00:00+00:00" })),
    ...Array.from({ length: hub.INDEXABLE_BRAND_MIN }, () => row({ manufacturer: "가나", updated_at: null })),
  ];
  const entries = hub.brandSitemapEntries("https://www.pmwiki.kr", hub.buildBrandHubs(rows));
  assert.deepEqual(entries.map((e) => e.url).sort(), ["https://www.pmwiki.kr/brands/big", `https://www.pmwiki.kr/brands/${encodeURIComponent("가나")}`].sort());
  const big = entries.find((e) => e.url.endsWith("/big"));
  assert.equal(big.lastModified, `2026-12-0${hub.INDEXABLE_BRAND_MIN}T00:00:00.000Z`);
  const undated = entries.find((e) => !e.url.endsWith("/big"));
  assert.equal("lastModified" in undated, false);
  for (const e of entries) assert.equal(new URL(e.url).pathname.split("/").length, 3);
});

// ---- every published row ----
test("full catalogue: every model with a brand is on exactly one brand page", { skip: !SNAPSHOT }, () => {
  const hubs = hub.buildBrandHubs(SNAPSHOT);
  const seen = new Map();
  for (const h of hubs) {
    assert.match(h.key, /^[a-z0-9\uAC00-\uD7A3]+(-[a-z0-9\uAC00-\uD7A3]+)*$/, h.key);
    assert.ok(h.label.trim(), h.key);
    assert.equal(h.total, h.models.length, h.key);
    assert.equal(h.categories.reduce((n, c) => n + c.models.length, 0), h.total, h.key);
    for (const m of h.models) {
      assert.equal(seen.has(m.slug), false, `${m.slug} on two brand pages`);
      seen.set(m.slug, h.key);
    }
  }
  assert.equal(new Set(hubs.map((h) => h.key)).size, hubs.length);
  assert.equal(new Set(hubs.map((h) => h.label.toLowerCase())).size, hubs.length, "two brand pages with one name");
  const withBrand = SNAPSHOT.filter((r) => brand.brandKey(r.manufacturer, r.category) !== null);
  assert.equal(seen.size, withBrand.length);
  for (const r of withBrand) assert.equal(seen.get(r.slug), brand.brandKey(r.manufacturer, r.category), r.slug);
  // Leaperkim and its Veteran brand share one page.
  assert.equal(hubs.some((h) => h.key === "leaperkim"), false);
  // Zero Motorcycles and the 제로 kick scooters are different companies.
  for (const h of hubs) {
    if (h.key !== "zero" && h.key !== "zero-motorcycles") continue;
    assert.equal(h.categories.length, 1, h.key);
    assert.equal(h.categories[0].category, h.key === "zero" ? "kickboard" : "scooter");
  }
  // The catalogue has real brands to show.
  assert.ok(hubs.filter((h) => h.total >= hub.INDEXABLE_BRAND_MIN).length >= 20);
});

test("full catalogue: a brand page shows each model under the name its own page uses, with its own figures", { skip: !SNAPSHOT }, () => {
  const bySlug = new Map(SNAPSHOT.map((r) => [r.slug, r]));
  for (const h of hub.buildBrandHubs(SNAPSHOT)) {
    for (const m of h.models) {
      const r = bySlug.get(m.slug);
      assert.equal(m.name, index.indexLinkText(r, locale.displayModelName(r, "ko")), m.slug);
      assert.deepEqual(m.usedBand, seo.validPriceBand(r.used_price_min, r.used_price_max), m.slug);
      assert.equal(m.range, seo.positiveNumber(r.range_official), m.slug);
      assert.equal(m.weight, seo.positiveNumber(r.weight), m.slug);
      assert.ok(m.name.trim(), m.slug);
    }
  }
});

test("full catalogue: summaries add up and medians sit inside the stored values", { skip: !SNAPSHOT }, () => {
  const all = hub.categoryStats(SNAPSHOT);
  assert.equal(all.count, SNAPSHOT.length);
  let sum = 0;
  for (const category of index.MODEL_CATEGORIES) {
    const s = hub.categoryStats(SNAPSHOT, category);
    sum += s.count;
    const rows = SNAPSHOT.filter((r) => r.category === category);
    assert.equal(s.count, rows.length, category);
    for (const [key, column] of [["range", "range_official"], ["weight", "weight"], ["speed", "max_speed"], ["wh", "battery_wh"]]) {
      const values = rows.map((r) => seo.positiveNumber(r[column])).filter((v) => v !== null);
      assert.equal(s.n[key], values.length, `${category} ${key}`);
      if (values.length) assert.ok(s.median[key] >= Math.min(...values) && s.median[key] <= Math.max(...values), `${category} ${key}`);
      else assert.equal(s.median[key], null);
    }
    if (s.used) assert.ok(s.used.min <= s.used.lowMedian && s.used.lowMedian <= s.used.highMedian && s.used.highMedian <= s.used.max, category);
    assert.equal(s.topBrands.reduce((n, b) => n + b.count, 0) <= s.count, true);
    for (const f of hub.categoryFaqs(s)) assert.doesNotMatch(`${f.question} ${f.answer}`, /undefined|null|NaN/, category);
  }
  assert.equal(sum, SNAPSHOT.filter((r) => index.isModelCategory(r.category)).length);
  for (const f of hub.homeFaqs(all)) assert.doesNotMatch(`${f.question} ${f.answer}`, /undefined|null|NaN/);
});

test("full catalogue: no question or list text carries a broken value", { skip: !SNAPSHOT }, () => {
  const hubs = hub.buildBrandHubs(SNAPSHOT);
  for (const h of hubs) {
    // Names are taken out first: a brand may really be called "Bounce Infinity".
    const names = [h.label, ...h.models.map((m) => m.name)].sort((x, y) => y.length - x.length);
    for (const f of hub.brandFaqs(h)) {
      let text = `${f.question} ${f.answer}`;
      for (const name of names) text = text.split(name).join("");
      assert.doesNotMatch(text, /undefined|null|NaN|Infinity|(^|[^\d,])0원|~0\D/, h.key);
    }
  }
  const stats = new Map(index.MODEL_CATEGORIES.map((c) => [c, hub.categoryStats(SNAPSHOT, c)]));
  for (const r of SNAPSHOT) {
    const s = stats.get(r.category);
    if (!s) continue;
    for (const p of hub.peerComparison(r, s)) {
      assert.doesNotMatch(`${p.own} ${p.median} ${p.difference}`, /undefined|null|NaN|Infinity/, r.slug);
      assert.ok(p.base >= hub.PEER_MIN_MODELS, r.slug);
    }
    const same = hub.sameBrandModels(r, hubs);
    if (same) assert.equal(same.models.some((m) => m.slug === r.slug), false, r.slug);
  }
});

// ---- brand list groups ----
test("brand list: a brand is listed under every kind it makes, with its count of that kind", () => {
  const hubs = hub.buildBrandHubs([
    row({ manufacturer: "Both", category: "kickboard" }),
    row({ manufacturer: "Both", category: "scooter" }),
    row({ manufacturer: "Both", category: "scooter" }),
    row({ manufacturer: "Kick", category: "kickboard" }),
    row({ manufacturer: "Odd", category: "hoverboard" }),
  ]);
  const groups = hub.brandGroups(hubs).map((g) => [g.category, g.noun, g.brands.map((b) => `${b.hub.label}:${b.count}`)]);
  assert.deepEqual(groups, [
    ["kickboard", "전동킥보드", ["Both:1", "Kick:1"]],
    ["scooter", "전동스쿠터", ["Both:2"]],
    ["other", "기타", ["Odd:1"]],
  ]);
  assert.deepEqual(hub.brandGroups([]), []);
});

test("full catalogue: each group of the brand list has the brand count its category page states", { skip: !SNAPSHOT }, () => {
  const hubs = hub.buildBrandHubs(SNAPSHOT);
  const groups = hub.brandGroups(hubs);
  let listed = 0;
  for (const group of groups) {
    if (group.category === "other") continue;
    const stats = hub.categoryStats(SNAPSHOT, group.category);
    assert.equal(group.brands.length, stats.brandCount, group.category);
    assert.equal(group.brands.reduce((n, b) => n + b.count, 0), stats.count, group.category);
    listed += stats.count;
  }
  assert.equal(listed + (groups.find((g) => g.category === "other")?.brands.reduce((n, b) => n + b.count, 0) ?? 0), SNAPSHOT.length);
  // A brand that makes two kinds is in both groups.
  const niu = groups.filter((g) => g.brands.some((b) => b.hub.key === "niu")).map((g) => g.category);
  assert.deepEqual(niu, ["kickboard", "scooter"]);
});

// ---- names shown on another name's hub ----
test("merged hub: says which other brand names it holds, from the stored spellings and their counts", () => {
  const hubs = hub.buildBrandHubs([
    row({ manufacturer: "베테랑", category: "unicycle" }),
    row({ manufacturer: "Veteran(베테랑)", category: "unicycle" }),
    row({ manufacturer: "Leaperkim", category: "unicycle" }),
    row({ manufacturer: "Leaperkim", category: "unicycle" }),
    row({ manufacturer: "미니모터스", category: "kickboard" }),
    row({ manufacturer: "Dualtron", category: "kickboard" }),
    row({ manufacturer: "나인봇", category: "kickboard" }),
    row({ manufacturer: "Segway", category: "kickboard" }),
    row({ manufacturer: "세그웨이 나인봇", category: "kickboard" }),
    row({ manufacturer: "킹송", category: "unicycle" }),
    row({ manufacturer: "KingSong", category: "unicycle" }),
  ]);
  const of = (key) => hubs.find((h) => h.key === key);
  assert.deepEqual(of("veteran").mergedFrom, [{ name: "Leaperkim", count: 2 }]);
  assert.equal(hub.mergedFromText(of("veteran")), "「Leaperkim」 이름으로 등록된 모델 2개도 이 쪽에 함께 있습니다.");
  assert.deepEqual(of("minimotors").mergedFrom, [{ name: "Dualtron", count: 1 }]);
  // The label already says both names: nothing to add.
  assert.deepEqual(of("segway-ninebot").mergedFrom, []);
  assert.equal(hub.mergedFromText(of("segway-ninebot")), null);
  // Two spellings of one name are not "another name".
  assert.deepEqual(hubs.find((h) => h.label === "킹송").mergedFrom, []);
  // The key of a stored name itself: the same for two spellings of one name, different for two names on one hub.
  assert.equal(brand.spellingKey("Leaperkim"), "leaperkim");
  assert.equal(brand.spellingKey("Veteran(베테랑)"), "veteran");
  assert.equal(brand.spellingKey("킹송"), brand.spellingKey("KingSong"));
  assert.notEqual(brand.spellingKey("Dualtron"), brand.spellingKey("미니모터스"));
  for (const none of ["", "  ", null, undefined, 3]) assert.equal(brand.spellingKey(none), null, String(none));
});

test("merged hub: the hub keeps its own name however many models the other name has, and still names the other", () => {
  // More models are stored as Leaperkim than as Veteran, and nothing is in Hangul.
  const veteran = hub.buildBrandHubs([
    row({ manufacturer: "Veteran", category: "unicycle" }),
    row({ manufacturer: "Leaperkim", category: "unicycle" }),
    row({ manufacturer: "Leaperkim", category: "unicycle" }),
  ])[0];
  assert.deepEqual([veteran.key, veteran.label, veteran.total], ["veteran", "Veteran", 3]);
  assert.deepEqual(veteran.mergedFrom, [{ name: "Leaperkim", count: 2 }]);
  const mini = hub.buildBrandHubs([
    row({ manufacturer: "Minimotors", category: "kickboard" }),
    row({ manufacturer: "Dualtron", category: "kickboard" }),
    row({ manufacturer: "듀얼트론", category: "kickboard" }),
    row({ manufacturer: "듀얼트론", category: "kickboard" }),
  ])[0];
  assert.deepEqual([mini.key, mini.label], ["minimotors", "Minimotors"]);
  assert.deepEqual(mini.mergedFrom, [{ name: "듀얼트론(Dualtron)", count: 3 }]);
  // The model lists use the same name for the heading.
  const merged = hub.mergeBrandSpellings([
    { manufacturer: "Veteran", category: "unicycle" },
    { manufacturer: "Leaperkim", category: "unicycle" },
    { manufacturer: "Leaperkim", category: "unicycle" },
  ]);
  assert.deepEqual([...new Set(merged.rows.map((r) => r.manufacturer))], ["Veteran"]);
  // A hub that exists only as a merge of other names: every spelling counts for the label, and
  // names the label already says are not repeated.
  const sn = hub.buildBrandHubs([row({ manufacturer: "나인봇", category: "kickboard" }), row({ manufacturer: "Segway", category: "kickboard" })])[0];
  assert.deepEqual([sn.key, sn.label, sn.mergedFrom], ["segway-ninebot", "세그웨이 나인봇", []]);
  // Only the other name's models are counted, and two other names are listed largest first.
  const two = hub.buildBrandHubs([
    row({ manufacturer: "세그웨이 나인봇", category: "kickboard" }),
    row({ manufacturer: "미니모터스", category: "kickboard" }),
    row({ manufacturer: "Dualtron", category: "kickboard" }),
  ]);
  assert.deepEqual(two.find((h) => h.key === "minimotors").mergedFrom, [{ name: "Dualtron", count: 1 }]);
  // One name stored under a hub of another key (Zero Motorcycles is keyed apart from 제로 by kind) is not "another name".
  const zero = hub.buildBrandHubs([row({ manufacturer: "Zero", category: "scooter" }), row({ manufacturer: "제로", category: "scooter" })])[0];
  assert.deepEqual([zero.key, zero.mergedFrom], ["zero-motorcycles", []]);
});

test("brand list: inside a kind, the brand with most models of that kind comes first", () => {
  const hubs = hub.buildBrandHubs([
    row({ manufacturer: "Small", category: "kickboard" }),
    row({ manufacturer: "Big", category: "kickboard" }),
    row({ manufacturer: "Big", category: "kickboard" }),
    row({ manufacturer: "Big", category: "kickboard" }),
    row({ manufacturer: "Mid", category: "kickboard" }),
    row({ manufacturer: "Mid", category: "kickboard" }),
    // Small has most of its models elsewhere: its place in the kickboard group follows its kickboard count.
    row({ manufacturer: "Small", category: "scooter" }),
    row({ manufacturer: "Small", category: "scooter" }),
    row({ manufacturer: "Small", category: "scooter" }),
    row({ manufacturer: "Small", category: "scooter" }),
    row({ manufacturer: "Alpha", category: "kickboard" }),
  ]);
  const groups = Object.fromEntries(hub.brandGroups(hubs).map((g) => [g.category, g.brands.map((b) => `${b.hub.label}:${b.count}`)]));
  assert.deepEqual(groups.kickboard, ["Big:3", "Mid:2", "Alpha:1", "Small:1"]);
  assert.deepEqual(groups.scooter, ["Small:4"]);
});

test("computed figures: only float noise is ignored; a real difference is never shown as an exact 0 or as equal", () => {
  // Differences far below what the page shows are still real.
  assert.equal(hub.computedNumber(25.9500000005), "약 25.95");
  assert.equal(hub.computedNumber(25.950001), "약 25.95");
  assert.equal(hub.computedNumber(0.0000000005, 20), "약 0");
  // Noise of a subtraction is as large as the numbers subtracted, not as the result.
  assert.equal(hub.computedNumber(1000.3 - 1000.2, 1000.3), "0.1");
  assert.equal(hub.computedNumber(22.18 - 20, 22.18), "2.18");
  assert.equal(hub.computedNumber((1368.5 + 1368.6) / 2), "1368.55");
  const many = Array.from({ length: hub.PEER_MIN_MODELS }, () => row({ weight: 20 }));
  const stats = hub.categoryStats(many, "kickboard");
  const near = hub.peerComparison({ weight: 20.0000000005 }, stats)[0];
  assert.deepEqual([near.own, near.median, near.difference], ["20.0000000005kg", "20kg", "약 0kg 더 무거움"]);
  const light = hub.peerComparison({ weight: 19.9999999995 }, stats)[0];
  assert.equal(light.difference, "약 0kg 더 가벼움");
  assert.equal(hub.peerComparison({ weight: 20 }, stats)[0].difference, "같음");
  // Two figures that differ at all never have their difference printed as an exact 0.
  for (const tiny of [20.00000000000001, 20.000000000000004, 20.0000000000001]) {
    assert.notEqual(tiny, 20);
    assert.equal(hub.peerComparison({ weight: tiny }, stats)[0].difference, "약 0kg 더 무거움", String(tiny));
  }
  assert.equal(hub.peerComparison({ weight: 19.99999999999999 }, stats)[0].difference, "약 0kg 더 가벼움");
  // The allowance is a few units in the last place: just outside it is a real digit, just inside is noise.
  assert.equal(hub.computedNumber(25.95 + 1e-12), "약 25.95");
  assert.equal(hub.computedNumber(25.95 + 4e-15), "25.95");
  assert.equal(hub.computedNumber(0.1 + 0.2), "0.3");
  assert.equal(hub.computedNumber(0.3 + 1e-14), "약 0.3");
  assert.equal(hub.computedNumber(1000.3 - 1000.2, 1), "약 0.1", "without the size of the operands the subtraction noise looks like a digit");
  // Large figures with a small exact gap are not marked approximate.
  const wide = hub.categoryStats(Array.from({ length: hub.PEER_MIN_MODELS }, () => row({ range_official: 1000.2 })), "kickboard");
  assert.equal(hub.peerComparison({ range_official: 1000.3 }, wide)[0].difference, "0.1km 더 김");
});

test("full catalogue: the merged hubs name the brands they hold, and the counts add up", { skip: !SNAPSHOT }, () => {
  const hubs = hub.buildBrandHubs(SNAPSHOT);
  const stored = (name) => SNAPSHOT.filter((r) => r.manufacturer === name).length;
  assert.deepEqual(hubs.find((h) => h.key === "veteran").mergedFrom, [{ name: "Leaperkim", count: stored("Leaperkim") }]);
  assert.deepEqual(hubs.find((h) => h.key === "minimotors").mergedFrom, [{ name: "Dualtron", count: stored("Dualtron") }]);
  assert.deepEqual(hubs.filter((h) => h.mergedFrom.length).map((h) => h.key).sort(), ["minimotors", "veteran"]);
  for (const h of hubs) for (const entry of h.mergedFrom) assert.ok(entry.count > 0 && entry.count < h.total, h.key);
});
