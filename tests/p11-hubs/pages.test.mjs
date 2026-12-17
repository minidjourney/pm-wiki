// What the new and rebuilt blocks actually put in the page: the components are run (not read)
// and the result is checked for the facts being present as plain, visible text. Needs the
// TypeScript compiler (tests/p9-bundle/helpers/render.mjs, PMWIKI_TYPESCRIPT).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { registerAliases, srcUrl, SRC } from "../p3-rss/helpers/env.mjs";
import { compileTsx, render, findAll, textOf, hiddenReason, iconStubs } from "../p9-bundle/helpers/render.mjs";

registerAliases();

const seo = await import(srcUrl("lib/seo.ts"));
const hub = await import(srcUrl("lib/hub-catalog.ts"));
const specsLib = await import(srcUrl("lib/model-specs.ts"));
const routing = await import(srcUrl("lib/locale-routing.ts"));
const uiCopy = await import(srcUrl("lib/ui-copy.ts"));
const nav = await import(srcUrl("lib/site-nav.ts"));
const llms = await import(srcUrl("lib/llms-txt.ts"));
const jsonld = await import(srcUrl("lib/jsonld.ts"));
const payload = await import(srcUrl("lib/home-payload.ts"));
const reader = await import(srcUrl("lib/hub-reader.ts"));

const read = (rel) => fs.readFileSync(path.join(SRC, rel), "utf8");
/** Source without comments (a word in a comment must not satisfy or break a pattern). */
const code = (rel) => read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
const SNAPSHOT = process.env.PMWIKI_HUB_SNAPSHOT ? JSON.parse(fs.readFileSync(process.env.PMWIKI_HUB_SNAPSHOT, "utf8")) : null;

const all = (tree, tag) => findAll(tree, (n) => n.tag === tag);
const text = (tree) => tree.map(textOf).join(" ");
const visibleText = (tree) =>
  findAll(tree, () => true)
    .filter((hit) => hit.el.children.some((c) => typeof c === "string") && hiddenReason(hit) === null && hit.el.props["aria-hidden"] !== "true")
    .map((hit) => hit.el.children.filter((c) => typeof c === "string").join(""))
    .join(" ");

// ---- questions and answers ----
test("FAQ block: every question is a heading with its answer as visible text right below", () => {
  const { ModelFaq } = compileTsx("components/models/ModelFaq.tsx", {});
  const items = [
    { question: "질문 하나?", answer: "답 하나." },
    { question: "질문 둘?", answer: "답 둘." },
  ];
  const tree = render(ModelFaq({ items }));
  assert.equal(all(tree, "details").length, 0, "nothing is folded away");
  assert.equal(all(tree, "button").length, 0);
  assert.deepEqual(all(tree, "h3").map((h) => textOf(h.el)), items.map((i) => i.question));
  assert.deepEqual(all(tree, "p").map((p) => textOf(p.el)), items.map((i) => i.answer));
  for (const hit of [...all(tree, "h3"), ...all(tree, "p")]) assert.equal(hiddenReason(hit), null);
  const section = all(tree, "section")[0].el;
  assert.equal(section.props.id, "faq");
  assert.equal(section.props["aria-labelledby"], "faq-heading");
  assert.equal(all(tree, "h2")[0].el.props.id, "faq-heading");
  assert.equal(textOf(all(tree, "h2")[0].el), "자주 묻는 질문");
  assert.equal(textOf(all(render(ModelFaq({ items, title: "다른 제목", id: "q" })), "h2")[0].el), "다른 제목");
  assert.deepEqual(render(ModelFaq({ items: [] })), []);
});

test("model questions: one per stored figure, and only from valid figures", () => {
  const full = { model_name: "테스트 모델", manufacturer: "Acme", slug: "t", category: "kickboard", range_official: 40, weight: 18.5, max_load: 120, max_speed: 25, motor_power_rated: 350, motor_power_peak: 700, battery_wh: 551, nominal_voltage: 36, battery_capacity: 15.3, charge_time: 6, tire_size: 10, release_year: 2024,
    used_price_min: 550000, used_price_max: 750000, original_price: 990000, chronic_defects: ["뒷바퀴 소음"], used_checklist: [{ title: "배터리", description: "충전 뒤 잔량을 확인하세요." }] };
  // The whole list, in order: nothing is cut off by the limit.
  assert.deepEqual(seo.buildModelFaqs(full).map((f) => f.question), [
    "테스트 모델 중고 적정가는 얼마인가요?",
    "테스트 모델의 고질병·주의사항은 무엇인가요?",
    "중고 테스트 모델 직거래 시 무엇을 확인해야 하나요?",
    "테스트 모델 주행거리는 얼마나 되나요?",
    "테스트 모델 무게는 몇 kg인가요?",
    "테스트 모델 배터리 용량과 충전 시간은 어떻게 되나요?",
    "테스트 모델 최고 속도는 얼마인가요?",
    "테스트 모델 핵심 스펙은 어떻게 되나요?",
  ]);
  assert.equal(seo.buildModelFaqs(full).length, seo.MODEL_FAQ_MAX);
  // The general answer still carries what it always did (tyre size and model year have no question of their own).
  assert.equal(seo.buildModelFaqs(full).at(-1).answer, "테스트 모델의 핵심 스펙은 공식 주행거리 40km, 무게 18.5kg, 최고 속도 25km/h, 정격 출력 350W, 최대 출력 700W, 배터리 551Wh, 타이어 10인치, 출시 연도 2024년, 배터리 36V 15.3Ah입니다. 확인된 정보는 상세 페이지에 정리되어 있습니다.");
  // A model whose only figure is its year still says it.
  assert.deepEqual(seo.buildModelFaqs({ model_name: "모델", manufacturer: "Acme", slug: "m", category: "ebike", release_year: 2024 }), [{ question: "모델 핵심 스펙은 어떻게 되나요?", answer: "모델의 핵심 스펙은 출시 연도 2024년입니다. 확인된 정보는 상세 페이지에 정리되어 있습니다." }]);
  const byQ = Object.fromEntries(seo.buildModelFaqs(full).map((f) => [f.question.replace(/^.*?모델 /, ""), f.answer]));
  assert.match(byQ["주행거리는 얼마나 되나요?"], /공식 주행거리는 40km입니다\. 제조사 표기 값이므로 실제 주행거리는/);
  assert.match(byQ["무게는 몇 kg인가요?"], /무게는 18\.5kg입니다\. 최대 하중은 120kg입니다\.$/);
  assert.match(byQ["배터리 용량과 충전 시간은 어떻게 되나요?"], /배터리는 36V 15\.3Ah\(551Wh\)입니다\. 충전에는 약 6시간이 걸립니다\.$/);
  assert.match(byQ["최고 속도는 얼마인가요?"], /최고 속도는 25km\/h입니다\. 모터 정격 출력은 350W, 최대 출력은 700W입니다\.$/);

  // Motor power and maximum load do not depend on speed and weight being known.
  const q = (m) => seo.buildModelFaqs({ model_name: "모델", manufacturer: "Acme", slug: "m", category: "ebike", ...m }).map((f) => `${f.question} ${f.answer}`);
  assert.ok(q({ motor_power_rated: 500 }).includes("모델 모터 출력은 얼마인가요? 모델의 모터 정격 출력은 500W입니다."));
  assert.ok(q({ motor_power_peak: 960 }).includes("모델 모터 출력은 얼마인가요? 모델의 모터 최대 출력은 960W입니다."));
  assert.ok(q({ motor_power_rated: 500, motor_power_peak: 960 }).includes("모델 모터 출력은 얼마인가요? 모델의 모터 정격 출력은 500W, 최대 출력은 960W입니다."));
  assert.ok(q({ max_load: 120 }).includes("모델 최대 하중은 몇 kg인가요? 모델의 최대 하중은 120kg입니다."));
  assert.equal(q({ max_speed: 25, motor_power_rated: 500 }).some((t) => t.includes("모터 출력은 얼마인가요")), false, "with a top speed the power is part of that answer");
  // The new price does not depend on a used-price band, nor the charge time on a battery figure.
  assert.ok(q({ original_price: 1578000 }).includes("모델 신품 가격은 얼마인가요? 모델의 신품가는 1,578,000원입니다. 중고 시세 참고 범위는 아직 등록되지 않았습니다."));
  assert.equal(q({ original_price: 1578000, used_price_min: 500000, used_price_max: 700000 }).some((t) => t.includes("신품 가격은 얼마인가요")), false, "with a band the new price is part of that answer");
  assert.ok(q({ original_price: 1578000, used_price_min: 500000, used_price_max: 700000 })[0].includes("신품가는 약 1,578,000원입니다."));
  for (const bad of [0, -1, "", null, "많음"]) assert.equal(q({ original_price: bad }).length, 0, String(bad));
  assert.ok(q({ charge_time: 5 }).includes("모델 충전 시간은 얼마나 걸리나요? 모델의 충전에는 약 5시간이 걸립니다."));
  assert.equal(q({ charge_time: 5, battery_wh: 500 }).some((t) => t.includes("충전 시간은 얼마나 걸리나요")), false, "with a battery figure the charge time is part of that answer");
  // A voltage alone is not a capacity.
  assert.ok(q({ nominal_voltage: 48 }).includes("모델 배터리 전압은 얼마인가요? 모델의 배터리 전압은 48V입니다."));
  assert.ok(q({ nominal_voltage: 48, charge_time: 5 }).includes("모델 배터리 전압과 충전 시간은 어떻게 되나요? 모델의 배터리 전압은 48V입니다. 충전에는 약 5시간이 걸립니다."));
  assert.ok(q({ battery_wh: 500 }).includes("모델 배터리 용량은 얼마인가요? 모델의 배터리는 500Wh입니다."));

  // Nothing is derived: no Wh from V x Ah, no question for a missing or invalid figure.
  const partial = seo.buildModelFaqs({ model_name: "부분 모델", manufacturer: "Acme", slug: "p", category: "kickboard", nominal_voltage: 36, battery_capacity: 10, range_official: 0, weight: -3, max_speed: "빠름" });
  const joined = partial.map((f) => `${f.question} ${f.answer}`).join("\n");
  assert.match(joined, /배터리 용량은 얼마인가요\? .*배터리는 36V 10Ah입니다\.$/m);
  assert.doesNotMatch(joined, /Wh|주행거리는 얼마나|무게는 몇|최고 속도는 얼마/);

  const bare = seo.buildModelFaqs({ model_name: "빈 모델", manufacturer: "Acme", slug: "b", category: "kickboard" });
  assert.doesNotMatch(bare.map((f) => f.question).join("\n"), /주행거리는 얼마나|무게는 몇|배터리|최고 속도/);
  for (const f of [...seo.buildModelFaqs(full), ...partial, ...bare]) assert.doesNotMatch(`${f.question}${f.answer}`, /undefined|null|NaN/);
});

