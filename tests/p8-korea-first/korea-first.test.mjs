// Korea-first search scope: English pages stay reachable but are kept out of search
// (noindex, no sitemap entry, no KO/EN hreflang pair), the first screen no longer switches
// language automatically, and model pages are rebuilt at most once a day.
// Self-contained: no npm packages. Source checks run on comment-stripped source.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { SRC, registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";

registerAliases();
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const stripComments = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
const code = (rel) => stripComments(read(rel));
const walk = (rel) =>
  readdirSync(join(SRC, rel)).flatMap((name) => {
    const child = `${rel}/${name}`;
    return statSync(join(SRC, child)).isDirectory() ? walk(child) : [child];
  });

const scope = () => import(srcUrl("lib/search-scope.ts"));

test("the two switches are off: English search and automatic language redirect", async () => {
  const s = await scope();
  assert.equal(s.ENGLISH_SEARCH_ENABLED, false);
  assert.equal(s.AUTO_LOCALE_REDIRECT_ENABLED, false);
  assert.deepEqual(s.ENGLISH_PAGE_ROBOTS, { index: false, follow: true });
});

test("isEnglishPath matches only the English home and paths below /en/", async () => {
  const { isEnglishPath } = await scope();
  for (const p of ["/en", "/en/", "/en/models/a", "/en/guides", "/en/categories/ebike"]) {
    assert.equal(isEnglishPath(p), true, p);
  }
  for (const p of ["/", "", "/models/a", "/models/en", "/models/en-route-x", "/english", "/enx/models/a", "/guides/en/x", "/EN"]) {
    assert.equal(isEnglishPath(p), false, p);
  }
});

test("inSearchScope drops English URLs only while English search is off", async () => {
  const { inSearchScope } = await scope();
  const base = "https://www.pmwiki.kr";
  for (const u of [`${base}/en`, `${base}/en/models/a`, `${base}/en/about`, `${base}/en/models/a%20b`]) {
    assert.equal(inSearchScope(u), false, u);
    assert.equal(inSearchScope(u, true), true, u);
  }
  for (const u of [base, `${base}/`, `${base}/models/a`, `${base}/models/en-b`, `${base}/english`, `${base}/guides/x`]) {
    assert.equal(inSearchScope(u), true, u);
    assert.equal(inSearchScope(u, true), true, u);
  }
  // A value that is not an absolute URL is never treated as in scope by accident.
  assert.equal(inSearchScope("/en/models/a"), false);
  assert.equal(inSearchScope("/models/a"), true);
  assert.equal(inSearchScope("not a url"), true);
});

test("hreflangLanguages returns no pair while English search is off, and the old trio when on", async () => {
  const { hreflangLanguages } = await import(srcUrl("lib/locale.ts"));
  assert.equal(hreflangLanguages("/models/a", "/en/models/a"), undefined);
  assert.equal(hreflangLanguages("/", "/en"), undefined);
  assert.deepEqual(hreflangLanguages("/models/a", "/en/models/a", true), {
    ko: "https://www.pmwiki.kr/models/a",
    en: "https://www.pmwiki.kr/en/models/a",
    "x-default": "https://www.pmwiki.kr/models/a",
  });
  assert.deepEqual(hreflangLanguages("/", "/en", true), {
    ko: "https://www.pmwiki.kr",
    en: "https://www.pmwiki.kr/en",
    "x-default": "https://www.pmwiki.kr",
  });
});

