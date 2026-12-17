// Display and ranking fixes found by running the real functions over the published catalogue:
//  5) fenced code in guide markdown is a real block (it was shown as literal <pre …> text),
//  6) a card shows the used-price band when there is no list price (it said "no price info"),
//  7) battery capacity or voltage is shown when only one of the two is known,
//  8) "similar models" are chosen by similarity; popularity only breaks ties.
// Run: node --test tests/*/*.test.mjs   (PMWIKI_QUALITY_SNAPSHOT=<all published rows>.json adds the full-catalogue checks)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { registerAliases, srcUrl, SRC } from "../p3-rss/helpers/env.mjs";

registerAliases();

const read = (rel) => fs.readFileSync(path.join(SRC, rel), "utf8");
const code = (rel) =>
  read(rel)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
const SNAPSHOT = process.env.PMWIKI_QUALITY_SNAPSHOT
  ? JSON.parse(fs.readFileSync(process.env.PMWIKI_QUALITY_SNAPSHOT, "utf8"))
  : null;

// ---- 5) fenced code ----
test("fenced code becomes one real block; its lines are not parsed as markdown", async () => {
  const { markdownToHtml } = await import(srcUrl("lib/markdown.ts"));
  const src = ["앞 문단", "", "```", "1) <b>굵게</b> & \"따옴표\"", "| 표 | 아님 |", "# 제목 아님", "- 목록 아님", "", "빈 줄 뒤", "```", "", "뒤 문단", "", "```text", "둘째", "```"].join("\n");
  const html = markdownToHtml(src);
  assert.equal((html.match(/<pre\b/g) || []).length, 2);
  assert.equal((html.match(/<\/pre>/g) || []).length, 2);
  assert.doesNotMatch(html, /&lt;pre|&lt;code|&lt;\/code/);
  const first = html.match(/<pre[^>]*><code>([\s\S]*?)<\/code><\/pre>/)[1];
  assert.equal(first, "1) &lt;b&gt;굵게&lt;/b&gt; &amp; &quot;따옴표&quot;\n| 표 | 아님 |\n# 제목 아님\n- 목록 아님\n\n빈 줄 뒤");
  assert.match(html, /<pre[^>]*><code>둘째<\/code><\/pre>/);
  assert.doesNotMatch(html, /<table|<h1|<h2|<ul|<li/);
  assert.match(html, /<p class="leading-relaxed">앞 문단<\/p>/);
  assert.match(html, /<p class="leading-relaxed">뒤 문단<\/p>/);
  // No paragraph wraps the block, and nothing after it is swallowed.
  assert.doesNotMatch(html, /<p[^>]*>\s*<pre|<p[^>]*>[^<]*```/);
});

test("fenced code edge cases: inside a list, unclosed, and inline backticks untouched", async () => {
  const { markdownToHtml } = await import(srcUrl("lib/markdown.ts"));
  const inList = markdownToHtml(["- 하나", "```", "x < y", "```", "- 둘"].join("\n"));
  assert.match(inList, /<\/ul>\n<pre[^>]*><code>x &lt; y<\/code><\/pre>\n<ul/);
  const open = markdownToHtml(["문단", "```", "끝까지 <코드>"].join("\n"));
  assert.match(open, /<pre[^>]*><code>끝까지 &lt;코드&gt;<\/code><\/pre>$/);
  const inline = markdownToHtml("값은 `Wh` 로 묻기");
  assert.match(inline, /<code class="[^"]*">Wh<\/code>/);
  assert.doesNotMatch(inline, /<pre/);
  const afterTable = markdownToHtml(["| a | b |", "| - | - |", "| 1 | 2 |", "```", "c", "```"].join("\n"));
  assert.ok(afterTable.indexOf("</table>") < afterTable.indexOf("<pre"), "table closes before the block");
});

test("a fence closes only on a bare fence line: a line that starts with backticks but carries text is content", async () => {
  const { markdownToHtml } = await import(srcUrl("lib/markdown.ts"));
  const html = markdownToHtml("before\n\n```\n```javascript\nx = 1\n```\nafter");
  const blocks = [...html.matchAll(/<pre[^>]*><code>([\s\S]*?)<\/code><\/pre>/g)].map((m) => m[1]);
  assert.deepEqual(blocks, ["```javascript\nx = 1"]);
  const outside = html.replace(/<pre[\s\S]*?<\/pre>/g, "");
  assert.match(outside, /<p[^>]*>before<\/p>/);
  assert.match(outside, /<p[^>]*>after<\/p>/);
  assert.doesNotMatch(outside, /x = 1|javascript|```/);
});

test("fenced code is kept as written, and the fence lines themselves are read leniently", async () => {
  const { markdownToHtml } = await import(srcUrl("lib/markdown.ts"));
  const blocks = (html) => [...html.matchAll(/<pre[^>]*><code>([\s\S]*?)<\/code><\/pre>/g)].map((m) => m[1]);
  // Text meant for copy-paste: tabs and trailing spaces inside the block survive.
  assert.deepEqual(blocks(markdownToHtml("```\n\tindented\twith tabs\ntrailing spaces  \n```")), ["\tindented\twith tabs\ntrailing spaces  "]);
  // A language name in any case, and spaces or a tab after either fence. The paragraph after stays a paragraph.
  for (const src of ["```JSON\n{}\n```\nafter", "```Shell-Session\n{}\n```\nafter", "```\n{}\n```  \nafter", "```js  \n{}\n```\t\nafter"]) {
    const html = markdownToHtml(src);
    assert.deepEqual(blocks(html), ["{}"], JSON.stringify(src));
    assert.match(html.replace(/<pre[\s\S]*?<\/pre>/g, ""), /^\s*<p[^>]*>after<\/p>\s*$/, JSON.stringify(src));
  }
});

test("the published checklist guide renders its copy-paste appendix as a block", async () => {
  const { markdownToHtml } = await import(srcUrl("lib/markdown.ts"));
  const html = markdownToHtml(read("content/guides/used-electric-kickboard-checklist.md"), { demoteH1: true });
  assert.doesNotMatch(html, /&lt;pre|&lt;code/);
  const blocks = [...html.matchAll(/<pre[^>]*><code>([\s\S]*?)<\/code><\/pre>/g)].map((m) => m[1]);
  assert.equal(blocks.length, 1);
  assert.match(blocks[0], /^1\) 배터리 정격 V \/ Ah \/ Wh, 라벨 사진\n2\) /);
  assert.equal(blocks[0].split("\n").length, 7);
});

// ---- 6) card price ----
test("card price: list price first, else the used-price band, else nothing", async () => {
  const { koCardPrice } = await import(srcUrl("lib/card-price.ts"));
  assert.deepEqual(koCardPrice({ original_price: 990000, used_price_min: 550000, used_price_max: 750000 }), { label: "신품가", value: "99만 원" });
  assert.deepEqual(koCardPrice({ original_price: null, used_price_min: 830000, used_price_max: 1080000 }), { label: "중고 시세 참고", value: "83만~108만 원" });
  assert.deepEqual(koCardPrice({ original_price: 0, used_price_min: 520000, used_price_max: 890000 }), { label: "중고 시세 참고", value: "52만~89만 원" });
  assert.deepEqual(koCardPrice({ original_price: null, used_price_min: 500000, used_price_max: 500000 }), { label: "중고 시세 참고", value: "50만 원" });
  assert.deepEqual(koCardPrice({ original_price: 8500 }), { label: "신품가", value: "8,500원" });
  assert.deepEqual(koCardPrice({ original_price: null, used_price_min: 5000, used_price_max: 9000 }), { label: "중고 시세 참고", value: "5,000원~9,000원" });
  // Not a usable band: missing side, zero, negative, inverted, not finite, wrong type.
  for (const [min, max] of [[null, 800000], [800000, null], [0, 800000], [-1, 800000], [900000, 800000], [NaN, 800000], [Infinity, Infinity], ["", "x"], [undefined, undefined]]) {
    assert.equal(koCardPrice({ original_price: null, used_price_min: min, used_price_max: max }), null, `${min}..${max}`);
  }
  assert.equal(koCardPrice({ original_price: -5, used_price_min: null, used_price_max: null }), null);
  assert.equal(koCardPrice({}), null);
});

test("card price wording at the 10,000-won boundary", async () => {
  const { koCardPrice } = await import(srcUrl("lib/card-price.ts"));
  assert.deepEqual(koCardPrice({ original_price: 10000 }), { label: "신품가", value: "1만 원" });
  assert.deepEqual(koCardPrice({ original_price: 9999 }), { label: "신품가", value: "9,999원" });
  assert.deepEqual(koCardPrice({ used_price_min: 10000, used_price_max: 20000 }), { label: "중고 시세 참고", value: "1만~2만 원" });
  assert.deepEqual(koCardPrice({ used_price_min: 9000, used_price_max: 12000 }), { label: "중고 시세 참고", value: "9,000원~12,000원" });
});

test("card price amounts are rounded to the nearest 10,000 won, and any positive list price counts", async () => {
  const { koCardPrice } = await import(srcUrl("lib/card-price.ts"));
  assert.equal(koCardPrice({ original_price: 995000 }).value, "100만 원");
  assert.equal(koCardPrice({ original_price: 994999 }).value, "99만 원");
  assert.equal(koCardPrice({ original_price: 1004999 }).value, "100만 원");
  assert.equal(koCardPrice({ used_price_min: 100000, used_price_max: 123000 }).value, "10만~12만 원");
  assert.equal(koCardPrice({ used_price_min: 100000, used_price_max: 125000 }).value, "10만~13만 원");
  assert.equal(koCardPrice({ used_price_min: 104999, used_price_max: 105000 }).value, "10만~11만 원");
  assert.equal(koCardPrice({ used_price_min: 96000, used_price_max: 104000 }).value, "10만 원");
  assert.deepEqual(koCardPrice({ original_price: 80, used_price_min: 500000, used_price_max: 600000 }), { label: "신품가", value: "80원" });
  assert.deepEqual(koCardPrice({ original_price: 1, used_price_min: 500000, used_price_max: 600000 }), { label: "신품가", value: "1원" });
});

test("card data carries the used-price band and the card renders through the shared helper", async () => {
  const { toModelCard } = await import(srcUrl("lib/home-payload.ts"));
  const card = toModelCard({ id: "1", slug: "s", category: "ebike", manufacturer: "M", model_name: "N", model_name_en: null, sub_model: null, original_price: null, used_price_min: 520000, used_price_max: 890000, used_price_min_usd: null, used_price_max_usd: null, original_price_usd: null, range_official: 60, weight: 20, motor_power_peak: 500, max_speed: 25, battery_capacity: 15, is_discontinued: false, chronic_defects: ["x"], one_line_summary: "긴 글" });
  assert.equal(card.used_price_min, 520000);
  assert.equal(card.used_price_max, 890000);
  // Still only what a card reads: no editorial bodies.
  assert.deepEqual(Object.keys(card).sort(), ["battery_capacity", "category", "id", "is_discontinued", "manufacturer", "max_speed", "model_name", "model_name_en", "motor_power_peak", "original_price", "original_price_usd", "range_official", "slug", "sub_model", "used_price_max", "used_price_max_usd", "used_price_min", "used_price_min_usd", "weight"]);
  const { HOME_SELECT } = await import(srcUrl("lib/catalog.ts"));
  for (const col of ["used_price_min", "used_price_max", "original_price"]) assert.ok(HOME_SELECT.split(",").includes(col), col);
  const src = code("components/home/ModelCard.tsx");
  assert.match(src, /koCardPrice\(model\)/);
  assert.doesNotMatch(src, /function formatPriceKrw/);
  assert.equal((src.match(/가격 정보 없음/g) || []).length, 1);
});

test("full catalogue: no card says there is no price while a list price or used band exists", { skip: !SNAPSHOT }, async () => {
  const { koCardPrice } = await import(srcUrl("lib/card-price.ts"));
  const { validPriceBand } = await import(srcUrl("lib/seo.ts"));
  let list = 0, band = 0, none = 0;
  for (const m of SNAPSHOT) {
    const p = koCardPrice(m);
    const hasList = typeof m.original_price === "number" && m.original_price > 0;
    const hasBand = validPriceBand(m.used_price_min, m.used_price_max) !== null;
    if (hasList) { assert.equal(p?.label, "신품가", m.slug); list += 1; }
    else if (hasBand) { assert.equal(p?.label, "중고 시세 참고", m.slug); band += 1; }
    else { assert.equal(p, null, m.slug); none += 1; }
    if (p) assert.match(p.value, /^[\d,]+(만|원)(~[\d,]+(만|원))?( 원)?$/, `${m.slug}: ${p.value}`);
    // The amount itself, worked out here independently (nearest 10,000 won).
    const man = (n) => `${Math.round(n / 10000)}만`;
    if (hasList && m.original_price >= 10000) assert.equal(p.value, `${man(m.original_price)} 원`, m.slug);
    else if (!hasList && hasBand && m.used_price_min >= 10000) {
      const [lo, hi] = [man(m.used_price_min), man(m.used_price_max)];
      assert.equal(p.value, lo === hi ? `${lo} 원` : `${lo}~${hi} 원`, m.slug);
    }
  }
  assert.equal(list + band + none, SNAPSHOT.length);
  assert.ok(band >= 1, "the snapshot has models with a used band and no list price");
});

// ---- 7) battery spec ----
test("battery card: both values, capacity only, voltage only, neither", async () => {
  const { modelSpecs } = await import(srcUrl("lib/model-specs.ts"));
  const pick = (m, locale) => modelSpecs(m, locale).filter((s) => s.key === "battery_detail");
  assert.deepEqual(pick({ nominal_voltage: 36, battery_capacity: 15.3 }, "ko"), [{ key: "battery_detail", label: "배터리 상세", value: "36V 15.3Ah" }]);
  assert.deepEqual(pick({ nominal_voltage: 36, battery_capacity: 15.3 }, "en"), [{ key: "battery_detail", label: "Battery details", value: "36V 15.3Ah" }]);
  assert.deepEqual(pick({ nominal_voltage: null, battery_capacity: 14.7 }, "ko"), [{ key: "battery_detail", label: "배터리 용량", value: "14.7Ah" }]);
  assert.deepEqual(pick({ battery_capacity: 14.7 }, "en"), [{ key: "battery_detail", label: "Battery capacity", value: "14.7Ah" }]);
  assert.deepEqual(pick({ nominal_voltage: 47, battery_capacity: null }, "ko"), [{ key: "battery_detail", label: "배터리 전압", value: "47V" }]);
  assert.deepEqual(pick({ nominal_voltage: 47, battery_capacity: 0 }, "en"), [{ key: "battery_detail", label: "Battery voltage", value: "47V" }]);
  for (const m of [{}, { nominal_voltage: 0, battery_capacity: 0 }, { nominal_voltage: -36, battery_capacity: "x" }, { nominal_voltage: null, battery_capacity: NaN }]) assert.deepEqual(pick(m, "ko"), []);
  // Nothing is derived: a known Wh does not produce a voltage or a capacity.
  assert.deepEqual(modelSpecs({ battery_wh: 693.7, battery_capacity: 14.7 }, "ko").map((s) => `${s.label} ${s.value}`), ["배터리 전력량 693.7Wh", "배터리 용량 14.7Ah"]);
  // The English page keeps an icon for the one key. The Korean page lists every spec row in one
  // table (no per-key icon map that a new key could fall out of).
  assert.match(read("app/en/models/[slug]/page.tsx"), /battery_detail:\s*</);
  assert.match(read("app/(ko)/models/[slug]/page.tsx"), /<SpecTable name=\{displayName\} specs=\{specs\} \/>/);
  assert.match(read("app/(ko)/models/[slug]/page.tsx"), /const specs = modelSpecs\(model, "ko"\);/);
});

test("full catalogue: every known capacity or voltage reaches the spec list, in both languages", { skip: !SNAPSHOT }, async () => {
  const { modelSpecs } = await import(srcUrl("lib/model-specs.ts"));
  const pos = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;
  let capacityOnly = 0, voltageOnly = 0;
  for (const m of SNAPSHOT) {
    const v = pos(m.nominal_voltage), ah = pos(m.battery_capacity);
    for (const locale of ["ko", "en"]) {
      const got = modelSpecs(m, locale).filter((s) => s.key === "battery_detail");
      assert.equal(got.length, v || ah ? 1 : 0, `${m.slug} ${locale}`);
      if (v && ah) assert.equal(got[0].value, `${m.nominal_voltage}V ${m.battery_capacity}Ah`, m.slug);
      else if (ah) assert.equal(got[0].value, `${m.battery_capacity}Ah`, m.slug);
      else if (v) assert.equal(got[0].value, `${m.nominal_voltage}V`, m.slug);
      if (locale === "en" && got[0]) assert.doesNotMatch(got[0].label, /[가-힣]/);
    }
    if (ah && !v) capacityOnly += 1;
    if (v && !ah) voltageOnly += 1;
  }
  assert.ok(capacityOnly >= 1 && voltageOnly >= 1, `capacity only ${capacityOnly}, voltage only ${voltageOnly}`);
});

// ---- 8) similar models ----
const peer = (id, over = {}) => ({ id, slug: id, status: "published", category: "kickboard", manufacturer: `brand-${id}`, model_name: id, battery_wh: 551, nominal_voltage: 36, used_price_min: 550000, used_price_max: 750000, pm_score: 50, ...over });
const SIGNAL = { marketplace_score: 81, demand_score: 72, pv_score: null, ctr_score: null, as_bonus: 82, review_score: null };

test("similar models: a close match beats a far model that merely has ranking signals", async () => {
  const { pickSimilarModels } = await import(srcUrl("lib/retention.ts"));
  const current = peer("current");
  const close = peer("close", { battery_wh: 540, used_price_min: 580000, used_price_max: 760000 });
  const far = peer("far", { battery_wh: 2880, nominal_voltage: 100, used_price_min: 3000000, used_price_max: 4500000 });
  const pool = [current, far, close];
  assert.deepEqual(pickSimilarModels(current, pool, { locale: "ko" }).map((m) => m.id), ["close", "far"]);
  for (const signal of [SIGNAL, { ...SIGNAL, marketplace_score: 0, demand_score: 0, as_bonus: 0 }, { ...SIGNAL, marketplace_score: 100, demand_score: 100, as_bonus: 100 }]) {
    assert.deepEqual(pickSimilarModels(current, pool, { locale: "ko", signalsByModelId: { far: signal } }).map((m) => m.id), ["close", "far"], JSON.stringify(signal));
    assert.deepEqual(pickSimilarModels(current, pool, { locale: "en", signalsByModelId: { far: signal } }).map((m) => m.id), ["close", "far"]);
  }
});

test("similar models: with ten signaled far models and five close ones, the rail is the five close ones", async () => {
  const { pickSimilarModels } = await import(srcUrl("lib/retention.ts"));
  const current = peer("current");
  const closeOnes = Array.from({ length: 5 }, (_, i) => peer(`close-${i}`, { battery_wh: 520 + i * 10 }));
  const farOnes = Array.from({ length: 10 }, (_, i) => peer(`far-${i}`, { battery_wh: 2000 + i * 100, nominal_voltage: 84, used_price_min: 3000000, used_price_max: 4000000 }));
  const signalsByModelId = Object.fromEntries(farOnes.map((m) => [m.id, SIGNAL]));
  const got = pickSimilarModels(current, [...farOnes, current, ...closeOnes], { locale: "ko", signalsByModelId }).map((m) => m.id);
  assert.deepEqual([...got].sort(), closeOnes.map((m) => m.id).sort());
});

test("similar models: popularity still breaks ties between equally similar models", async () => {
  const { pickSimilarModels } = await import(srcUrl("lib/retention.ts"));
  const current = peer("current");
  const a = peer("a", { pm_score: 10 }), b = peer("b", { pm_score: 10 }), c = peer("c", { pm_score: 90 });
  // No signals: the higher stored score leads.
  assert.deepEqual(pickSimilarModels(current, [current, a, b, c], { locale: "ko" }).map((m) => m.id)[0], "c");
  // A strong signal lifts an otherwise equal model above an unsignaled one with a low stored score.
  const order = pickSimilarModels(current, [current, a, b], { locale: "ko", signalsByModelId: { b: SIGNAL } }).map((m) => m.id);
  assert.deepEqual(order, ["b", "a"]);
});

test("similar models: popularity adds 0.15 point per popularity point, in Korean and in English", async () => {
  const { pickSimilarModels } = await import(srcUrl("lib/retention.ts"));
  // `near` has the current model's battery exactly; `liked` is 6% off, which costs 4.8 similarity
  // points (0.06 x 80). Both carry ranking signals, so popularity is the signal score itself.
  const current = peer("current", { battery_wh: 500 });
  const near = peer("near", { battery_wh: 500 });
  const liked = peer("liked", { battery_wh: 530 });
  const signal = (n) => ({ marketplace_score: n, demand_score: n, pv_score: n, ctr_score: n, as_bonus: n, review_score: n });
  const order = (locale, lead) =>
    pickSimilarModels(current, [current, near, liked], { locale, signalsByModelId: { near: signal(20), liked: signal(20 + lead) } }).map((m) => m.id);
  for (const locale of ["ko", "en"]) {
    // 31 points more popular: 4.65 < 4.8, similarity still decides.
    assert.deepEqual(order(locale, 31), ["near", "liked"], locale);
    // 33 points more popular: 4.95 > 4.8, popularity decides between two near-equal matches.
    assert.deepEqual(order(locale, 33), ["liked", "near"], locale);
    // No popularity difference: the closer one.
    assert.deepEqual(order(locale, 0), ["near", "liked"], locale);
  }
});

test("similar models: popularity is not capped, so the more popular of two equally similar models leads", async () => {
  const { pickSimilarModels } = await import(srcUrl("lib/retention.ts"));
  const current = peer("current");
  const signal = (n) => ({ marketplace_score: n, demand_score: n, pv_score: n, ctr_score: n, as_bonus: n, review_score: n });
  for (const locale of ["ko", "en"]) {
    for (const [lower, higher] of [[91, 99], [99, 100], [5, 6]]) {
      const got = pickSimilarModels(current, [current, peer("less"), peer("more")], { locale, signalsByModelId: { less: signal(lower), more: signal(higher) } }).map((m) => m.id);
      assert.deepEqual(got, ["more", "less"], `${locale} ${lower} vs ${higher}`);
    }
  }
});

test("similar models (English, no ranking signals): the stand-in popularity reads the English price fields", async () => {
  const { pickSimilarModels } = await import(srcUrl("lib/retention.ts"));
  // Same battery and voltage as the current model, which has no dollar price, so similarity is equal.
  const current = peer("current");
  const wonOnly = peer("won-only");
  const dollarOnly = peer("dollar-only", { used_price_min: null, used_price_max: null, used_price_min_usd: 400, used_price_max_usd: 600 });
  const got = pickSimilarModels(current, [current, wonOnly, dollarOnly], { locale: "en" }).map((m) => m.id);
  assert.deepEqual(got, ["dollar-only", "won-only"]);
});

test("TOP lists are unchanged: models with ranking signals still lead", async () => {
  const { pickTopByCategory, interestScore } = await import(srcUrl("lib/retention.ts"));
  const hi = peer("no-signal-high", { pm_score: 99 }), lo = peer("signal-low", { pm_score: 1 });
  const signalsByModelId = { "signal-low": { ...SIGNAL, marketplace_score: 1, demand_score: 1, as_bonus: 1 } };
  assert.deepEqual(pickTopByCategory([hi, lo], "kickboard", { locale: "ko", signalsByModelId }).map((m) => m.id), ["signal-low", "no-signal-high"]);
  assert.ok(interestScore(lo, "ko", { signal: signalsByModelId["signal-low"] }) >= 1000);
  assert.ok(interestScore(hi, "ko") < 1000);
});