test("full catalogue: model questions never state a figure the model does not store", { skip: !SNAPSHOT }, () => {
  let asked = 0;
  for (const m of SNAPSHOT) {
    const faqs = seo.buildModelFaqs(m);
    assert.ok(faqs.length <= seo.MODEL_FAQ_MAX, m.slug);
    // Every valid figure the questions are about is in some answer (none depends on another being known).
    const said = faqs.map((f) => f.answer).join("\n");
    for (const [column, before, unit] of [["range_official", "", "km"], ["weight", "", "kg"], ["max_load", "", "kg"], ["max_speed", "", "km/h"], ["motor_power_rated", "", "W"], ["motor_power_peak", "", "W"], ["battery_wh", "", "Wh"], ["battery_capacity", "", "Ah"], ["nominal_voltage", "", "V"], ["charge_time", "약 ", "시간"], ["tire_size", "타이어 ", "인치"], ["release_year", "출시 연도 ", "년"]]) {
      const value = seo.positiveNumber(m[column]);
      if (value !== null) assert.ok(said.includes(`${before}${value}${unit}`), `${m.slug}: ${column} ${value}${unit} missing from the answers`);
    }
    const price = seo.formatKrw(m.original_price);
    if (price) assert.ok(said.includes(price), `${m.slug}: original price ${price} missing from the answers`);
    const band = seo.validPriceBand(m.used_price_min, m.used_price_max);
    if (band) assert.ok(said.includes(`${seo.formatKrw(band[0])}~${seo.formatKrw(band[1])}`), `${m.slug}: used band missing from the answers`);
    assert.equal(new Set(faqs.map((f) => f.question)).size, faqs.length, `${m.slug}: a question twice`);
    assert.equal(new Set(faqs.map((f) => f.question)).size, faqs.length, `${m.slug}: duplicate question`);
    for (const f of faqs) {
      assert.doesNotMatch(`${f.question}${f.answer}`, /undefined|NaN|\bnull\b/, m.slug);
      const range = f.answer.match(/공식 주행거리는 ([\d.]+)km입니다/);
      if (range) { asked += 1; assert.equal(Number(range[1]), seo.positiveNumber(m.range_official), m.slug); }
      const weight = f.answer.match(/의 무게는 ([\d.]+)kg입니다/);
      if (weight) assert.equal(Number(weight[1]), seo.positiveNumber(m.weight), m.slug);
      const speed = f.answer.match(/최고 속도는 ([\d.]+)km\/h입니다/);
      if (speed) assert.equal(Number(speed[1]), seo.positiveNumber(m.max_speed), m.slug);
    }
  }
  assert.ok(asked > 100, "the catalogue has ranges to answer with");
});

// ---- checklist ----
test("checklist: every title and every explanation is in the page, numbered, nothing to open", () => {
  const { ChecklistAccordion } = compileTsx("components/models/ChecklistAccordion.tsx", { "@/lib/ui-copy": uiCopy });
  const items = [
    { title: "배터리 확인", description: "완충 후 주행 가능 거리를 판매자에게 묻습니다." },
    { issue: "옛 제목", content: "옛 설명입니다." },
    { description: "제목 없는 항목 설명." },
    { title: "설명 없는 항목" },
  ];
  const tree = render(ChecklistAccordion({ items }));
  assert.equal(all(tree, "ol").length, 1);
  assert.equal(all(tree, "li").length, 4);
  assert.equal(all(tree, "button").length + all(tree, "details").length, 0);
  assert.deepEqual(all(tree, "h3").map((h) => textOf(h.el)), ["배터리 확인", "옛 제목", "체크리스트 항목 3", "설명 없는 항목"]);
  assert.deepEqual(all(tree, "p").map((p) => textOf(p.el)), ["완충 후 주행 가능 거리를 판매자에게 묻습니다.", "옛 설명입니다.", "제목 없는 항목 설명.", "상세 내용을 확인해주세요."]);
  for (const hit of [...all(tree, "h3"), ...all(tree, "p")]) assert.equal(hiddenReason(hit), null);
  assert.deepEqual(all(render(ChecklistAccordion({ items: [{ description: "d" }], locale: "en" })), "h3").map((h) => textOf(h.el)), ["Checklist item 1"]);
  assert.deepEqual(render(ChecklistAccordion({ items: [] })), []);
  assert.deepEqual(render(ChecklistAccordion({ items: null })), []);
});

test("full catalogue: every stored checklist explanation reaches the page text", { skip: !SNAPSHOT }, () => {
  const { ChecklistAccordion } = compileTsx("components/models/ChecklistAccordion.tsx", { "@/lib/ui-copy": uiCopy });
  let items = 0;
  for (const m of SNAPSHOT) {
    const list = Array.isArray(m.used_checklist) ? m.used_checklist : [];
    if (!list.length) continue;
    const shown = text(render(ChecklistAccordion({ items: list })));
    for (const item of list) {
      for (const value of [item?.title, item?.description]) {
        if (typeof value !== "string" || !value) continue;
        items += 1;
        assert.ok(shown.includes(value), `${m.slug}: ${value.slice(0, 30)}`);
      }
    }
  }
  assert.ok(items > 1000);
});

// ---- price block ----
test("price block: amounts are text in the page; the bars only repeat them and are hidden from assistive technology", () => {
  const { PriceChart, usedShareOfList } = compileTsx("components/models/PriceChart.tsx", { "@/lib/seo": seo });
  const tree = render(PriceChart({ originalPrice: 1000000, usedPriceMin: 550000, usedPriceMax: 750000 }));
  assert.deepEqual(all(tree, "dt").map((d) => textOf(d.el)), ["신품가", "중고 시세 참고 범위"]);
  assert.deepEqual(all(tree, "dd").map((d) => textOf(d.el)), ["1,000,000원", "550,000원~750,000원"]);
  assert.match(visibleText(tree), /중고 시세 참고 범위는 신품가의 약 55~75% 수준입니다\./);
  const bars = findAll(tree, (n) => n.props["aria-hidden"] === "true");
  assert.equal(bars.length, 1);
  assert.doesNotMatch(textOf(bars[0].el), /원/, "no amount lives only inside the decorative bars");
  assert.equal(all(tree, "svg").length + all(tree, "canvas").length, 0);

  assert.equal(text(render(PriceChart({ originalPrice: null, usedPriceMin: null, usedPriceMax: null }))), "시세 정보 미확인");
  assert.equal(text(render(PriceChart({ originalPrice: 0, usedPriceMin: 300000, usedPriceMax: 200000 }))), "시세 정보 미확인");
  // A band without a list price: the band alone, and no share sentence.
  const bandOnly = render(PriceChart({ originalPrice: null, usedPriceMin: 100000, usedPriceMax: 200000 }));
  assert.deepEqual(all(bandOnly, "dd").map((d) => textOf(d.el)), ["100,000원~200,000원"]);
  assert.doesNotMatch(text(bandOnly), /수준입니다/);

  assert.equal(usedShareOfList(1000000, 550000, 750000), "55~75%");
  assert.equal(usedShareOfList(1000000, 500000, 500000), "50%");
  for (const [o, a, b] of [[null, 1, 2], [0, 1, 2], [1000, null, 2], [1000, 3, 2], ["x", 1, 2], [1e12, 1, 2]]) assert.equal(usedShareOfList(o, a, b), null, `${o} ${a} ${b}`);
  // English keeps its own currency and never the Korean sentence.
  const en = render(PriceChart({ originalPrice: 1000000, usedPriceMin: 1, usedPriceMax: 2, locale: "en", originalPriceUsd: 999, usedPriceMinUsd: 400, usedPriceMaxUsd: 600 }));
  assert.deepEqual(all(en, "dd").map((d) => textOf(d.el)), ["$999", "$400–$600"]);
  assert.doesNotMatch(text(en), /[가-힣]|원/);
});

