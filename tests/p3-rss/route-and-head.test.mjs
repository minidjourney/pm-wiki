// 옵션 P3 RSS — 라우트·head 링크 소스 시험 (주석 제거 뒤 검사). 자체 포함.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SRC } from "./helpers/env.mjs";

const read = (rel) => readFileSync(join(SRC, rel), "utf8");
// Strip block and line comments (keeps "https://" inside strings, as in the P2 tests).
const stripComments = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
const count = (src, re) => (src.match(re) || []).length;

const ROUTE = "app/rss.xml/route.ts";
const route = () => stripComments(read(ROUTE));

test("라우트는 GET 만 내보내고 다른 이름은 내보내지 않는다(Next 라우트 규칙)", () => {
  const names = [...route().matchAll(/^export\s+(?:async\s+)?(?:function|const)\s+(\w+)/gm)].map((m) => m[1]);
  assert.deepEqual(names.sort(), ["GET", "revalidate"]);
  assert.match(route(), /^export async function GET\(\)/m);
});

test("갱신 주기는 1시간이고 sitemap.ts 와 같다", () => {
  assert.match(route(), /^export const revalidate = 3600;$/m);
  assert.match(stripComments(read("app/sitemap.ts")), /^export const revalidate = 3600;$/m);
});

test("응답 Content-Type 은 application/rss+xml; charset=utf-8 이다", () => {
  assert.match(route(), /"Content-Type":\s*"application\/rss\+xml; charset=utf-8"/);
});

test("응답 Cache-Control 은 1시간(public, max-age=3600)이다", () => {
  assert.match(route(), /"Cache-Control":\s*"public, max-age=3600"/);
});

test("모델 질의는 공개 행만(status=published), 최신순, 상한 50 이다", () => {
  const src = route();
  assert.match(src, /\.from\("pm_models"\)[\s\S]*?\.eq\("status",\s*"published"\)/);
  assert.match(src, /\.order\("updated_at",\s*\{\s*ascending:\s*false,\s*nullsFirst:\s*false\s*\}\)/);
  assert.equal(count(src, /\.limit\(RSS_MAX_ITEMS\)/g), 2, "모델·블로그 질의 모두 상한이 있어야 한다");
});

test("블로그 질의는 blog_posts 이고 본문 칸(content)을 읽지 않는다", () => {
  const src = route();
  assert.match(src, /\.from\("blog_posts"\)/);
  assert.match(src, /\.select\(RSS_BLOG_SELECT\)/);
  assert.doesNotMatch(src, /\.select\("\*"\)/);
  assert.doesNotMatch(read("lib/rss-items.ts"), /RSS_BLOG_SELECT = "[^"]*content/);
});

