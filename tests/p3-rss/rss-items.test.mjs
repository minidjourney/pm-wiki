// 옵션 P3 RSS — 항목 만들기 시험 (lib/rss-items.ts). 실제 페이지 함수(brandedModelTitle·buildModelDescription·modelPath)를 그대로 부른다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { registerAliases, srcUrl } from "./helpers/env.mjs";
import { parseFeed } from "./helpers/feed.mjs";

registerAliases();
const items = () => import(srcUrl("lib/rss-items.ts"));
const locale = () => import(srcUrl("lib/locale.ts"));
const seo = () => import(srcUrl("lib/seo.ts"));
const routing = () => import(srcUrl("lib/locale-routing.ts"));
const NOW = new Date("2026-11-25T13:00:00.000Z");

// Synthetic test rows (not real data). Shapes match the public window (see snapshot test).
const MODEL = {
  slug: "segway-ninebot-max-g2-test",
  model_name: "나인봇 맥스 G2",
  manufacturer: "세그웨이 나인봇",
  one_line_summary: "장거리용 전동킥보드",
  used_price_min: 480000,
  used_price_max: 690000,
  range_official: 65,
  weight: 20.5,
  created_at: "2026-11-20T03:00:00.000000+00:00",
  updated_at: "2026-11-25T01:02:03.123456+00:00",
};
const POST = { slug: "첫 글 슬러그", title: "첫 글", created_at: "2026-02-21T08:25:49.520562+00:00" };

test("RSS title matches model metadata, and never promises missing defects", async () => {
  const { modelRssItem } = await items();
  const { modelSearchTitle } = await seo();
  assert.equal(modelRssItem(MODEL).title, "세그웨이 나인봇 맥스 G2 중고가·스펙");
  assert.equal(modelRssItem(MODEL).title, modelSearchTitle(MODEL, "ko"));
  const withDefect = {...MODEL,chronic_defects:[{issue:"브레이크 소음"}]};
  assert.equal(modelRssItem(withDefect).title, "세그웨이 나인봇 맥스 G2 중고가·스펙·고질병");
});

test("모델 설명은 buildModelDescription 결과와 같고 160자 이하다", async () => {
  const { modelRssItem } = await items();
  const { buildModelDescription } = await seo();
  const it = modelRssItem(MODEL);
  assert.equal(it.description, buildModelDescription(MODEL));
  assert.ok(it.description.length <= 160);
});

test("모델 주소는 absoluteUrl(modelPath(slug,'ko')) 와 같고, 공백·한글 slug 를 한 조각으로 인코딩한다", async () => {
  const { modelRssItem } = await items();
  const { absoluteUrl } = await seo();
  const { modelPath } = await routing();
  assert.equal(modelRssItem({ ...MODEL, slug: "xiaomi m365 1s" }).link, "https://www.pmwiki.kr/models/xiaomi%20m365%201s");
  assert.equal(
    modelRssItem({ ...MODEL, slug: "한글 슬러그" }).link,
    "https://www.pmwiki.kr/models/%ED%95%9C%EA%B8%80%20%EC%8A%AC%EB%9F%AC%EA%B7%B8"
  );
  assert.equal(modelRssItem(MODEL).link, absoluteUrl(modelPath(MODEL.slug, "ko")));
});

test("모델 날짜는 updated_at 이고, 없으면 created_at 이다", async () => {
  const { modelRssItem } = await items();
  assert.equal(modelRssItem(MODEL).date, MODEL.updated_at);
  assert.equal(modelRssItem({ ...MODEL, updated_at: null }).date, MODEL.created_at);
  assert.equal(modelRssItem({ ...MODEL, updated_at: null, created_at: null }).date, null);
});

test("블로그 항목: 제목·설명은 글 제목, 주소는 /blog/<인코딩 slug>, 날짜는 created_at", async () => {
  const { blogRssItem } = await items();
  const it = blogRssItem(POST);
  assert.equal(it.title, "첫 글");
  assert.equal(it.description, "첫 글");
  assert.equal(it.link, "https://www.pmwiki.kr/blog/%EC%B2%AB%20%EA%B8%80%20%EC%8A%AC%EB%9F%AC%EA%B7%B8");
  assert.equal(it.date, POST.created_at);
});

test("피드는 모델과 블로그를 합쳐 최신순 최대 50개이고, 모든 주소가 https://www.pmwiki.kr 로 시작한다", async () => {
  const { buildRssFeedXml } = await items();
  const models = Array.from({ length: 45 }, (_, i) => ({
    ...MODEL,
    slug: `m-${i}`,
    model_name: `모델 ${i}`,
    updated_at: new Date(Date.UTC(2026, 10, 1) + i * 3600_000).toISOString(),
  }));
  const posts = Array.from({ length: 10 }, (_, i) => ({
    slug: `p-${i}`,
    title: `글 ${i}`,
    created_at: new Date(Date.UTC(2026, 10, 1) + i * 5 * 3600_000 + 1800_000).toISOString(),
  }));
  const feed = parseFeed(buildRssFeedXml(models, posts, NOW));
  const all = [
    ...models.map((m) => ({ link: `https://www.pmwiki.kr/models/${m.slug}`, t: Date.parse(m.updated_at) })),
    ...posts.map((p) => ({ link: `https://www.pmwiki.kr/blog/${p.slug}`, t: Date.parse(p.created_at) })),
  ].sort((a, b) => b.t - a.t);
  assert.equal(feed.items.length, 50);
  assert.deepEqual(feed.items.map((x) => x.link), all.slice(0, 50).map((x) => x.link));
  assert.ok(feed.items.every((x) => x.link.startsWith("https://www.pmwiki.kr/")));
});