test("the price block and the checklist ship no client script and no chart library", () => {
  for (const rel of ["components/models/PriceChart.tsx", "components/models/ChecklistAccordion.tsx", "components/models/ModelFaq.tsx", "components/models/ModelBlocks.tsx"]) {
    const src = code(rel);
    assert.doesNotMatch(src, /["']use client["']/, rel);
    assert.doesNotMatch(src, /recharts|useState|useEffect|next\/link/, rel);
  }
});

// ---- model page blocks ----
const blocks = () => compileTsx("components/models/ModelBlocks.tsx", { "@/lib/hub-catalog": hub, "@/lib/locale-routing": routing });

test("key facts: one row per stored value, agreeing with the spec list and the price block", () => {
  const model = { category: "kickboard", manufacturer: "Acme", release_year: 2024, used_price_min: 550000, used_price_max: 750000, original_price: 1000000, range_official: 40, weight: 18.5, max_speed: 25, nominal_voltage: 36, battery_capacity: 15.3, battery_wh: 551, is_discontinued: true };
  const facts = specsLib.modelKeyFacts(model, { category: { label: "전동킥보드", path: "/categories/kickboard" }, brand: { label: "Acme", path: "/brands/acme" } });
  assert.deepEqual(facts.map((f) => [f.label, f.value, f.href ?? null]), [
    ["종류", "전동킥보드", "/categories/kickboard"],
    ["브랜드", "Acme", "/brands/acme"],
    ["출시 연도", specsLib.modelSpecs(model, "ko").find((s) => s.key === "release_year").value, null],
    ["중고 시세 참고 범위", "550,000원~750,000원", null],
    ["신품가", "1,000,000원", null],
    ["공식 주행거리", specsLib.modelSpecs(model, "ko").find((s) => s.key === "range_official").value, null],
    ["무게", specsLib.modelSpecs(model, "ko").find((s) => s.key === "weight").value, null],
    ["최고 속도", specsLib.modelSpecs(model, "ko").find((s) => s.key === "max_speed").value, null],
    ["배터리", "36V 15.3Ah (551Wh)", null],
    ["판매 상태", "단종", null],
  ]);
  assert.deepEqual(specsLib.modelKeyFacts({}, {}), []);
  assert.deepEqual(specsLib.modelKeyFacts({ used_price_min: 9, used_price_max: 1, original_price: 0, weight: -1, is_discontinued: "true" }), []);

  const { KeyFactsTable } = blocks();
  const tree = render(KeyFactsTable({ name: "테스트 모델", facts }));
  assert.equal(textOf(all(tree, "h2")[0].el), "테스트 모델 한눈에 보기");
  assert.deepEqual(all(tree, "th").map((h) => [textOf(h.el), h.el.props.scope]), facts.map((f) => [f.label, "row"]));
  assert.deepEqual(all(tree, "td").map((d) => textOf(d.el)), facts.map((f) => f.value));
  assert.deepEqual(all(tree, "a").map((a) => a.el.props.href), ["/categories/kickboard", "/brands/acme"]);
  assert.equal(all(tree, "section")[0].el.props.id, "summary");
  assert.deepEqual(render(KeyFactsTable({ name: "x", facts: [] })), []);
});

test("spec table, comparison table, same-brand list and in-page contents render their rows as text", () => {
  const { SpecTable, PeerComparisonTable, SameBrandLinks, SectionNav } = blocks();
  const specs = [{ key: "weight", label: "무게", value: "18.5kg" }, { key: "max_speed", label: "최고 속도", value: "25km/h" }];
  const table = render(SpecTable({ name: "모델", specs }));
  assert.deepEqual(all(table, "tr").map((r) => textOf(r.el)), ["무게18.5kg", "최고 속도25km/h"]);
  assert.equal(textOf(all(table, "caption")[0].el), "모델 스펙");
  assert.deepEqual(render(SpecTable({ name: "모델", specs: [] })), []);

  const many = Array.from({ length: hub.PEER_MIN_MODELS }, (_, i) => ({ id: `i${i}`, slug: `s${i}`, category: "kickboard", manufacturer: "Acme", model_name: `m${i}`, range_official: 30 + i, weight: 20, used_price_min: 100000, used_price_max: 200000 }));
  const stats = hub.categoryStats(many, "kickboard");
  const rows = hub.peerComparison({ range_official: 50, weight: 20 }, stats);
  const peer = render(PeerComparisonTable({ name: "모델", stats, rows }));
  assert.equal(textOf(all(peer, "h2")[0].el).trim(), "전동킥보드 중앙값과 비교");
  assert.deepEqual(all(peer, "thead")[0].el.children.flatMap((tr) => tr.children.map(textOf)), ["항목", "이 모델", "전동킥보드 중앙값", "차이"]);
  const body = all(peer, "tbody")[0].el.children.map((tr) => tr.children.map(textOf));
  assert.deepEqual(body, [["공식 주행거리", "50km", `34.5km (${hub.PEER_MIN_MODELS}개 기준)`, "15.5km 더 김"], ["무게", "20kg", `20kg (${hub.PEER_MIN_MODELS}개 기준)`, "같음"]]);
  assert.match(text(peer), new RegExp(`전동킥보드 ${hub.PEER_MIN_MODELS}개 모델의 중앙값`));
  assert.deepEqual(render(PeerComparisonTable({ name: "모델", stats, rows: [] })), []);

  const hubs = hub.buildBrandHubs(many);
  const same = hub.sameBrandModels({ slug: "s0", manufacturer: "Acme", category: "kickboard" }, hubs, 3);
  const list = render(SameBrandLinks(same));
  const links = all(list, "a").map((a) => [a.el.props.href, textOf(a.el)]);
  assert.equal(links[0][0], "/brands/acme");
  assert.match(links[0][1], new RegExp(`Acme 전체 ${hub.PEER_MIN_MODELS}개 보기`));
  assert.equal(links.length, 4);
  for (const [href] of links.slice(1)) assert.match(href, /^\/models\/s\d+$/);
  assert.match(text(list), /중고 참고 100,000원~200,000원/);
  assert.equal(findAll(list, (n) => typeof n.tag === "string" && /link/i.test(n.tag)).length, 0, "plain <a>, no prefetching link component");

  const toc = render(SectionNav({ items: [{ id: "summary", label: "요약" }, { id: "faq", label: "자주 묻는 질문" }] }));
  assert.deepEqual(all(toc, "a").map((a) => [a.el.props.href, textOf(a.el)]), [["#summary", "요약"], ["#faq", "자주 묻는 질문"]]);
  assert.deepEqual(render(SectionNav({ items: [{ id: "summary", label: "요약" }] })), [], "a single entry is not a table of contents");
});

test("model page: every table-of-contents entry points at a section the page renders under the same condition", () => {
  const src = code("app/(ko)/models/[slug]/page.tsx");
  const ids = [...src.matchAll(/\{ id: "([a-z-]+)", label: "[^"]+", show: /g)].map((m) => m[1]);
  assert.deepEqual(ids, ["summary", "price", "specs", "pros-cons", "issues", "checklist", "compare", "faq", "brand-models"]);
  const blocksSrc = code("components/models/ModelBlocks.tsx") + code("components/models/ModelFaq.tsx");
  for (const id of ["price", "specs", "pros-cons", "issues", "checklist"]) assert.match(src, new RegExp(`<section id="${id}"`), id);
  for (const id of ["summary", "compare", "brand-models"]) assert.match(blocksSrc, new RegExp(`<section id="${id}"`), id);
  assert.match(blocksSrc, /id = "faq"/);
  // The optional blocks come from the non-throwing reader; the page's own facts never depend on it.
  assert.match(src, /const hubPending = loadHubOptional\(\);/);
  assert.doesNotMatch(src, /\bloadHub\(\)/);
  assert.match(src, /<JsonLd model=\{model\} faqs=\{faqs\} brandCrumb=\{brandCrumb\} \/>/);
});

test("model structured data: the breadcrumb gains the brand level shown on screen, and stays as before without one", async () => {
  const mods = {
    "@/lib/site": await import(srcUrl("lib/site.ts")),
    "@/lib/seo": seo,
    "@/lib/model-date": await import(srcUrl("lib/model-date.ts")),
    "@/lib/locale-routing": routing,
    "@/lib/model-breadcrumb": await import(srcUrl("lib/model-breadcrumb.ts")),
    "@/lib/locale": await import(srcUrl("lib/locale.ts")),
    "@/lib/model-specs": specsLib,
  };
  const { JsonLd } = compileTsx("components/models/JsonLd.tsx", mods);
  const model = { slug: "acme-one", category: "kickboard", manufacturer: "Acme", model_name: "Acme One", weight: 18, updated_at: "2026-12-01T00:00:00+00:00", created_at: "2026-11-01T00:00:00+00:00" };
  const graphOf = (props) => JSON.parse(render(JsonLd(props))[0].props.dangerouslySetInnerHTML.__html)["@graph"];
  const crumbs = (graph) => graph.find((n) => n["@type"] === "BreadcrumbList").itemListElement.map((i) => [i.position, i.name, i.item]);
  const withBrand = graphOf({ model, faqs: [], brandCrumb: { label: "Acme", path: "/brands/acme" } });
  assert.deepEqual(crumbs(withBrand), [
    [1, "홈", "https://www.pmwiki.kr"],
    [2, "전동킥보드", "https://www.pmwiki.kr/categories/kickboard"],
    [3, "Acme", "https://www.pmwiki.kr/brands/acme"],
    [4, "Acme One", "https://www.pmwiki.kr/models/acme-one"],
  ]);
  assert.deepEqual(crumbs(graphOf({ model, faqs: [] })).map((c) => c[1]), ["홈", "전동킥보드", "Acme One"]);
  const page = withBrand.find((n) => n["@type"] === "WebPage");
  assert.equal(page.datePublished, "2026-11-01T00:00:00.000Z");
  assert.equal(page.dateModified, "2026-12-01T00:00:00.000Z");
  assert.deepEqual(page.publisher, { "@id": "https://www.pmwiki.kr/#organization" });
  const product = withBrand.find((n) => n["@type"] === "Product");
  assert.equal(product.category, "전동킥보드");
  assert.equal("offers" in product, false);
  // A model without stored dates states none.
  const undated = graphOf({ model: { ...model, updated_at: null, created_at: "soon" }, faqs: [] }).find((n) => n["@type"] === "WebPage");
  assert.equal("datePublished" in undated, false);
  assert.equal("dateModified" in undated, false);
  // The English page has no brand pages: it must not be handed a brand level.
  assert.doesNotMatch(code("app/en/models/[slug]/EnModelView.tsx") + code("app/en/models/[slug]/page.tsx"), /brandCrumb/);
});

// ---- model lists ----
test("model list: brand headings link to their brand page, price hints follow the link, unknown keys stay plain", () => {
  const { ModelIndexList } = compileTsx("components/models/ModelIndexList.tsx", { "@/lib/locale-routing": routing, "@/lib/model-index": {} });
  const groups = [{ category: "kickboard", label: "전동킥보드", count: 3, brands: [
    { brand: "카보", models: [{ slug: "a", name: "카보 맨티스" }, { slug: "b", name: "카보 울프" }] },
    { brand: "constructor", models: [{ slug: "toString", name: "이상한 이름" }] },
  ] }];
  const tree = render(ModelIndexList({ groups, locale: "ko", brandLinks: { "카보": "/brands/kaabo" }, hints: { a: "55~75만 원" } }));
  const links = all(tree, "a").map((a) => [a.el.props.href, textOf(a.el)]);
  assert.ok(links.some(([href, label]) => href === "/brands/kaabo" && label === "카보"));
  assert.ok(links.some(([href, label]) => href === "/models/a" && label === "카보 맨티스"));
  assert.equal(links.filter(([href]) => href.startsWith("/brands/")).length, 1, "a brand without an entry is not linked (and never through Object.prototype)");
  assert.match(text(tree), /카보 맨티스\s*55~75만 원/);
  assert.equal((text(tree).match(/만 원/g) || []).length, 1);
  // Without the optional props the list is what it was.
  const plainTree = render(ModelIndexList({ groups, locale: "ko" }));
  assert.equal(all(plainTree, "a").filter((a) => String(a.el.props.href).startsWith("/brands/")).length, 0);
  assert.doesNotMatch(text(plainTree), /만 원/);
});

// ---- home grid ----
test("home grid payload: the first page of every filter is present, in grid order, with true totals", () => {
  const cats = ["kickboard", "ebike", "scooter", "unicycle", "other"];
  const models = Array.from({ length: 200 }, (_, i) => ({ id: `id${String(i).padStart(3, "0")}`, slug: `s${i}`, category: i < 150 ? "kickboard" : cats[1 + (i % 4)], manufacturer: "A", model_name: `m${i}` }));
  const grid = payload.initialGrid(models, 24);
  const countOf = (c) => models.filter((m) => m.category === c).length;
  assert.deepEqual(grid.totals, { all: 200, kickboard: 150, ebike: countOf("ebike"), scooter: countOf("scooter"), unicycle: countOf("unicycle") });
  assert.ok(countOf("other") > 0 && grid.totals.kickboard + grid.totals.ebike + grid.totals.scooter + grid.totals.unicycle < 200, "a kind outside the four filters is counted under 'all' only");
  const order = grid.cards.map((c) => c.id);
  assert.deepEqual(order, [...order].sort(), "grid order is kept");
  assert.equal(new Set(order).size, order.length);
  for (const filter of ["all", "kickboard", "ebike", "scooter", "unicycle"]) {
    const want = models.filter((m) => filter === "all" || m.category === filter).slice(0, 24).map((m) => m.id);
    const got = grid.cards.filter((c) => filter === "all" || c.category === filter).slice(0, 24).map((c) => c.id);
    assert.deepEqual(got, want, filter);
  }
  assert.ok(grid.cards.length < models.length, "the page no longer carries the whole catalogue");
  // Why the grid may not page through the shipped cards: past the first page they skip models.
  assert.notDeepEqual(grid.cards.slice(0, 48).map((c) => c.id), models.slice(0, 48).map((m) => m.id));
  assert.equal(payload.HOME_GRID_PAGE, 24);
  assert.deepEqual(payload.initialGrid([], 24), { cards: [], totals: { all: 0, kickboard: 0, ebike: 0, scooter: 0, unicycle: 0 } });
  // A category named like an Object.prototype member is not a filter.
  const odd = payload.initialGrid([{ id: "1", slug: "x", category: "constructor" }, { id: "2", slug: "y", category: "all" }], 24);
  assert.deepEqual(odd.totals, { all: 2, kickboard: 0, ebike: 0, scooter: 0, unicycle: 0 });
  // Card fields only: nothing beyond what a card reads leaves the server.
  assert.deepEqual(Object.keys(grid.cards[0]).sort(), Object.keys(payload.toModelCard(models[0])).sort());
});

test("home grid: the rest of the list comes from /catalog.json on demand, with a way out when that fails", () => {
  const grid = code("components/home/ModelGrid.tsx");
  assert.match(grid, /const CATALOG_URL = "\/catalog\.json";/);
  assert.match(grid, /const PAGE_SIZE = 24;/);
  assert.match(grid, /catalogRequest = null;\s*throw error;/, "a failed read is retried on the next press");
  // Without the complete list a filter shows its first page only, and "더 보기" always fetches:
  // under "all" the shipped cards past the first page are other filters' first pages.
  assert.match(grid, /filteredModels\.slice\(0, full \? visibleCount : PAGE_SIZE\)/);
  assert.match(grid, /if \(!full\) \{\s*setLoading\(true\);/);
  assert.match(grid, /role="alert"/);
  assert.match(grid, /const listHref = locale === "en" \? "\/en\/models" : "\/models";/);
  const route = code("app/catalog.json/route.ts");
  assert.match(route, /"X-Robots-Tag": "noindex"/);
  assert.match(route, /models\.map\(toModelCard\)/);
  assert.match(route, /export const revalidate = 3600;/);
  for (const rel of ["app/(ko)/page.tsx", "app/en/page.tsx"]) assert.match(code(rel), /<ModelGrid models=\{home\.grid\.cards\} totals=\{home\.grid\.totals\} \/>/, rel);
});

// ---- navigation ----
test("main navigation: real page addresses only, in both languages; brand pages in Korean only", () => {
  const ko = nav.siteNav("ko");
  assert.deepEqual(ko.map((i) => [i.href, i.label]), [
    ["/categories/kickboard", "전동킥보드"],
    ["/categories/ebike", "전기자전거"],
    ["/categories/scooter", "전동스쿠터"],
    ["/categories/unicycle", "전동 외발휠"],
    ["/brands", "브랜드"],
    ["/guides", "구매 가이드"],
    ["/models", "전체 모델"],
  ]);
  const en = nav.siteNav("en");
  assert.deepEqual(en.map((i) => i.href), ["/en/categories/kickboard", "/en/categories/ebike", "/en/categories/scooter", "/en/categories/unicycle", "/en/guides", "/en/models"]);
  for (const item of en) assert.doesNotMatch(item.label, /[가-힣]/);
  assert.deepEqual(nav.siteNav("ja"), []);
  for (const item of [...ko, ...en]) {
    assert.doesNotMatch(item.href, /[?#]/, "no filtered view of the home page");
    assert.ok(item.label.trim());
  }
  const brands = ko.find((i) => i.href === "/brands");
  assert.equal(nav.isCurrentNav(brands, "/brands"), true);
  assert.equal(nav.isCurrentNav(brands, "/brands/kaabo"), true);
  assert.equal(nav.isCurrentNav(brands, "/brandsx"), false);
  assert.equal(nav.isCurrentNav(ko.find((i) => i.href === "/models"), "/en/models"), false);

  const header = code("components/layout/Header.tsx");
  assert.doesNotMatch(header, /\?category=/, "the menu no longer links to filtered home views");
  assert.match(header, /const nav = siteNav\(locale\);/);
  assert.equal((header.match(/nav\.map\(/g) || []).length, 2, "the bar and the slide-out menu list the same entries");
  // Hub pages are large: no link to them (or to the home page) may prefetch.
  assert.equal((header.match(/<Link\s+(?:key=\{item\.href\}\s+)?href=\{(?:homeHref|item\.href)\}\s+prefetch=\{false\}/g) || []).length, 4);
  assert.equal((header.match(/href=\{(?:homeHref|item\.href)\}/g) || []).length, 4);
});

// ---- structured data helper, llms.txt, reader ----
test("JSON-LD text can never close its script element and still parses to the same object", () => {
  const value = { a: "</script><script>alert(1)</script>", b: ["<!--", "x < y"], c: "「가」" };
  const out = jsonld.serializeJsonLd(value);
  assert.doesNotMatch(out, /</);
  assert.deepEqual(JSON.parse(out), value);
  const { JsonLdScript } = compileTsx("components/seo/JsonLdScript.tsx", { "@/lib/jsonld": jsonld });
  const [script] = render(JsonLdScript({ graph: [{ "@type": "Thing", name: "</script>" }] }));
  assert.equal(script.props.type, "application/ld+json");
  assert.doesNotMatch(script.props.dangerouslySetInnerHTML.__html, /</);
  assert.deepEqual(JSON.parse(script.props.dangerouslySetInnerHTML.__html), { "@context": "https://schema.org", "@graph": [{ "@type": "Thing", name: "</script>" }] });
  assert.equal(JsonLdScript({ graph: [] }), null);
  // Every new structured-data block goes through the helper.
  for (const rel of ["app/(ko)/page.tsx", "app/(ko)/about/page.tsx", "app/(ko)/brands/page.tsx", "app/(ko)/brands/[brand]/page.tsx", "app/(ko)/categories/[category]/page.tsx"]) {
    const src = code(rel);
    assert.match(src, /<JsonLdScript graph=\{graph\} \/>/, rel);
    assert.doesNotMatch(src, /dangerouslySetInnerHTML/, rel);
  }
});

test("llms.txt: counted figures, working addresses, the caveats, and no line a name could break", () => {
  const rows = [
    ...Array.from({ length: 12 }, (_, i) => ({ id: `a${i}`, slug: `a${i}`, category: "kickboard", manufacturer: "Acme", model_name: `a${i}`, used_price_min: 100000, used_price_max: 200000, updated_at: "2026-12-16T00:00:00+00:00" })),
    ...Array.from({ length: 2 }, (_, i) => ({ id: `b${i}`, slug: `b${i}`, category: "ebike", manufacturer: "Tiny [x]\n# Injected", model_name: `b${i}` })),
  ];
  const out = llms.buildLlmsTxt({
    siteUrl: "https://www.pmwiki.kr",
    site: hub.categoryStats(rows),
    categories: ["kickboard", "ebike", "scooter", "unicycle"].map((c) => hub.categoryStats(rows, c)),
    hubs: hub.buildBrandHubs(rows),
    guides: [{ path: "/guides/g", title: "가이드 [제목]", description: "설명\n둘째 줄" }],
  });
  const lines = out.split("\n");
  assert.equal(lines[0], "# 퍼모위키 (Pumo Wiki)");
  assert.equal(lines.filter((l) => l.startsWith("# ")).length, 1, "one title; no name can add another");
  assert.match(lines[2], /^> .*등록 모델 14개, 브랜드 2개, 자료 최근 갱신일 2026-12-16\(한국 시간\)\. 모델을 판매하지 않습니다\./);
  assert.deepEqual(lines.filter((l) => l.startsWith("## ")), ["## 주요 페이지", "## 종류별 목록", "## 구매 가이드", "## 브랜드", "## 그 밖의 자료"]);
  assert.ok(out.includes("- [전동킥보드](https://www.pmwiki.kr/categories/kickboard): 모델 12개, 브랜드 1개, 중고 시세 참고 범위 중앙값 100,000원~200,000원(12개 기준)"));
  assert.ok(out.includes("- [전기자전거](https://www.pmwiki.kr/categories/ebike): 모델 2개, 브랜드 1개"));
  assert.equal(out.includes("/categories/scooter"), false, "an empty kind is not listed");
  assert.ok(out.includes("- [가이드 제목](https://www.pmwiki.kr/guides/g): 설명 둘째 줄"));
  assert.ok(out.includes("- [Acme](https://www.pmwiki.kr/brands/acme): 모델 12개 — 전동킥보드 12개"));
  assert.equal(out.includes("Tiny"), false, "a brand below the indexing threshold is not listed");
  for (const caveat of ["실제 거래 완료 가격이나 견적이 아닙니다", "실제 주행거리와 다를 수 있습니다", "문제가 없다는 뜻이 아닙니다"]) assert.ok(out.includes(caveat), caveat);
  for (const m of out.matchAll(/\]\((https?:[^)]*)\)/g)) assert.equal(new URL(m[1]).origin, "https://www.pmwiki.kr");
  assert.doesNotMatch(out, /undefined|null|NaN/);
  const route = code("app/llms.txt/route.ts");
  assert.match(route, /const hub = await loadHub\(\);/);
  assert.match(route, /"Content-Type": "text\/plain; charset=utf-8"/);
});

test("full catalogue: llms.txt lists every indexable kind and only real brand pages", { skip: !SNAPSHOT }, () => {
  const hubs = hub.buildBrandHubs(SNAPSHOT);
  const out = llms.buildLlmsTxt({
    siteUrl: "https://www.pmwiki.kr",
    site: hub.categoryStats(SNAPSHOT),
    categories: ["kickboard", "ebike", "scooter", "unicycle"].map((c) => hub.categoryStats(SNAPSHOT, c)),
    hubs,
    guides: [],
  });
  const paths = new Set(hubs.filter((h) => h.total >= hub.INDEXABLE_BRAND_MIN).map((h) => `https://www.pmwiki.kr${h.path}`));
  const listed = [...out.matchAll(/\]\((https:\/\/www\.pmwiki\.kr\/brands\/[^)]+)\)/g)].map((m) => m[1]);
  assert.ok(listed.length >= 20 && listed.length <= 40);
  for (const url of listed) assert.ok(paths.has(url), url);
  assert.ok(out.includes(`등록 모델 ${SNAPSHOT.length.toLocaleString("ko-KR")}개`));
  assert.equal(out.split("\n").filter((l) => l.startsWith("# ")).length, 1);
  assert.ok(Buffer.byteLength(out) < 20000);
});

test("hub reader: one complete read of published models with the hub columns; an empty or failed read throws", async () => {
  const calls = [];
  const client = (rows, fail = false) => ({
    from(table) {
      return {
        select(columns, opts) {
          let after = null;
          const q = {
            eq(column, value) { calls.push([table, columns, column, value]); return q; },
            gt(_c, value) { after = value; return q; },
            order() { return q; },
            async limit(n) {
              if (fail) return { data: null, error: { message: "down" }, count: null };
              if (opts && opts.count === "exact") return { count: rows.length, error: null };
              return { data: rows.filter((r) => after === null || r.id > after).slice(0, n), error: null, status: 200 };
            },
          };
          return q;
        },
      };
    },
  });
  const rows = [{ id: "001", slug: "a", manufacturer: "Acme" }, { id: "002", slug: "b", manufacturer: "Acme" }];
  // The paging column is not kept (the list is stored in the data cache).
  assert.deepEqual(await reader.loadHubCatalog(client(rows)), rows.map(({ id: _id, ...row }) => row));
  assert.ok(calls.some(([table, columns, column, value]) => table === "pm_models" && columns === hub.HUB_SELECT && column === "status" && value === "published"));
  assert.ok(calls.every(([, , column, value]) => column === "status" && value === "published"), "no read without the published filter");
  await assert.rejects(() => reader.loadHubCatalog(client([])), /empty/i);
  await assert.rejects(() => reader.loadHubCatalog(client(rows, true)));
  // The hub columns are real, public columns (they are a subset of the full public snapshot's keys).
  if (SNAPSHOT) for (const column of hub.HUB_SELECT.split(",")) assert.ok(column in SNAPSHOT[0], column);
  // The stored list must stay well under the data cache's 2MB item limit. When this fails, trim
  // HUB_SELECT or split the list before the catalogue grows further.
  if (SNAPSHOT) {
    const columns = hub.HUB_SELECT.split(",").filter((c) => c !== "id");
    const stored = JSON.stringify(SNAPSHOT.map((r) => Object.fromEntries(columns.map((c) => [c, r[c]]))));
    assert.ok(Buffer.byteLength(stored) < 1_500_000, `hub list is ${Buffer.byteLength(stored)} bytes`);
  }
});

test("brand table and category summary: stored figures as stored, medians through the labelled formatter", () => {
  const brandPage = code("app/(ko)/brands/[brand]/page.tsx");
  // A hub that holds another brand name says so, in the text and in the description.
  assert.match(brandPage, /const merged = mergedFromText\(hub\);/);
  assert.match(brandPage, /\{merged && <> \{merged\}<\/>\}/);
  assert.match(brandPage, /hub\.mergedFrom\.map\(\(m\) => m\.name\)\.join\("·"\)\} 포함\)/);
  assert.match(brandPage, /`\$\{storedNumber\(model\.range\)\}km`/);
  assert.match(brandPage, /`\$\{storedNumber\(model\.weight\)\}kg`/);
  const categoryPage = code("app/(ko)/categories/[category]/page.tsx");
  for (const key of ["range", "weight", "speed"]) assert.match(categoryPage, new RegExp(`computedNumber\\(stats\\.median\\.${key}\\)`), key);
  assert.match(categoryPage, /\(\{base\.toLocaleString\("ko-KR"\)\}개 기준\)/, "each median shows its base");
  // The home cards say how many models their price median stands on.
  assert.match(code("app/(ko)/page.tsx"), /\(\{stats\.used\.n\.toLocaleString\("ko-KR"\)\}개 기준\)/);
});

test("hub pages keep their last good copy on a failed read; only the model page may go without", () => {
  for (const rel of ["app/(ko)/page.tsx", "app/(ko)/about/page.tsx", "app/(ko)/brands/page.tsx", "app/(ko)/brands/[brand]/page.tsx", "app/(ko)/categories/[category]/page.tsx", "app/llms.txt/route.ts"]) {
    const src = code(rel);
    assert.match(src, /await loadHub\(\)/, rel);
    assert.doesNotMatch(src, /loadHubOptional/, rel);
    assert.match(src, /export const revalidate = 3600;/, rel);
  }
  const source = code("lib/hub-source.ts");
  assert.match(source, /revalidate: 3600/);
  assert.match(source, /loadHubForModelPages\(\)\.catch\(\(\) => null\)/);
  // A failed read is never kept in the in-process copy.
  assert.match(source, /rows\.catch\(\(\) => \{\s*if \(memo\?\.rows === rows\) memo = null;\s*\}\);/);
});

// ---- hub source, run for real (stubbed framework and database) ----
// The framework's cached read is replaced by one that notes every use (which copy, with what life):
// a cached read with a shorter life than the page shortens the life of the page that makes it.
// It works in the framework's order: the key is made first (asynchronously), then the life is
// registered with the page being built, then the stored copy is looked up, then the function runs.
// One key can be made to fail (while its key is made, or at the lookup) or to hang at the lookup.
// What the function returns is then stored (`writes`); a function that fails stores nothing.
function mountHubSource(read, { failingKey = null, failAt = "lookup", hangingKey = null } = {}) {
  let reads = 0;
  const uses = [];
  const writes = [];
  const mod = compileTsx("lib/hub-source.ts", {
    react: { cache: (fn) => fn },
    "next/cache": {
      unstable_cache: (fn, keyParts, options) => async (...args) => {
        const key = keyParts.join("|");
        await new Promise((resolve) => setImmediate(resolve));
        if (key === failingKey && failAt === "key") throw new Error("key failed");
        uses.push({ key, life: options.revalidate });
        if (key === hangingKey) await new Promise(() => {});
        if (key === failingKey) throw new Error("cache down");
        const result = await fn(...args);
        writes.push(key);
        return result;
      },
    },
    "@/lib/supabase/server": { createClient: async () => ({}) },
    "@/lib/hub-reader": { loadHubCatalog: () => { reads += 1; return read(reads); } },
  });
  return { ...mod, reads: () => reads, uses: () => uses.map((u) => `${u.key} ${u.life}`), lives: () => uses.map((u) => u.life), writes: () => [...writes] };
}
const HOURLY_COPY = "pmwiki-hub-catalog-v1 3600";
const DAILY_COPY = "pmwiki-hub-catalog-v1|model-pages 86400";
const REBUILD_SOON = "pmwiki-hub-optional-retry-v2 300";
const pageLife = (rel) => Number(code(rel).match(/export const revalidate = (\d+);/)[1]);
const flush = () => new Promise((resolve) => setImmediate(resolve));
const settle = async () => { for (let i = 0; i < 6; i += 1) await flush(); };

test("optional hub read: gives up after its time budget instead of holding the model page", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const hanging = mountHubSource(() => new Promise(() => {}));
  let settled = "pending";
  hanging.loadHubOptional().then((value) => { settled = value; });
  await settle();
  t.mock.timers.tick(2499);
  await settle();
  assert.equal(settled, "pending", "still inside the 2.5 s budget");
  t.mock.timers.tick(1);
  await settle();
  // Checked without awaiting the call: a longer budget must fail this test, not hang it.
  assert.equal(settled, null, "gave up at 2.5 s");
  // An explicit budget is honoured too, and a read that answers in time is returned.
  const short = mountHubSource(() => new Promise(() => {}));
  let quick = "pending";
  short.loadHubOptional(50).then((value) => { quick = value; });
  await settle();
  t.mock.timers.tick(50);
  await settle();
  assert.equal(quick, null);
  const rows = [{ slug: "a" }];
  assert.deepEqual(await mountHubSource(async () => rows).loadHubOptional(), rows);
});

test("hub read: a failure is never kept, a success is shared for ten minutes and then read again", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_000_000 });
  const rows = [{ slug: "a" }];
  // First read fails, the next one works: each copy forgets its own failed read.
  const flaky = mountHubSource(async (n) => { if (n === 1) throw new Error("down"); return rows; });
  assert.equal(await flaky.loadHubOptional(), null, "the optional read hides the failure");
  await flush();
  assert.deepEqual(await flaky.loadHubOptional(), rows, "the failed read was not remembered");
  assert.equal(flaky.reads(), 2);
  const flakyHub = mountHubSource(async (n) => { if (n === 1) throw new Error("down"); return rows; });
  // The throwing read really throws (hub pages then keep their last good copy).
  await assert.rejects(() => flakyHub.loadHub(), /down/);
  await flush();
  assert.deepEqual(await flakyHub.loadHub(), rows, "the failed read was not remembered");
  assert.equal(flakyHub.reads(), 2);
  // One read per copy serves a burst; after ten minutes each copy is looked up again.
  const steady = mountHubSource(async () => rows);
  await steady.loadHub();
  await steady.loadHub();
  assert.equal(steady.reads(), 1);
  await steady.loadHubOptional();
  await steady.loadHubOptional();
  assert.equal(steady.reads(), 2, "the model pages' copy is its own lookup, shared by the burst");
  t.mock.timers.tick(10 * 60 * 1000);
  await steady.loadHub();
  await steady.loadHubOptional();
  assert.equal(steady.reads(), 2, "exactly ten minutes is still fresh");
  t.mock.timers.tick(1);
  await steady.loadHub();
  assert.equal(steady.reads(), 3);
  await steady.loadHubOptional();
  assert.equal(steady.reads(), 4);
});