test("읽기 오류는 던진다(빈 피드·부분 피드를 정상 응답으로 만들지 않는다)", () => {
  const src = route();
  assert.match(src, /if \(modelError\) throw new Error\(/);
  assert.match(src, /if \(blogError\) throw new Error\(/);
});

test("오류를 삼키거나 빈 목록으로 바꾸는 코드가 없다", () => {
  const src = route();
  assert.doesNotMatch(src, /\bcatch\b/);
  assert.doesNotMatch(src, /\?\?\s*\[\]/);
  assert.doesNotMatch(src, /\|\|\s*\[\]/);
  assert.doesNotMatch(src, /\?\s*\[\]\s*:/, "오류일 때 빈 목록을 넘기는 삼항식이 없어야 한다");
});

test("모델 질의는 RSS_MODEL_SELECT 를 쓰고, 사진·본문·장단점 같은 큰 칸은 읽지 않는다", () => {
  assert.match(route(), /\.select\(RSS_MODEL_SELECT\)/);
  const sel = stripComments(read("lib/rss-items.ts")).match(/RSS_MODEL_SELECT =\s*"([^"]*)"/);
  assert.ok(sel, "RSS_MODEL_SELECT 문자열을 찾아야 한다");
  assert.doesNotMatch(sel[1], /image_url|content|chronic_defects|used_checklist|pros|cons|safety_rules|affiliate/);
});

test("제목 규칙 드리프트 감지: 모델 페이지의 <title> 식과 피드 접미사가 같다", () => {
  const page = read("app/(ko)/models/[slug]/page.tsx");
  assert.ok(
    page.includes('const title = `${brandedModelTitle(data, "ko")} 중고가·스펙·고질병`;'),
    "모델 페이지 제목 식이 바뀌었다 — lib/rss-items.ts 의 MODEL_TITLE_SUFFIX 를 함께 고쳐야 한다"
  );
  assert.match(stripComments(read("lib/rss-items.ts")), /MODEL_TITLE_SUFFIX = " 중고가·스펙·고질병";/);
});

test("설명 규칙 드리프트 감지: 블로그 페이지 메타 설명은 여전히 글 제목이다", () => {
  assert.ok(
    read("app/(ko)/blog/[slug]/page.tsx").includes("description: (data as { title: string }).title,"),
    "블로그 메타 설명 규칙이 바뀌었다 — lib/rss-items.ts 의 blogRssItem 설명도 함께 봐야 한다"
  );
});

test("피드 본문은 lib 의 buildRssFeedXml 한 곳에서 만들고 생성 시각을 넘긴다", () => {
  assert.match(route(), /buildRssFeedXml\(models, posts, new Date\(\)\)/);
});

test("Supabase 공개 주소·키는 lib/supabase/url 에서만 가져온다(주소 새로 적지 않음)", () => {
  const src = route();
  assert.match(src, /import \{ SUPABASE_URL, SUPABASE_ANON_KEY \} from "@\/lib\/supabase\/url";/);
  assert.doesNotMatch(src, /m8-server|pmwiki-public-read|process\.env/);
});

test("lib 상수: RSS_MAX_ITEMS = 50, RSS_SITE_ORIGIN = https://www.pmwiki.kr", () => {
  const xml = stripComments(read("lib/rss-xml.ts"));
  assert.match(xml, /export const RSS_MAX_ITEMS = 50;/);
  assert.match(xml, /export const RSS_SITE_ORIGIN = "https:\/\/www\.pmwiki\.kr";/);
});

test("루트 레이아웃 세 개(ko·en·ja)가 모두 SiteDocument 를 써서 발견 링크가 세 언어 모두에 남는다", () => {
  for (const rel of ["app/(ko)/layout.tsx", "app/en/layout.tsx", "app/ja/layout.tsx"]) {
    assert.match(stripComments(read(rel)), /<SiteDocument lang="(ko|en|ja)">/, rel);
  }
});

test("head 링크: SiteDocument 의 <html> 안 <head> 에 RSS alternate 링크가 있다", () => {
  const doc = stripComments(read("components/layout/SiteDocument.tsx"));
  const head = doc.match(/<head>([\s\S]*?)<\/head>/);
  assert.ok(head, "<head> 가 있어야 한다");
  assert.match(
    head[1],
    /<link rel="alternate" type="application\/rss\+xml" title="[^"]+" href=\{`\$\{SITE_URL\}\/rss\.xml`\} \/>/
  );
  const htmlAt = doc.indexOf("<html lang={lang}>");
  assert.ok(htmlAt >= 0 && head.index > htmlAt && head.index < doc.indexOf("<body"), "<head> 는 <html> 바로 안, <body> 앞");
});

test("발견 링크는 metadata alternates.types 에 두지 않는다(하위 페이지 alternates 가 덮어써 사라지므로)", () => {
  assert.doesNotMatch(stripComments(read("components/layout/SiteDocument.tsx")), /\btypes\s*:/);
  assert.doesNotMatch(stripComments(read("app/en/layout.tsx")), /\btypes\s*:/);
  assert.doesNotMatch(stripComments(read("app/(ko)/layout.tsx")), /\btypes\s*:/);
});

test("미들웨어의 정적 파일 규칙(.확장자)이 /rss.xml 을 자동 언어 전환에서 건너뛴다", () => {
  const mw = read("middleware.ts");
  assert.ok(mw.includes("if (/\\.[a-zA-Z0-9]+$/.test(pathname)) return true;"), "확장자 건너뛰기 규칙이 있어야 한다");
  assert.ok(/\.[a-zA-Z0-9]+$/.test("/rss.xml"));
});
