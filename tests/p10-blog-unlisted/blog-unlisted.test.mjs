// Blog unlisted (owner decision 2026-12-16): the blog opens by address only. Its pages answer
// `noindex, follow`, /blog is not in the sitemap, posts are not in the RSS feed, and the footer has
// no link to it. One switch (lib/search-scope.ts BLOG_LISTED) brings all four back.
// Same decision: the used-kickboard checklist guide no longer tells buyers to open the battery
// cover or measure pack voltage.
// Runs the real files with the TypeScript compiler (see ../p9-bundle/helpers/render.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SRC, registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";
import { compileTsx, render, findAll } from "../p9-bundle/helpers/render.mjs";

registerAliases();
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const scope = await import(srcUrl("lib/search-scope.ts"));
const site = await import(srcUrl("lib/site.ts"));
const seo = await import(srcUrl("lib/seo.ts"));
const localeRouting = await import(srcUrl("lib/locale-routing.ts"));
const locale = await import(srcUrl("lib/locale.ts"));
const uiCopy = await import(srcUrl("lib/ui-copy.ts"));
const rssXml = await import(srcUrl("lib/rss-xml.ts"));
const rssItems = await import(srcUrl("lib/rss-items.ts"));

const NOINDEX = { index: false, follow: true };
const LISTED = { ...scope, BLOG_LISTED: true, BLOG_PAGE_ROBOTS: undefined };
const linkStub = { __esModule: true, default: (props) => ({ type: "a", props }) };
const imageStub = { __esModule: true, default: (props) => ({ type: "img", props }) };
const urlStub = { SUPABASE_URL: "https://stub.invalid", SUPABASE_ANON_KEY: "stub" };

// ---- switch and path rules ----
test("the blog switch is off and blog pages get noindex, follow", () => {
  assert.equal(scope.BLOG_LISTED, false);
  assert.deepEqual(scope.BLOG_PAGE_ROBOTS, NOINDEX);
});

test("isBlogPath matches only /blog and paths below /blog/", () => {
  for (const p of ["/blog", "/blog/", "/blog/a", "/blog/%ED%95%9C"]) assert.equal(scope.isBlogPath(p), true, p);
  for (const p of ["/", "", "/blogs", "/blogger", "/models/blog", "/models/blog-x", "/guides/blog", "/en/blog", "/BLOG"]) {
    assert.equal(scope.isBlogPath(p), false, p);
  }
});

test("inSearchScope drops blog URLs while unlisted; English handling is unchanged", () => {
  const base = "https://www.pmwiki.kr";
  for (const u of [`${base}/blog`, `${base}/blog/a`, "/blog", "/blog/a"]) {
    assert.equal(scope.inSearchScope(u), false, u);
    assert.equal(scope.inSearchScope(u, true), false, `${u}: the English switch must not list the blog`);
    assert.equal(scope.inSearchScope(u, false, true), true, `${u}: listed again by its own switch`);
  }
  for (const u of [base, `${base}/`, `${base}/models/blog-x`, `${base}/guides/x`, "/blogger"]) {
    assert.equal(scope.inSearchScope(u), true, u);
  }
  assert.equal(scope.inSearchScope(`${base}/en/models/a`), false);
  assert.equal(scope.inSearchScope(`${base}/en/models/a`, true), true);
  assert.equal(scope.inSearchScope(`${base}/en/models/a`, false, true), false, "the blog switch must not list English");
});

// ---- blog pages ----
test("blog list: noindex, follow while unlisted; its own canonical stays; no robots once listed", () => {
  const modules = (s) => ({
    "next/link": linkStub,
    "next/image": imageStub,
    "@/lib/supabase/server": { createClient: async () => assert.fail("metadata must not read data") },
    "@/lib/site": site,
    "@/lib/search-scope": s,
  });
  const { metadata } = compileTsx("app/(ko)/blog/page.tsx", modules(scope));
  assert.deepEqual(metadata.robots, NOINDEX);
  assert.equal(metadata.alternates.canonical, "https://www.pmwiki.kr/blog");
  assert.equal(metadata.openGraph.url, "https://www.pmwiki.kr/blog");
  const listed = compileTsx("app/(ko)/blog/page.tsx", modules(LISTED)).metadata;
  assert.equal("robots" in listed, false);
});

function postModules(row, s = scope) {
  const client = {
    from(table) {
      assert.equal(table, "blog_posts");
      const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: row, error: null }) };
      return q;
    },
  };
  return {
    "@/lib/supabase/url": urlStub,
    "@/lib/supabase/server": { createClient: async () => client },
    "next/navigation": { notFound: () => { throw new Error("NEXT_NOT_FOUND"); } },
    "@/components/blog/RelatedModels": { RelatedModels: () => null },
    "@supabase/supabase-js": { createClient: () => assert.fail("metadata must not use the static client") },
    "@/lib/seo": seo,
    "@/lib/site": site,
    "@/lib/locale-routing": localeRouting,
    "@/lib/search-scope": s,
  };
}
const params = (slug) => ({ params: Promise.resolve({ slug }) });