test("every page still builds its language pair through hreflangLanguages (one switch controls all)", () => {
  const pages = [...walk("app/(ko)"), ...walk("app/en")].filter((f) => f.endsWith("page.tsx"));
  let users = 0;
  for (const rel of pages) {
    const src = code(rel);
    // No page writes a literal languages map that would bypass the switch.
    assert.doesNotMatch(src, /languages:\s*\{/, rel);
    if (/languages:/.test(src)) {
      users += 1;
      assert.match(src, /languages:\s*hreflangLanguages\(/, rel);
    }
  }
  assert.ok(users >= 12, `expected the paired pages to use the helper, got ${users}`);
});

test("the sitemap passes its final list through the search-scope filter", async () => {
  const src = code("app/sitemap.ts");
  assert.match(src, /import \{ inSearchScope \} from "@\/lib\/search-scope";/);
  assert.match(
    src,
    /return \[\.\.\.staticUrls, \.\.\.brands, \.\.\.modelSitemapEntries\(baseUrl, models\)\]\.filter\(\(entry\) => inSearchScope\(entry\.url\)\);/
  );
  // Only one return of entries: nothing leaves the function unfiltered.
  assert.equal((src.match(/\breturn \[/g) || []).length, 1);

  const { modelSitemapEntries } = await import(srcUrl("lib/published-models.ts"));
  const { inSearchScope } = await scope();
  const rows = [
    { id: "1", slug: "en-route-x", updated_at: "2026-12-01T00:00:00+00:00" },
    { id: "2", slug: "ninebot max", updated_at: null },
  ];
  const all = modelSitemapEntries("https://www.pmwiki.kr", rows);
  assert.equal(all.length, 4);
  const kept = all.filter((e) => inSearchScope(e.url)).map((e) => e.url);
  assert.deepEqual(kept, ["https://www.pmwiki.kr/models/en-route-x", "https://www.pmwiki.kr/models/ninebot%20max"]);
});

test("English layout and English home carry the switch-controlled robots; nothing else does", () => {
  assert.match(code("app/en/layout.tsx"), /import \{ ENGLISH_PAGE_ROBOTS \} from "@\/lib\/search-scope";/);
  assert.match(code("app/en/layout.tsx"), /\.\.\.\(ENGLISH_PAGE_ROBOTS \? \{ robots: ENGLISH_PAGE_ROBOTS \} : \{\}\),/);
  assert.match(code("app/en/page.tsx"), /robots: ENGLISH_PAGE_ROBOTS \?\? \{ index: true, follow: true \},/);
  // The English home no longer hardcodes a positive robots that would override the layout.
  assert.doesNotMatch(code("app/en/page.tsx"), /^\s*robots: \{ index: true, follow: true \},$/m);

  // Regression guard: Korean pages and shared components never read the English robots value,
  // so the switch cannot noindex the Korean site.
  const others = [...walk("app/(ko)"), ...walk("app/ja"), ...walk("components"), "app/sitemap.ts", "app/robots.ts"]
    .filter((f) => /\.(ts|tsx)$/.test(f));
  for (const rel of others) assert.doesNotMatch(code(rel), /ENGLISH_PAGE_ROBOTS/, rel);
  assert.doesNotMatch(code("components/layout/SiteDocument.tsx"), /robots/);
  assert.doesNotMatch(code("app/(ko)/layout.tsx"), /robots/);
});

test("no normal English page sets its own robots, so the layout value reaches all of them", () => {
  const allowed = {
    "app/en/page.tsx": 1, // switch-controlled, checked above
    "app/en/compare/page.tsx": 1, // always noindex
    "app/en/models/[slug]/page.tsx": 1, // missing-model branch only
    "app/en/categories/[category]/page.tsx": 1, // empty-category branch only
  };
  for (const rel of walk("app/en").filter((f) => f.endsWith("page.tsx"))) {
    const n = (code(rel).match(/\brobots:/g) || []).length;
    assert.equal(n, allowed[rel] ?? 0, rel);
  }
});

test("middleware: a saved choice still wins, but without one nothing is redirected", () => {
  const src = code("middleware.ts");
  assert.match(src, /import \{ AUTO_LOCALE_REDIRECT_ENABLED \} from "@\/lib\/search-scope";/);
  const fn = src.match(/function resolvePreferredLocale\([\s\S]*?\n\}/);
  assert.ok(fn, "resolvePreferredLocale not found");
  const body = fn[0];
  const iCookie = body.indexOf('if (raw === "ko" || raw === "en") return raw;');
  const iOff = body.indexOf('if (!AUTO_LOCALE_REDIRECT_ENABLED) return "skip";');
  const iAuto = body.indexOf("detectPreferredAutoLocale(");
  assert.ok(iCookie >= 0 && iOff > iCookie && iAuto > iOff, "order: cookie → switch → automatic detection");
});

test("model pages rebuild at most once a day; lists, sitemap and feed stay hourly", () => {
  for (const rel of ["app/(ko)/models/[slug]/page.tsx", "app/en/models/[slug]/page.tsx"]) {
    assert.match(code(rel), /^export const revalidate = 86400;$/m, rel);
    assert.equal((code(rel).match(/^export const revalidate\b/gm) || []).length, 1, rel);
  }
  for (const rel of [
    "app/(ko)/page.tsx",
    "app/(ko)/models/page.tsx",
    "app/(ko)/categories/[category]/page.tsx",
    "app/sitemap.ts",
    "app/rss.xml/route.ts",
  ]) {
    assert.match(code(rel), /^export const revalidate = 3600;$/m, rel);
  }
});

// ---- Effective values (review round 1: source patterns and counts alone let three one-line
// regressions through — a noindex added to the Korean home, its canonical set to undefined, and
// a computed-key robots override on an English page). ----
import vm from "node:vm";

/** Evaluate the object literal of `export const metadata: Metadata = {...};` with real helpers. */
async function staticMetadata(rel, extra = {}) {
  const m = read(rel).match(/export const metadata: Metadata = (\{[\s\S]*?\n\});/);
  assert.ok(m, `${rel}: static metadata literal not found`);
  const site = await import(srcUrl("lib/site.ts"));
  const { hreflangLanguages } = await import(srcUrl("lib/locale.ts"));
  const { ENGLISH_PAGE_ROBOTS } = await scope();
  const context = { ...site, hreflangLanguages, ENGLISH_PAGE_ROBOTS, ...extra };
  return JSON.parse(JSON.stringify(vm.runInNewContext(`(${m[1]})`, context)));
}

test("Korean home metadata: no robots, its own canonical, no language pair", async () => {
  const meta = await staticMetadata("app/(ko)/page.tsx");
  assert.equal("robots" in meta, false);
  assert.deepEqual(meta.alternates, { canonical: "https://www.pmwiki.kr" });
  assert.equal(meta.openGraph.url, "https://www.pmwiki.kr");
  assert.ok(meta.openGraph.images.length === 1 && meta.twitter.images.length === 1);
});

test("English home and English layout metadata end up noindex, follow; canonical stays on the home", async () => {
  const home = await staticMetadata("app/en/page.tsx");
  assert.deepEqual(home.robots, { index: false, follow: true });
  assert.deepEqual(home.alternates, { canonical: "https://www.pmwiki.kr/en" });
  const layout = await staticMetadata("app/en/layout.tsx", { siteMetadata: { applicationName: "stub" } });
  assert.deepEqual(layout.robots, { index: false, follow: true });
  // The shared English layout names no address of its own (a not-found page must not inherit one).
  assert.equal("alternates" in layout, false);
  assert.equal(layout.applicationName, "stub");
});

test("the word `robots` appears only where a page is meant to be kept out of search", () => {
  const word = (rel) => (code(rel).match(/\brobots\b/g) || []).length;
  const expected = {
    // Korean: the four known noindex cases, plus the switch-controlled blog (BLOG_LISTED).
    "app/(ko)/models/[slug]/page.tsx": 1, // missing model
    "app/(ko)/blog/page.tsx": 1, // blog list while unlisted
    "app/(ko)/blog/[slug]/page.tsx": 2, // missing post + post while unlisted
    "app/(ko)/categories/[category]/page.tsx": 1, // empty category
    "app/(ko)/brands/[brand]/page.tsx": 2, // unknown brand + brand below INDEXABLE_BRAND_MIN models
    "app/(ko)/compare/page.tsx": 1, // per-visitor comparison
    // English: the layout, the home (switch-controlled) and the same error/utility cases.
    "app/en/layout.tsx": 1,
    "app/en/page.tsx": 1,
    "app/en/models/[slug]/page.tsx": 1,
    "app/en/categories/[category]/page.tsx": 1,
    "app/en/compare/page.tsx": 1,
    "app/ja/page.tsx": 1,
  };
  const files = [...walk("app/(ko)"), ...walk("app/en"), ...walk("app/ja"), "components/layout/SiteDocument.tsx"]
    .filter((f) => /\.(ts|tsx)$/.test(f));
  for (const rel of files) assert.equal(word(rel), expected[rel] ?? 0, rel);
});

test("no Korean page blanks its canonical, and every indexable Korean page declares one", () => {
  const pages = walk("app/(ko)").filter((f) => f.endsWith("page.tsx"));
  let withCanonical = 0;
  for (const rel of pages) {
    const src = code(rel);
    assert.doesNotMatch(src, /canonical:\s*(undefined|null|void 0|""|''|``)/, rel);
    if (rel === "app/(ko)/compare/page.tsx") continue; // noindex utility page, alternates: null
    assert.match(src, /canonical:\s*[A-Za-z`]/, rel);
    withCanonical += 1;
  }
  assert.equal(withCanonical, pages.length - 1);
});