test("page life: a model page reads a copy that lives as long as the page; hub pages read the hourly copy", async () => {
  const rows = [{ slug: "a" }];
  const modelPageLife = pageLife("app/(ko)/models/[slug]/page.tsx");
  assert.equal(modelPageLife, 86400, "model pages are kept for a day");
  // A model page that gets its rows makes no cached read shorter than its own life, so it stays a day.
  const model = mountHubSource(async () => rows);
  assert.deepEqual(await model.loadHubOptional(), rows);
  assert.deepEqual(model.uses(), [DAILY_COPY]);
  assert.equal(Math.min(...model.lives()), modelPageLife);
  // Hub pages rebuild hourly and read the hourly copy, never the day-old one.
  const hub = mountHubSource(async () => rows);
  assert.deepEqual(await hub.loadHub(), rows);
  assert.deepEqual(hub.uses(), [HOURLY_COPY]);
  for (const rel of ["app/(ko)/page.tsx", "app/(ko)/brands/[brand]/page.tsx", "app/(ko)/categories/[category]/page.tsx"]) assert.equal(pageLife(rel), 3600, rel);
  // Two separate copies: neither path is served from the other's in-process copy, in either order.
  const both = mountHubSource(async () => rows);
  await both.loadHub();
  await both.loadHubOptional();
  assert.deepEqual(both.uses(), [HOURLY_COPY, DAILY_COPY]);
  const reversed = mountHubSource(async () => rows);
  await reversed.loadHubOptional();
  await reversed.loadHub();
  assert.deepEqual(reversed.uses(), [DAILY_COPY, HOURLY_COPY]);
  assert.equal(reversed.reads(), 2);
});