test("blog post: noindex, follow while unlisted; title, canonical and share data unchanged", async () => {
  const { generateMetadata } = compileTsx("app/(ko)/blog/[slug]/page.tsx", postModules({ title: "비교 글" }));
  const meta = await generateMetadata(params("a-post"));
  assert.deepEqual(meta.robots, NOINDEX);
  assert.equal(meta.title, "비교 글");
  assert.equal(meta.description, "비교 글");
  assert.equal(meta.alternates.canonical, "https://www.pmwiki.kr/blog/a-post");
  assert.equal(meta.openGraph.url, "https://www.pmwiki.kr/blog/a-post");

  const missing = await compileTsx("app/(ko)/blog/[slug]/page.tsx", postModules(null)).generateMetadata(params("nope"));
  assert.deepEqual(missing.robots, NOINDEX);

  const listed = await compileTsx("app/(ko)/blog/[slug]/page.tsx", postModules({ title: "비교 글" }, LISTED)).generateMetadata(params("a-post"));
  assert.equal("robots" in listed, false);
  assert.equal(listed.alternates.canonical, "https://www.pmwiki.kr/blog/a-post");
});

// ---- footer ----
function footerHrefs(pathname, s = scope) {
  const { SiteFooter } = compileTsx("components/layout/SiteFooter.tsx", {
    "next/link": linkStub,
    "next/navigation": { usePathname: () => pathname },
    "@/lib/locale": locale,
    "@/lib/ui-copy": uiCopy,
    "@/lib/search-scope": s,
  });
  return findAll(render(SiteFooter()), (n) => n.tag === "a").map(({ el }) => el.props.href);
}

test("footer: no blog link on Korean and English pages while unlisted; the other links stay", () => {
  for (const p of ["/", "/models/ninebot-max-g2", "/guides/used-electric-kickboard-checklist", "/blog", "/en", "/en/models/x"]) {
    const hrefs = footerHrefs(p);
    assert.equal(hrefs.includes("/blog"), false, p);
    for (const want of ["/privacy", "/terms"]) assert.ok(hrefs.includes(want), `${p}: ${want}`);
  }
  assert.ok(footerHrefs("/").includes("/about"));
  assert.ok(footerHrefs("/").includes("/models"));
  assert.ok(footerHrefs("/", LISTED).includes("/blog"), "the switch brings the link back");
});

// ---- RSS ----
const MODELS = [
  { slug: "ninebot-max-g2", model_name: "나인봇 맥스 G2", manufacturer: "Segway-Ninebot", updated_at: "2026-12-01T00:00:00+00:00" },
];
const POSTS = [{ slug: "a-post", title: "비교 글", created_at: "2026-02-21T00:00:00+00:00" }];

function rssModules(tables, s = scope, blogResult = { data: POSTS, error: null }) {
  return {
    "@supabase/supabase-js": {
      createClient: () => ({
        from(table) {
          tables.push(table);
          const q = {
            select: () => q,
            eq: () => q,
            order: () => q,
            limit: async () => (table === "pm_models" ? { data: MODELS, error: null } : blogResult),
          };
          return q;
        },
      }),
    },
    "@/lib/supabase/url": urlStub,
    "@/lib/rss-xml": rssXml,
    "@/lib/rss-items": rssItems,
    "@/lib/search-scope": s,
  };
}

test("RSS: blog posts are neither read nor listed while unlisted; models stay", async () => {
  const tables = [];
  const { GET } = compileTsx("app/rss.xml/route.ts", rssModules(tables));
  const xml = await (await GET()).text();
  assert.deepEqual(tables, ["pm_models"]);
  assert.doesNotMatch(xml, /\/blog\//);
  assert.match(xml, /\/models\/ninebot-max-g2/);
  assert.equal((xml.match(/<item>/g) || []).length, 1);
});

test("RSS: once listed, posts come back and a blog read error still throws", async () => {
  const tables = [];
  const on = compileTsx("app/rss.xml/route.ts", rssModules(tables, LISTED));
  const xml = await (await on.GET()).text();
  assert.deepEqual(tables, ["pm_models", "blog_posts"]);
  assert.match(xml, /\/blog\/a-post/);
  assert.equal((xml.match(/<item>/g) || []).length, 2);

  const broken = compileTsx("app/rss.xml/route.ts", rssModules([], LISTED, { data: null, error: { message: "down" } }));
  await assert.rejects(() => broken.GET(), /\[rss\] blog query failed: down/);
});

// ---- checklist guide safety copy ----
test("checklist guide: no instruction to open the battery cover or measure pack voltage", async () => {
  const md = read("content/guides/used-electric-kickboard-checklist.md");
  for (const bad of [/멀티미터/, /커버를 열어/, /전압 측정/, /팩 전압을 기록/, /간단 전압/]) assert.doesNotMatch(md, bad);
  assert.match(md, /그만큼 \*\*시승과 겉모습 점검\*\* 비중을 높이세요\./);
  assert.match(
    md,
    /^2\. 커버는 열지 말고 겉에서 \*\*데크 들뜸·부풀음·커버 틈·나사를 풀었던 흔적\*\*을 봅니다\. 열어 본 흔적이 있으면 이유를 물어보세요\.  $/m
  );
  assert.match(md, /^### ⑧ 잔량·충전 반응 메모 \(선택\)$/m);
  assert.match(
    md,
    /^계기판이나 앱의 잔량 표시, 충전기를 꽂았을 때 반응을 적어 두면 나중에 같은 모델을 비교할 때 도움이 됩니다\. 배터리 팩을 직접 열거나 전압을 재는 일은 하지 마세요\. 이상이 의심되면 제조사·공식 수리점에 맡기세요\.$/m
  );
  assert.match(md, /^updated: 2026-12-16$/m);

  const { markdownToHtml } = await import(srcUrl("lib/markdown.ts"));
  const html = markdownToHtml(md, { demoteH1: true });
  assert.match(html, /잔량·충전 반응 메모/);
  assert.match(html, /배터리 팩을 직접 열거나 전압을 재는 일은 하지 마세요/);
  assert.doesNotMatch(html, /멀티미터|커버를 열어/);
});