test("발행 모델이 0건이면 던진다(빈 피드를 정상본으로 만들지 않는다)", async () => {
  const { buildRssFeedXml } = await items();
  assert.throws(() => buildRssFeedXml([], [POST], NOW), /no published models/);
  assert.throws(() => buildRssFeedXml([], [], NOW), /no published models/);
});

test("읽기 결과가 목록이 아니거나 필수 칸이 빠진 행이 있으면 던진다", async () => {
  const { buildRssFeedXml } = await items();
  assert.throws(() => buildRssFeedXml(null, [], NOW), /not a list/);
  assert.throws(() => buildRssFeedXml({ message: "error body" }, [], NOW), /not a list/);
  assert.throws(() => buildRssFeedXml([MODEL, { ...MODEL, slug: "" }], [], NOW), /no slug or model_name/);
  assert.throws(() => buildRssFeedXml([MODEL], [{ slug: "x" }], NOW), /no slug or title/);
  assert.throws(() => buildRssFeedXml([MODEL], "not a list", NOW), /not a list/);
});

test("블로그 글이 없으면(빈 목록) 모델만으로 피드를 만든다", async () => {
  const { buildRssFeedXml } = await items();
  const feed = parseFeed(buildRssFeedXml([MODEL], [], NOW));
  assert.equal(feed.items.length, 1);
  assert.equal(feed.items[0].title, "세그웨이 나인봇 맥스 G2 중고가·스펙");
});

test("모델명·설명의 특수문자가 XML 로 파싱되고 원래 글자로 돌아온다", async () => {
  const { buildRssFeedXml } = await items();
  const weird = { ...MODEL, slug: "a&b", model_name: `A&B <Pro> "X" 'Y'`, manufacturer: "", one_line_summary: "요약 & <b>굵게</b>" };
  const feed = parseFeed(buildRssFeedXml([weird], [], NOW));
  assert.equal(feed.items[0].title, `A&B <Pro> "X" 'Y' 중고가·스펙`);
  assert.ok(feed.items[0].description.includes("요약 & <b>굵게</b>"));
  assert.equal(feed.items[0].link, "https://www.pmwiki.kr/models/a%26b");
});

// The description used to be cut at 160 characters wherever that fell, which could leave half of
// an emoji (a lone surrogate) at the end. It is now built from whole facts and cut only between
// words, so that input no longer exists; the rule is pinned here together with the feed.
test("설명은 글자 중간에서 끊기지 않고(대리쌍 반쪽 없음) 피드는 파싱된다", async () => {
  const { buildRssFeedXml } = await items();
  const { buildModelDescription } = await seo();
  const inputs = [];
  for (let pad = 0; pad < 6; pad += 1) {
    inputs.push({ ...MODEL, one_line_summary: `${"가".repeat(pad)}${"🛴".repeat(120)}` });
    inputs.push({ ...MODEL, one_line_summary: `${"가".repeat(pad)} ${"🛴 ".repeat(120)}` });
    inputs.push({ ...MODEL, model_name: `${"가".repeat(pad)}${"🛴".repeat(120)}` });
  }
  for (const m of inputs) {
    const d = buildModelDescription(m);
    assert.ok(d.length > 0 && d.length <= 160, String(d.length));
    assert.doesNotMatch(d, /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/, "no half character");
    const feed = parseFeed(buildRssFeedXml([m], [], NOW));
    assert.equal(feed.items.length, 1);
  }
});

const SNAP = process.env.P3_SNAPSHOT_DIR;
test(
  "공개 스냅샷(실제 행)으로 같은 함수를 돌리면 피드가 파싱되고 주소·pubDate 가 모두 맞다",
  { skip: SNAP ? false : "P3_SNAPSHOT_DIR 미지정" },
  async () => {
    const { buildRssFeedXml } = await items();
    const models = JSON.parse(readFileSync(join(SNAP, "pm_models-rss-select.json"), "utf8"));
    const posts = JSON.parse(readFileSync(join(SNAP, "blog_posts-rss-select.json"), "utf8"));
    assert.ok(models.length > 0 && posts.length > 0, "스냅샷에 모델·글이 있어야 한다");
    assert.ok(models.every((m) => typeof m.updated_at === "string" && /\+00:00$/.test(m.updated_at)), "updated_at 은 +00:00 형식");
    const feed = parseFeed(buildRssFeedXml(models, posts, NOW));
    assert.equal(feed.items.length, Math.min(50, models.length + posts.length));
    assert.ok(feed.items.every((x) => x.link.startsWith("https://www.pmwiki.kr/")));
    assert.ok(feed.items.every((x) => x.pubDate), "스냅샷 행은 모두 날짜가 있다");
    const times = feed.items.map((x) => Date.parse(x.pubDate));
    assert.deepEqual(times, [...times].sort((a, b) => b - a), "피드는 최신순");
    // Expected split: the 50 newest rows of both kinds, counted by kind.
    const expected = [
      ...models.map((m) => ({ kind: "model", t: Date.parse(m.updated_at) })),
      ...posts.map((p) => ({ kind: "blog", t: Date.parse(p.created_at) })),
    ]
      .sort((a, b) => b.t - a.t)
      .slice(0, 50);
    const modelItems = feed.items.filter((x) => new URL(x.link).pathname.startsWith("/models/")).length;
    assert.equal(modelItems, expected.filter((x) => x.kind === "model").length);
  }
);
