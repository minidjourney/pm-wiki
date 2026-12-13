// Small fixes bundled after the Korea-first release:
//  1) language switcher links are plain anchors (no client prefetch of the other language),
//  2) in-page links in guide markdown resolve to real heading ids,
//  3) Korean / English not-found screens exist inside their own layouts,
//  4) the listings heading does not carry a second magnifier (the component already draws one).
// Run: node --test tests/*/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { registerAliases, srcUrl, SRC } from "../p3-rss/helpers/env.mjs";

registerAliases();

const read = (rel) => fs.readFileSync(path.join(SRC, rel), "utf8");
/** Source without comments (keeps `//` inside URLs). */
const code = (rel) =>
  read(rel)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");

// ---- 1) language switcher ----
// With next/link the router fetched the other language's first screen ahead of the click, while the
// OLD saved choice was still in the cookie; the middleware answered that fetch with a redirect back,
// and the click then replayed it — the screen did not change. A plain anchor makes the browser ask
// only after the click handler has stored the new choice. (Browser flows are checked on a real build.)
test("language switcher: plain anchors, no router link and no prefetch", () => {
  const src = code("components/layout/LanguageSwitcher.tsx");
  assert.doesNotMatch(src, /from\s+["']next\/link["']/);
  assert.doesNotMatch(src, /<Link\b/);
  assert.doesNotMatch(src, /\bprefetch\b/);
  const fn = src.match(/function LocaleLink\([\s\S]*?\n\}\n/);
  assert.ok(fn, "LocaleLink not found");
  const body = fn[0];
  assert.equal((body.match(/<a\b/g) || []).length, 1);
  assert.match(body, /<a\s[^>]*\bhref=\{href\}/s);
  assert.match(body, /\bhrefLang=\{code\}/);
  assert.match(body, /\bonClick=\{\(\)\s*=>\s*setLocaleCookie\(code\)\}/);
  // Which mouse buttons store the choice is checked on the rendered links (rendered.test.mjs).
  assert.match(body, /\bonAuxClick=\{/);
  // The handler must not cancel the browser's own navigation.
  assert.doesNotMatch(body, /preventDefault|router\.|useRouter/);
  // Every switcher variant still goes through the one component.
  assert.equal((src.match(/<LocaleLink\b/g) || []).length, 3);
  assert.equal((src.match(/<a\b/g) || []).length, 1);
});

test("language switcher targets: each language's own address for the same page", async () => {
  const { hrefForLocale, withSearchParams } = await import(srcUrl("lib/locale.ts"));
  const q = (s) => new URLSearchParams(s);
  assert.equal(hrefForLocale("en", "/"), "/en");
  assert.equal(hrefForLocale("ko", "/en"), "/");
  assert.equal(hrefForLocale("ko", "/en/models/ninebot-max-g2"), "/models/ninebot-max-g2");
  assert.equal(hrefForLocale("en", "/models/ninebot-max-g2"), "/en/models/ninebot-max-g2");
  assert.equal(withSearchParams(hrefForLocale("en", "/"), q("category=ebike")), "/en?category=ebike");
});

// ---- 2) guide markdown anchors ----
test("every in-page link in the guide markdown points at a heading that exists", async () => {
  const { markdownToHtml } = await import(srcUrl("lib/markdown.ts"));
  const dir = path.join(SRC, "content/guides");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md"));
  assert.ok(files.length >= 1);
  let links = 0;
  for (const file of files) {
    const html = markdownToHtml(fs.readFileSync(path.join(dir, file), "utf8"), { demoteH1: true });
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    const hrefs = [...html.matchAll(/<a href="#([^"]*)"/g)].map((m) => m[1]);
    for (const h of hrefs) {
      links += 1;
      let id = h;
      try {
        id = decodeURIComponent(h);
      } catch {
        /* keep raw */
      }
      assert.ok(ids.has(id), `${file}: #${id} has no matching heading id`);
    }
    // The body's own table of contents lists the numbered sections.
    if (file === "used-electric-kickboard-checklist.md") assert.ok(hrefs.length >= 8, `${file}: ${hrefs.length} in-page links`);
  }
  assert.ok(links >= 8);
});

// ---- 3) not-found screens ----
const NOT_FOUND = [
  { rel: "app/(ko)/not-found.tsx", home: "/", models: "/models", guides: "/guides", hangul: true },
  { rel: "app/en/not-found.tsx", home: "/en", models: "/en/models", guides: "/en/guides", hangul: false },
];

test("not-found screens: one heading, links back into the same language, nothing that changes search rules", () => {
  for (const nf of NOT_FOUND) {
    const src = code(nf.rel);
    assert.match(src, /export default function \w+\(\)/, nf.rel);
    assert.equal((src.match(/<h1\b/g) || []).length, 1, nf.rel);
    assert.match(src, /<main\b/, nf.rel);
    // Both JSX attributes (href="…") and the category list entries (href: "…").
    const hrefs = [...src.matchAll(/\bhref(?:=|:\s*)"([^"]+)"/g)].map((m) => m[1]);
    assert.ok(hrefs.length >= 7, `${nf.rel}: ${hrefs.length} links`);
    for (const want of [nf.home, nf.models, nf.guides]) assert.ok(hrefs.includes(want), `${nf.rel}: missing link ${want}`);
    const prefix = nf.hangul ? "" : "/en";
    for (const c of ["kickboard", "ebike", "scooter", "unicycle"]) assert.ok(hrefs.includes(`${prefix}/categories/${c}`), `${nf.rel}: ${c}`);
    // Every link is an <a>; nothing renders through a router component.
    assert.doesNotMatch(src, /<Link\b/, nf.rel);
    for (const h of hrefs) {
      assert.ok(h.startsWith("/"), `${nf.rel}: ${h}`);
      assert.equal(h === "/en" || h.startsWith("/en/"), !nf.hangul, `${nf.rel}: ${h} is in the other language`);
    }
    // Server component with static links only: no data reads, no client router prefetching,
    // and no metadata of its own (the framework marks error documents noindex by itself).
    assert.doesNotMatch(src, /["']use client["']/, nf.rel);
    assert.doesNotMatch(src, /next\/link|supabase|fetch\(|\bmetadata\b|generateMetadata|\brobots\b|canonical/, nf.rel);
    assert.equal(/[가-힣]/.test(src), nf.hangul, `${nf.rel}: wrong language`);
  }
});

test("no catch-all route was added: unknown addresses must stay a static 404 (no function run per probe)", () => {
  const walk = (dir) =>
    fs.readdirSync(path.join(SRC, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? [`${dir}/${e.name}`, ...walk(`${dir}/${e.name}`)] : []));
  for (const d of walk("app")) assert.doesNotMatch(d, /\[\.\.\.|\[\[\.\.\./, d);
});

// ---- 4) listings heading ----
test("the listings heading has no emoji of its own (the section already draws a search icon)", async () => {
  const { uiCopy } = await import(srcUrl("lib/ui-copy.ts"));
  const HEADINGS = { ko: "실시간 중고 매물 찾아보기", en: "Find used listings", ja: "中古出品を探す" };
  for (const locale of ["ko", "en", "ja"]) {
    const text = uiCopy(locale).findListings;
    assert.equal(text, HEADINGS[locale], locale);
    assert.doesNotMatch(text, /\p{Extended_Pictographic}/u, `${locale}: ${text}`);
  }
  assert.match(code("components/models/UsedMarketSearch.tsx"), /<Search\b/);
});