test("page life: a model page built without the optional blocks is rebuilt in five minutes, not kept for its day", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  // The read does not answer in time: nothing is asked before the budget ends. When the call
  // returns, the short life is already registered (the page may finish right after it returns).
  const late = mountHubSource(() => new Promise(() => {}));
  let settled = "pending";
  let usesAtReturn = null;
  late.loadHubOptional().then((value) => { settled = value; usesAtReturn = late.uses(); });
  await settle();
  t.mock.timers.tick(2499);
  await settle();
  assert.deepEqual(late.uses(), [DAILY_COPY], "still waiting: the page has not been given a short life");
  t.mock.timers.tick(1);
  await settle();
  assert.equal(settled, null);
  assert.deepEqual(usesAtReturn, [DAILY_COPY, REBUILD_SOON]);
  // The read fails: same short life, again registered before the call returns.
  const down = mountHubSource(async () => { throw new Error("down"); });
  let downUses = null;
  assert.equal(await down.loadHubOptional().then((value) => { downUses = down.uses(); return value; }), null);
  assert.deepEqual(downUses, [DAILY_COPY, REBUILD_SOON]);
  // The read answers (even with no rows at all): the page keeps its day.
  const fine = mountHubSource(async () => []);
  assert.deepEqual(await fine.loadHubOptional(), []);
  assert.deepEqual(fine.uses(), [DAILY_COPY]);
  // The catalogue copy is stored; asking for the short life stores nothing, so nothing is left
  // to be written (and waited for) after the page has gone out.
  assert.deepEqual(fine.writes(), ["pmwiki-hub-catalog-v1|model-pages"]);
  assert.deepEqual(late.writes(), []);
  assert.deepEqual(down.writes(), []);
  // Still nothing the second and third time the same server builds a page without the blocks.
  assert.equal(await down.loadHubOptional(), null);
  assert.equal(await down.loadHubOptional(), null);
  assert.deepEqual(down.uses(), [DAILY_COPY, REBUILD_SOON, DAILY_COPY, REBUILD_SOON, DAILY_COPY, REBUILD_SOON]);
  assert.deepEqual(down.writes(), []);
  // Hub pages never ask for the short life: a failed read there throws and the last good page stays.
  const hub = mountHubSource(async () => { throw new Error("down"); });
  await assert.rejects(() => hub.loadHub(), /down/);
  assert.deepEqual(hub.uses(), [HOURLY_COPY]);
});

test("page life: asking for the short life never holds or breaks the model page", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const MARK = "pmwiki-hub-optional-retry-v2";
  // The stored marker cannot be looked up (the cache layer hangs): the life is registered first,
  // and the call returns a quarter of a second after the budget instead of never.
  const stuck = mountHubSource(() => new Promise(() => {}), { hangingKey: MARK });
  let settled = "pending";
  stuck.loadHubOptional().then((value) => { settled = value; });
  await settle();
  t.mock.timers.tick(2500);
  await settle();
  assert.deepEqual(stuck.uses(), [DAILY_COPY, REBUILD_SOON], "the life is registered before the lookup");
  assert.equal(settled, "pending", "waiting for the marker, but not for long");
  t.mock.timers.tick(249);
  await settle();
  assert.equal(settled, "pending");
  t.mock.timers.tick(1);
  await settle();
  assert.equal(settled, null, "returned 250 ms after the budget");
  // Rows that arrive after the budget, while the short life is being asked for, are not returned:
  // the page has already been given its short life and goes out without the blocks.
  let release;
  const tardy = mountHubSource(() => new Promise((resolve) => { release = resolve; }), { hangingKey: MARK });
  let got = "pending";
  tardy.loadHubOptional().then((value) => { got = value; });
  await settle();
  t.mock.timers.tick(2500);
  await settle();
  release([{ slug: "late" }]);
  await settle();
  assert.equal(got, "pending", "late rows do not end the wait early");
  t.mock.timers.tick(250);
  await settle();
  assert.equal(got, null);
  assert.deepEqual(tardy.uses(), [DAILY_COPY, REBUILD_SOON]);
  // The lookup fails after the life was registered: no throw, the short life stands.
  const lookupDown = mountHubSource(async () => { throw new Error("down"); }, { failingKey: MARK });
  assert.equal(await lookupDown.loadHubOptional(), null);
  assert.deepEqual(lookupDown.uses(), [DAILY_COPY, REBUILD_SOON]);
  // The marker fails before anything is registered: still no throw (the page then keeps its usual life).
  const keyDown = mountHubSource(async () => { throw new Error("down"); }, { failingKey: MARK, failAt: "key" });
  assert.equal(await keyDown.loadHubOptional(), null);
  assert.deepEqual(keyDown.uses(), [DAILY_COPY]);
});

test("optional hub read: no timer is left running, whichever way it ends", async () => {
  const realSet = globalThis.setTimeout;
  const realClear = globalThis.clearTimeout;
  const live = new Set();
  globalThis.setTimeout = (fn, ms, ...rest) => {
    const id = realSet(() => { live.delete(id); fn(...rest); }, ms);
    live.add(id);
    return id;
  };
  globalThis.clearTimeout = (id) => { live.delete(id); return realClear(id); };
  try {
    // Rows in time: the budget timer is cleared.
    assert.deepEqual(await mountHubSource(async () => [{ slug: "a" }]).loadHubOptional(), [{ slug: "a" }]);
    assert.equal(live.size, 0, "after a read that answered");
    // The read fails: the budget timer and the marker's wait are both cleared.
    assert.equal(await mountHubSource(async () => { throw new Error("down"); }).loadHubOptional(), null);
    assert.equal(live.size, 0, "after a failed read");
    // The budget runs out (5 ms here): its timer has fired, the marker's wait is cleared.
    assert.equal(await mountHubSource(() => new Promise(() => {})).loadHubOptional(5), null);
    assert.equal(live.size, 0, "after the budget ran out");
  } finally {
    globalThis.setTimeout = realSet;
    globalThis.clearTimeout = realClear;
  }
});

// ---- home grid, run for real (small hook runtime, fetch replaced) ----
function mountGrid({ models, totals, fetchImpl, pathname = "/" }) {
  const slots = [];
  let cursor = 0;
  let effects = [];
  let sync = null;
  let select = null;
  const pushed = [];
  const fetched = [];
  const react = {
    Suspense: ({ children }) => children,
    useState: (initial) => {
      const k = cursor++;
      if (!(k in slots)) slots[k] = initial;
      return [slots[k], (next) => { slots[k] = typeof next === "function" ? next(slots[k]) : next; }];
    },
    useEffect: (fn, deps) => {
      const k = cursor++;
      const prev = slots[k];
      if (!prev || deps.some((d, i) => d !== prev[i])) effects.push(fn);
      slots[k] = deps;
    },
    useMemo: (fn) => fn(),
  };
  const { ModelGrid } = compileTsx("components/home/ModelGrid.tsx", {
    react,
    "next/navigation": { useRouter: () => ({ push: (url) => pushed.push(url) }), usePathname: () => pathname },
    "@/components/layout/SearchParamsSync": { SearchParamsSync: ({ onChange }) => { sync = onChange; return null; } },
    "./CategoryFilter": { CategoryFilter: ({ selected, onSelect }) => { select = onSelect; return { type: "div", props: { "data-selected": selected } }; } },
    "./ModelCard": { ModelCard: ({ model }) => ({ type: "article", props: { "data-slug": model.slug } }) },
    "@/lib/locale": locale,
    "@/lib/ui-copy": uiCopy,
  });
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => { fetched.push(String(url)); return fetchImpl(fetched.length); };
  let tree = [];
  const draw = () => {
    for (let pass = 0; pass < 5; pass += 1) {
      cursor = 0;
      effects = [];
      tree = render(ModelGrid({ models, totals }));
      if (!effects.length) break;
      for (const fn of effects) fn();
    }
    return tree;
  };
  draw();
  return {
    slugs: () => all(tree, "article").map((a) => a.el.props["data-slug"]),
    text: () => text(tree),
    alert: () => findAll(tree, (n) => n.props.role === "alert"),
    button: () => all(tree, "button").find((b) => typeof b.el.props.onClick === "function"),
    async more() { await this.button().el.props.onClick(); draw(); },
    choose(category) { select(category); sync(new URL(pushed.at(-1), "http://x").search.slice(1)); draw(); },
    fetched,
    pushed,
    restore: () => { globalThis.fetch = realFetch; },
  };
}
const locale = await import(srcUrl("lib/locale.ts"));
const gridModels = Array.from({ length: 130 }, (_, i) => ({ id: `id${String(i).padStart(3, "0")}`, slug: `s${String(i).padStart(3, "0")}`, category: i % 3 === 0 ? "ebike" : "kickboard", manufacturer: "A", model_name: `m${i}` }));
const okResponse = () => ({ ok: true, status: 200, json: async () => gridModels });

test("home grid, as run: 24 cards, 'more' fetches the whole list once and continues in order", async () => {
  const shipped = payload.initialGrid(gridModels, 24);
  const grid = mountGrid({ models: shipped.cards, totals: shipped.totals, fetchImpl: okResponse });
  try {
    assert.deepEqual(grid.slugs(), gridModels.slice(0, 24).map((m) => m.slug));
    assert.match(grid.text(), /130개 중 24개 표시 중/);
    assert.equal(grid.fetched.length, 0, "nothing is fetched until asked");
    await grid.more();
    assert.deepEqual(grid.slugs(), gridModels.slice(0, 48).map((m) => m.slug), "the next 24 in grid order, none skipped");
    assert.deepEqual(grid.fetched, ["/catalog.json"]);
    await grid.more();
    assert.equal(grid.slugs().length, 72);
    assert.equal(grid.fetched.length, 1, "the list is fetched once");
    // A filter starts again at its own first page and pages through the fetched list.
    grid.choose("ebike");
    assert.deepEqual(grid.pushed, ["/?category=ebike"]);
    const ebikes = gridModels.filter((m) => m.category === "ebike").map((m) => m.slug);
    assert.deepEqual(grid.slugs(), ebikes.slice(0, 24));
    await grid.more();
    assert.deepEqual(grid.slugs(), ebikes.slice(0, 44), "44 e-bikes in all: the last page is short");
    assert.equal(grid.button(), undefined, "no button once everything is shown");
  } finally {
    grid.restore();
  }
});

test("home grid, as run: a filter chosen before anything is fetched shows its true first page and total", async () => {
  const shipped = payload.initialGrid(gridModels, 24);
  const grid = mountGrid({ models: shipped.cards, totals: shipped.totals, fetchImpl: okResponse });
  try {
    grid.choose("kickboard");
    const kick = gridModels.filter((m) => m.category === "kickboard").map((m) => m.slug);
    assert.deepEqual(grid.slugs(), kick.slice(0, 24));
    assert.match(grid.text(), new RegExp(`${kick.length}개 중 24개 표시 중`));
    assert.equal(grid.fetched.length, 0);
    await grid.more();
    assert.deepEqual(grid.slugs(), kick.slice(0, 48));
  } finally {
    grid.restore();
  }
});

test("home grid, as run: when the list cannot be fetched the visitor is told, keeps the cards, and can retry", async () => {
  const shipped = payload.initialGrid(gridModels, 24);
  const grid = mountGrid({ models: shipped.cards, totals: shipped.totals, fetchImpl: (n) => (n === 1 ? { ok: false, status: 500, json: async () => ({}) } : okResponse()) });
  try {
    await grid.more();
    assert.equal(grid.slugs().length, 24, "the cards already shown stay");
    assert.equal(grid.alert().length, 1);
    assert.match(textOf(grid.alert()[0].el), /목록을 더 불러오지 못했습니다/);
    assert.deepEqual(findAll([grid.alert()[0].el], (n) => n.tag === "a").map((a) => a.el.props.href), ["/models"]);
    assert.ok(grid.button(), "the button is still there");
    await grid.more();
    assert.equal(grid.fetched.length, 2, "the failed read was not remembered");
    assert.equal(grid.slugs().length, 48);
    assert.equal(grid.alert().length, 0);
  } finally {
    grid.restore();
  }
});

test("home grid, as run: a response that is not a list of cards is refused", async () => {
  const shipped = payload.initialGrid(gridModels, 24);
  for (const body of [{ rows: gridModels }, [{ id: 1 }], [null]]) {
    const grid = mountGrid({ models: shipped.cards, totals: shipped.totals, fetchImpl: () => ({ ok: true, status: 200, json: async () => body }) });
    try {
      await grid.more();
      assert.equal(grid.slugs().length, 24);
      assert.equal(grid.alert().length, 1);
    } finally {
      grid.restore();
    }
  }
});

// ---- meta description ----
const words = (s) => s.split(/\s+/).map((w) => w.replace(/[,.…]+$/u, "")).filter(Boolean);

test("meta description: whole facts only, never cut inside a number or a unit", () => {
  const model = { model_name: "삼천리 20 팬텀 머슬 2023 36V (12.5Ah) 듀얼", manufacturer: "삼천리자전거", slug: "s", category: "ebike", used_price_min: 950000, used_price_max: 1300000,
    range_official: 120, weight: 28.8, max_speed: 25, motor_power_rated: 350, motor_power_peak: 500, battery_wh: 450, tire_size: 20, release_year: 2023, nominal_voltage: 36, battery_capacity: 12.5,
    one_line_summary: "듀얼 배터리로 장거리를 달리는 접이식 전기자전거입니다" };
  const d = seo.buildModelDescription(model);
  assert.ok(d.length <= seo.DESCRIPTION_MAX, String(d.length));
  assert.match(d, /[.…]$/u, "ends at the end of a fact");
  assert.doesNotMatch(d, /\d\.$/u, "not inside a decimal");
  const full = words(`${seo.buildAnswerCapsule(model)} ${model.one_line_summary}`);
  for (const w of words(d)) assert.ok(full.includes(w), `"${w}" is not a whole word of the summary`);
  // Everything fits: the description is the whole summary, one-line summary included.
  const short = { model_name: "짧은 모델", manufacturer: "Acme", slug: "a", category: "kickboard", weight: 12, one_line_summary: "가벼운 입문용." };
  assert.equal(seo.buildModelDescription(short), `${seo.buildAnswerCapsule(short)} 가벼운 입문용.`);
  // A free-text line that does not fit is left out whole: no sentence is cut ("…wheels and a…").
  const wordy = { ...short, one_line_summary: "아주 긴 설명 ".repeat(40).trim() };
  assert.equal(seo.buildModelDescription(wordy), seo.buildAnswerCapsule(wordy));
  const dangling = { model_name: "Redwing Circle 36V (10Ah)", model_name_en: "Redwing Circle 36V (10Ah)", manufacturer: "AU Tech", slug: "r", category: "kickboard", battery_wh: 360, tire_size: 10, nominal_voltage: 36, battery_capacity: 10,
    one_line_summary_en: "A 36V 10Ah Redwing Circle electric scooter with 10-inch wheels and a folding frame for daily city rides" };
  assert.equal(seo.buildModelDescriptionEn(dangling), "AU Tech Redwing Circle 36V (10Ah) specs. Battery 360Wh, Tire size 10″, Battery 36V 10Ah.");
  // English follows the same rule, with its own price, currency and words.
  const enModel = { ...model, model_name_en: "Samchuly 20 Phantom Muscle 2023 36V (12.5Ah) Dual", used_price_min_usd: 700, used_price_max_usd: 900, one_line_summary_en: "A folding e-bike with two batteries for long rides" };
  const en = seo.buildModelDescriptionEn(enModel);
  assert.ok(en.length <= seo.DESCRIPTION_MAX);
  assert.match(en, /[.…]$/u);
  assert.doesNotMatch(en, /\d\.$/u);
  assert.ok(en.includes(" Used-price reference: $700–$900. Official range 120km, Weight 28.8kg"), en);
  assert.doesNotMatch(en, /원|[가-힣]/u);
  assert.equal(seo.buildModelDescriptionEn({ model_name: "Short", model_name_en: "Short", manufacturer: "Acme", slug: "a", category: "kickboard", weight: 12, used_price_min_usd: 100, used_price_max_usd: 200, one_line_summary_en: "A light first scooter." }), "Acme Short used price & specs. Used-price reference: $100–$200. Weight 12kg. A light first scooter.");
});

test("meta description: a fact that fits exactly is kept, one character more and it is left out whole", () => {
  // Pad the name until the whole summary is exactly as long as the limit.
  const exact = (fields) => {
    for (let pad = 0; pad < 200; pad += 1) {
      const m = { model_name: `모델${"가".repeat(pad)}`, manufacturer: "Acme", slug: "a", category: "kickboard", ...fields };
      if (seo.buildAnswerCapsule(m).length === seo.DESCRIPTION_MAX) return m;
    }
    throw new Error("no padding gives an exact fit");
  };
  // The last spec fits exactly.
  const specs = exact({ range_official: 40, weight: 18.5, max_speed: 25 });
  assert.equal(seo.buildModelDescription(specs), seo.buildAnswerCapsule(specs));
  assert.match(seo.buildModelDescription(specs), /최고 속도 25km\/h\.$/);
  const over = { ...specs, model_name: `${specs.model_name}가` };
  assert.equal(seo.buildAnswerCapsule(over).length, seo.DESCRIPTION_MAX + 1);
  assert.match(seo.buildModelDescription(over), /무게 18\.5kg\.$/, "the last spec is left out whole");
  assert.equal(seo.buildModelDescription(over).length, seo.DESCRIPTION_MAX + 1 - ", 최고 속도 25km/h".length);
  // The price fits exactly.
  const price = exact({ used_price_min: 550000, used_price_max: 750000 });
  assert.equal(seo.buildModelDescription(price), seo.buildAnswerCapsule(price));
  assert.match(seo.buildModelDescription(price), /중고 시세 참고 범위 550,000원~750,000원\.$/);
  const priceOver = { ...price, model_name: `${price.model_name}가` };
  assert.equal(seo.buildModelDescription(priceOver), `${seo.modelSearchTitle(priceOver, "ko")}.`, "the price is left out whole");
  // A one-line summary that fits exactly is kept as written (no ellipsis).
  const line = exact({ weight: 12, one_line_summary: "" });
  const withLine = { ...line, model_name: line.model_name.slice(0, -" 가벼운 모델.".length), one_line_summary: "가벼운 모델." };
  assert.equal(`${seo.buildAnswerCapsule(withLine)} 가벼운 모델.`.length, seo.DESCRIPTION_MAX);
  assert.equal(seo.buildModelDescription(withLine), `${seo.buildAnswerCapsule(withLine)} 가벼운 모델.`);
  // One character more and the line is left out whole.
  const lineOver = { ...withLine, one_line_summary: "가벼운 새 모델." };
  assert.equal(seo.buildModelDescription(lineOver), seo.buildAnswerCapsule(lineOver));
});

test("meta description: a title too long to fit and without spaces is cut, but never through a number or its unit", () => {
  // The cut is swept across every position of the number and its unit, in several scripts.
  for (const tail of ["123456789.50kg", "１２３４５６７８９ｋｇ", "1e10kg", "2024년형", "10인치", "1,368.5Wh", "99%", "25km/h", "0.5kg"]) {
    for (let pad = 140; pad < 170; pad += 1) {
      const name = `${"X".repeat(pad)}${tail}`;
      for (const [d, locale] of [[seo.buildModelDescription({ model_name: name, manufacturer: "", slug: "x", category: "kickboard" }), "ko"], [seo.buildModelDescriptionEn({ model_name: name, model_name_en: name, manufacturer: "", slug: "x", category: "kickboard" }), "en"]]) {
        const title = `${seo.modelSearchTitle({ model_name: name, model_name_en: name, manufacturer: "", slug: "x", category: "kickboard" }, locale)}.`;
        assert.ok(d.length > 0 && d.length <= seo.DESCRIPTION_MAX, `${tail} ${pad} ${locale}: ${d.length}`);
        if (title.length <= seo.DESCRIPTION_MAX) { assert.equal(d, title); continue; }
        assert.match(d, /…$/u, `${tail} ${pad} ${locale}`);
        const kept = d.slice(0, -1);
        // Either the whole number with its unit made it, or none of it did and nothing else was lost.
        const whole = kept.startsWith(name);
        assert.ok(whole || kept === "X".repeat(Math.min(pad, seo.DESCRIPTION_MAX - 1)), `${tail} ${pad} ${locale}: kept "…${kept.slice(-18)}"`);
      }
    }
  }
  // The cut between words needs a space at index 12 or later; an earlier one would leave next to nothing.
  for (const at of [11, 12, 13]) {
    const name = `${"A".repeat(at)} ${"B".repeat(200)}`;
    const d = seo.buildModelDescription({ model_name: name, manufacturer: "", slug: "x", category: "kickboard" });
    const title = `${seo.modelSearchTitle({ model_name: name, manufacturer: "", slug: "x", category: "kickboard" }, "ko")}.`;
    assert.equal(title.indexOf(" "), at, "the only early space is where the case says");
    assert.equal(d, at >= 12 ? `${"A".repeat(at)}…` : `${title.slice(0, seo.DESCRIPTION_MAX - 1)}…`, `space at ${at}`);
  }
  // Only a number that reaches the cut is unfinished: an earlier, complete number and the text after it stay.
  for (const locale of ["ko", "en"]) {
    const name = `${"X".repeat(130)}12_abc${"Y".repeat(50)}`;
    const m = { model_name: name, model_name_en: name, manufacturer: "", slug: "x", category: "kickboard" };
    const d = locale === "ko" ? seo.buildModelDescription(m) : seo.buildModelDescriptionEn(m);
    assert.equal(d, `${name.slice(0, seo.DESCRIPTION_MAX - 1)}…`, locale);
    assert.equal(d.length, seo.DESCRIPTION_MAX);
  }
  // With spaces the title is cut between words, and nothing is added after a shortened title.
  const spaced = { model_name: "긴 이름 ".repeat(60).trim(), manufacturer: "Acme", slug: "x", category: "kickboard", weight: 12, used_price_min: 100000, used_price_max: 200000, one_line_summary: "요약." };
  const d = seo.buildModelDescription(spaced);
  assert.ok(d.length <= seo.DESCRIPTION_MAX);
  assert.match(d, /(긴|이름)…$/u);
  assert.doesNotMatch(d, /중고 시세|무게|요약/u);
  const digits = seo.buildModelDescription({ model_name: "1".repeat(200), manufacturer: "", slug: "x", category: "kickboard", weight: 12 });
  assert.equal(digits, "…", "a title that is one unfinished number leaves only the ellipsis; no fact is put after it");
});

test("meta description: facts are the leading ones in order; nothing follows a fact that was left out", () => {
  const exactTitle = (fields, total) => {
    for (let pad = 0; pad < 200; pad += 1) {
      const m = { model_name: `모델${"가".repeat(pad)}`, manufacturer: "Acme", slug: "a", category: "kickboard", ...fields };
      if (`${seo.modelSearchTitle(m, "ko")}.`.length === total) return m;
    }
    throw new Error("no padding gives that title length");
  };
  // Room for "무게 12kg." but not for the next spec: the short summary would fit, and is still not added.
  const spec = "무게 12kg, 최고 속도 25km/h.";
  const m = exactTitle({ weight: 12, max_speed: 25, one_line_summary: "접이식." }, seo.DESCRIPTION_MAX - 1 - spec.length + 2);
  const d = seo.buildModelDescription(m);
  assert.match(d, /스펙\. 무게 12kg\.$/u, d.slice(-30));
  assert.ok(d.length + " 접이식.".length <= seo.DESCRIPTION_MAX, "the summary alone would have fitted");
  // The price band does not fit: no spec and no summary after it either.
  const p = exactTitle({ used_price_min: 550000, used_price_max: 750000, weight: 12, one_line_summary: "접이식." }, seo.DESCRIPTION_MAX - 20);
  assert.equal(seo.buildModelDescription(p), `${seo.modelSearchTitle(p, "ko")}.`);
  // The stored line is used trimmed, and its trimmed length decides whether it fits.
  const short = { model_name: "짧은 모델", manufacturer: "Acme", slug: "a", category: "kickboard", weight: 12 };
  assert.equal(seo.buildModelDescription({ ...short, one_line_summary: "  가벼운 입문용.  \n" }), `${seo.buildAnswerCapsule(short)} 가벼운 입문용.`);
  assert.equal(seo.buildModelDescription({ ...short, one_line_summary: "   " }), seo.buildAnswerCapsule(short));
  const fit = exactTitle({ weight: 12 }, seo.DESCRIPTION_MAX - " 무게 12kg.".length - " 가벼운 모델.".length);
  assert.equal(seo.buildModelDescription({ ...fit, one_line_summary: "        가벼운 모델.        " }), `${seo.buildAnswerCapsule(fit)} 가벼운 모델.`);
  assert.equal(seo.buildModelDescriptionEn({ model_name: "Short", model_name_en: "Short", manufacturer: "Acme", slug: "a", category: "kickboard", weight: 12, one_line_summary_en: "  A light first scooter.  " }), "Acme Short specs. Weight 12kg. A light first scooter.");
});

test("full catalogue: no model description is cut inside a word, a number or a unit", { skip: !SNAPSHOT }, () => {
  let shortened = 0;
  for (const m of SNAPSHOT) {
    const d = seo.buildModelDescription(m);
    assert.ok(d.length > 0 && d.length <= seo.DESCRIPTION_MAX, m.slug);
    const summary = typeof m.one_line_summary === "string" ? m.one_line_summary.trim() : "";
    const whole = `${seo.buildAnswerCapsule(m)} ${summary}`.trim();
    if (d !== whole) shortened += 1;
    assert.ok(d.startsWith(`${seo.modelSearchTitle(m, "ko")}.`), m.slug);
    // Either everything, or the leading facts of the summary and nothing after them: no ellipsis anywhere.
    assert.doesNotMatch(d, /…/u, m.slug);
    if (d !== whole) {
      assert.match(d, /\.$/u, m.slug);
      assert.ok(seo.buildAnswerCapsule(m).startsWith(d.slice(0, -1)), `${m.slug}: not the leading facts of the summary`);
    }
    const full = new Set(words(whole));
    for (const w of words(d)) assert.ok(full.has(w), `${m.slug}: "${w}" is not a whole word of the summary`);
  }
  assert.ok(shortened > 500, "most summaries are longer than a description and had to be shortened");
});

// ---- breadcrumbs that the structured data declares are on the screen ----
test("about and guide pages show the breadcrumb their structured data declares", () => {
  const { AboutSite } = compileTsx("components/layout/AboutSite.tsx", {});
  const ko = render(AboutSite({ locale: "ko" }));
  const crumb = findAll(ko, (n) => n.tag === "nav" && n.props["aria-label"] === "breadcrumb");
  assert.equal(crumb.length, 1);
  assert.deepEqual(findAll([crumb[0].el], (n) => n.tag === "li" && n.props["aria-hidden"] !== "true").map((li) => textOf(li.el)), ["홈", "소개·시세 기준"]);
  assert.match(code("app/(ko)/about/page.tsx"), /name:"홈",item:SITE_URL\},\{"@type":"ListItem",position:2,name:"소개·시세 기준",item:url\}/);
  // The English page has no breadcrumb data and gets no Korean text.
  const en = render(AboutSite({ locale: "en" }));
  assert.equal(findAll(en, (n) => n.tag === "nav" && n.props["aria-label"] === "breadcrumb").length, 0);
  assert.doesNotMatch(text(en), /[가-힣]/);
  assert.equal(all(en, "table").length, 0);
  const guide = code("components/guides/GuideArticle.tsx");
  const guideLd = code("components/guides/GuideJsonLd.tsx");
  for (const [ko1, en1] of [["홈", "Home"], ["가이드", "Guides"]]) {
    assert.match(guide, new RegExp(`lang === "en" \\? "${en1}" : "${ko1}"`));
    assert.match(guideLd, new RegExp(`isEn \\? "${en1}" : "${ko1}"`));
  }
  assert.match(guide, /<nav aria-label="breadcrumb"/);
});

test("home grid, as run on the English home: same paging, English words and the English list link on failure", async () => {
  const shipped = payload.initialGrid(gridModels, 24);
  const grid = mountGrid({ models: shipped.cards, totals: shipped.totals, pathname: "/en", fetchImpl: (n) => (n === 1 ? { ok: false, status: 503, json: async () => ({}) } : okResponse()) });
  try {
    assert.equal(grid.slugs().length, 24);
    await grid.more();
    assert.equal(grid.alert().length, 1);
    assert.equal(textOf(grid.alert()[0].el), "Could not load more models. Try again, or browse the full model list.");
    assert.doesNotMatch(grid.text(), /[가-힣]/, "no Korean words on the English home");
    assert.deepEqual(findAll([grid.alert()[0].el], (n) => n.tag === "a").map((a) => a.el.props.href), ["/en/models"]);
    await grid.more();
    assert.deepEqual(grid.slugs(), gridModels.slice(0, 48).map((m) => m.slug));
    grid.choose("ebike");
    assert.deepEqual(grid.pushed, ["/en?category=ebike"]);
  } finally {
    grid.restore();
  }
});

// ---- which new modules may talk to the framework or the database ----
test("calculation modules import no framework or database code; only the server adapter does", () => {
  const imports = (rel) => [...code(rel).matchAll(/^import\s[^;]*?from\s+"([^"]+)"/gm)].map((m) => m[1]);
  for (const rel of ["lib/brand.ts", "lib/hub-catalog.ts", "lib/site-nav.ts", "lib/llms-txt.ts", "lib/jsonld.ts", "lib/home-payload.ts"]) {
    for (const from of imports(rel)) {
      assert.doesNotMatch(from, /^(next|react)(\/|$)|supabase|^server-only$/, `${rel} imports ${from}`);
    }
  }
  // The adapter is the one place that reads and caches; it holds no calculation of its own.
  assert.deepEqual(imports("lib/hub-source.ts").sort(), ["@/lib/hub-catalog", "@/lib/hub-reader", "@/lib/supabase/server", "next/cache", "react"]);
  assert.doesNotMatch(code("lib/hub-source.ts"), /median|buildBrandHubs|categoryStats/);
});

// ---- header: the language control's placeholder holds the control's own box ----
test("header: the placeholder of the language control is as tall as the control at every width", () => {
  const header = code("components/layout/Header.tsx");
  const fallback = header.match(/<Suspense fallback=\{<div className="([^"]+)" aria-hidden \/>\}>\s*<LanguageSwitcher \/>/);
  assert.ok(fallback, "the language control sits in a boundary with a sized placeholder");
  const box = fallback[1].split(/\s+/);
  // Phone: one 44px button. From sm up: 44px links inside 2px padding and a 1px border = 50px.
  for (const cls of ["h-11", "min-w-[4.5rem]", "sm:h-[3.125rem]", "sm:min-w-[15.125rem]", "border"]) assert.ok(box.includes(cls), cls);
  const control = code("components/layout/LanguageSwitcher.tsx");
  assert.match(control, /className="hidden items-center rounded-lg border border-slate-200 p-0\.5 dark:border-slate-700 sm:inline-flex"/, "the wide control: border + p-0.5");
  assert.match(control, /"inline-flex min-h-11 items-center justify-center rounded-md px-3 text-sm transition-colors"/, "its links are 44px high");
  assert.match(control, /<div className="sm:hidden">\s*<button[\s\S]*?className="inline-flex min-h-11 items-center gap-1 rounded-lg border /, "the phone control is one 44px button");
});

// ---- the description of a hostile title is built in bounded time ----
test("meta description: a long run of digits at the cut does not stall the page (no exponential regex)", () => {
  // Run in a child process with a deadline: a regex that backtracks exponentially cannot be
  // interrupted from inside, and must fail this test instead of hanging the suite.
  const helper = fileURLToPath(new URL("../p3-rss/helpers/env.mjs", import.meta.url));
  const script = `
    import { registerAliases, srcUrl } from ${JSON.stringify(helper)};
    registerAliases();
    const seo = await import(srcUrl("lib/seo.ts"));
    const started = Date.now();
    let built = 0;
    for (const digits of [20, 28, 60, 120, 158]) for (const end of ["_", "-", "(", "!", ""]) for (const lead of [130, 100, 0]) {
      const name = "A".repeat(lead) + "1".repeat(digits) + end + "B".repeat(40);
      for (const d of [seo.buildModelDescription({ model_name: name, manufacturer: "", slug: "x", category: "kickboard" }), seo.buildModelDescriptionEn({ model_name: name, model_name_en: name, manufacturer: "", slug: "x", category: "kickboard" })]) {
        if (!(d.length > 0 && d.length <= seo.DESCRIPTION_MAX)) throw new Error("bad length " + d.length);
        built += 1;
      }
    }
    console.log(JSON.stringify({ built, ms: Date.now() - started }));`;
  const run = spawnSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8", timeout: 15000, env: { ...process.env, PMWIKI_SRC: SRC } });
  assert.equal(run.status, 0, `the child did not finish in time or failed: signal ${run.signal} ${String(run.stderr).split("\n").filter((l) => /Error/.test(l))[0] ?? ""}`);
  const result = JSON.parse(run.stdout.trim().split("\n").at(-1));
  assert.equal(result.built, 150);
  assert.ok(result.ms < 2000, `building 150 descriptions took ${result.ms} ms`);
});

test("model page table of contents: one swipeable row on a phone, wrapping from md up", () => {
  const { SectionNav } = blocks();
  const tree = render(SectionNav({ items: [{ id: "summary", label: "요약" }, { id: "faq", label: "자주 묻는 질문" }] }));
  const navEl = findAll(tree, (n) => n.tag === "nav")[0].el;
  const list = findAll(tree, (n) => n.tag === "ul")[0].el;
  const tokens = (el) => String(el.props.className).split(/\s+/);
  for (const cls of ["overflow-x-auto", "md:overflow-visible", "md:mx-0", "md:px-0"]) assert.ok(tokens(navEl).includes(cls), `nav ${cls}`);
  for (const cls of ["flex", "w-max", "md:w-auto", "md:flex-wrap"]) assert.ok(tokens(list).includes(cls), `list ${cls}`);
  assert.equal(tokens(list).includes("md:flex-nowrap"), false);
});
