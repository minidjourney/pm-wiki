// Model index pages — routes, metadata, links, sitemap (source checks on comment-stripped
// source, plus runtime checks of the pure helpers). Self-contained: no npm packages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SRC, registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";

registerAliases();
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const stripComments = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
const code = (rel) => stripComments(read(rel));
const count = (src, re) => (src.match(re) || []).length;

const PAGES = {
  koAll: "app/(ko)/models/page.tsx",
  enAll: "app/en/models/page.tsx",
  koCat: "app/(ko)/categories/[category]/page.tsx",
  enCat: "app/en/categories/[category]/page.tsx",
};

test("the four index pages exist and rebuild hourly like the sitemap", () => {
  for (const rel of Object.values(PAGES)) {
    assert.ok(existsSync(join(SRC, rel)), rel);
    assert.match(code(rel), /^export const revalidate = 3600;$/m, rel);
  }
  assert.match(code("app/sitemap.ts"), /^export const revalidate = 3600;$/m);
});

test("category pages only exist for the four categories (no database read for other values)", () => {
  for (const rel of [PAGES.koCat, PAGES.enCat]) {
    const src = code(rel);
    assert.match(src, /^export const dynamicParams = false;$/m, rel);
    assert.match(src, /export function generateStaticParams\(\) \{\s*return MODEL_CATEGORIES\.map\(\(category\) => \(\{ category \}\)\);/, rel);
    assert.equal(count(src, /if \(!isModelCategory\(category\)\) return notFound\(\);/g), 2, rel);
    assert.match(src, /loadModelIndex\(category\)/, rel);
  }
});

test("each page names itself as canonical and pairs KO/EN with hreflang", () => {
  const all = { ko: code(PAGES.koAll), en: code(PAGES.enAll) };
  assert.match(all.ko, /const PAGE_URL = `\$\{SITE_URL\}\/models`;/);
  assert.match(all.en, /const PAGE_URL = `\$\{SITE_URL\}\/en\/models`;/);
  for (const src of Object.values(all)) {
    assert.match(src, /alternates: \{ canonical: PAGE_URL, languages: hreflangLanguages\("\/models", "\/en\/models"\) \}/);
  }
  assert.match(code(PAGES.koCat), /url: `\$\{SITE_URL\}\/categories\/\$\{category\}`/);
  assert.match(code(PAGES.enCat), /url: `\$\{SITE_URL\}\/en\/categories\/\$\{category\}`/);
  for (const rel of [PAGES.koCat, PAGES.enCat]) {
    const src = code(rel);
    assert.match(src, /canonical: t\.url/, rel);
    assert.match(src, /hreflangLanguages\(`\/categories\/\$\{category\}`, `\/en\/categories\/\$\{category\}`\)/, rel);
  }
});

test("index pages inherit index,follow (only an empty category is noindex) and replace the root Korean twitter text", () => {
  for (const [name, rel] of Object.entries(PAGES)) {
    const src = code(rel);
    if (rel === PAGES.koCat || rel === PAGES.enCat) {
      assert.equal(count(src, /index:\s*false/g), 1, rel);
      assert.equal(count(src, /\.\.\.\(rows\.length === 0 \? \{ robots: \{ index: false, follow: true \} \} : \{\}\),/g), 1, rel);
      assert.equal(count(src, /robots\s*:/g), 1, rel);
      assert.equal(count(src, /const rows = await loadModelIndex\(category\);/g), 2, `${rel}: metadata and page read the (cached) index`);
      assert.match(src, /\{rows\.length === 0\s*\? `(아직 공개된 |No published )/, `${rel}: empty state replaces the intro`);
      assert.match(src, /\{rows\.length > 0 && <ModelIndexList groups=\{groups\}/, `${rel}: no list when empty`);
      assert.equal(count(src, /<ModelIndexList /g), 1, rel);
    } else {
      assert.doesNotMatch(src, /index:\s*false/, rel);
      assert.doesNotMatch(src, /robots\s*:/, `${rel}: robots is inherited from the layout (index, follow)`);
    }
    assert.match(src, /twitter: \{ card: "summary_large_image", title: [\w.]+, description: [\w.]+, images: \[DEFAULT_OG_IMAGE(_EN)?\.url\] \}/, rel);
    assert.match(src, name.startsWith("en") ? /images: \[DEFAULT_OG_IMAGE_EN\.url\]/ : /images: \[DEFAULT_OG_IMAGE\.url\]/, `${rel}: share image in the page language`);
    assert.match(src, name.startsWith("en") ? /locale: "en_US"/ : /locale: "ko_KR"/, rel);
  }
});

test("KO pages show the KO H1 text, EN pages the EN H1 text", () => {
  for (const rel of [PAGES.koAll, PAGES.koCat]) {
    // Rows pass through mergeBrandSpellings first (one heading per brand); it changes the brand
    // heading only, never the link text (tests/p11-hubs/hub-catalog.test.mjs holds that).
    assert.match(code(rel), /groupModelIndex\(merged\.rows, \(row\) => indexLinkText\(row, displayModelName\(row, "ko"\)\)\)/, rel);
    assert.match(code(rel), /const merged = mergeBrandSpellings\(rows(, hub)?\);/, rel);
  }
  for (const rel of [PAGES.enAll, PAGES.enCat]) {
    const src = code(rel);
    assert.match(src, /\(row\) => indexLinkTextEn\(row, displayModelNameWithoutBrand\(row, "en"\)\)/, rel);
    assert.match(src, /\{ locale: "en" \}/, rel);
    assert.match(src, /<ModelIndexList groups=\{groups\} locale="en"/, rel);
  }
});

test("model links are plain <a> (no next/link prefetch on a page with 1,000+ links)", () => {
  const src = code("components/models/ModelIndexList.tsx");
  assert.doesNotMatch(src, /next\/link/);
  assert.match(src, /href=\{modelPath\(model\.slug, locale\)\}/);
});

test("every next/link to an index page has prefetch={false}", () => {
  for (const rel of ["components/models/ModelIndexNav.tsx", "components/layout/SiteFooter.tsx"]) {
    const src = code(rel);
    const links = [...src.matchAll(/<Link\b[\s\S]*?>/g)].map((m) => m[0]).filter((t) => /\/(models|categories)/.test(t));
    assert.ok(links.length >= 2, `${rel}: index links found`);
    for (const tag of links) assert.match(tag, /prefetch=\{false\}/, `${rel}: ${tag}`);
  }
});

test("the reader fails loudly: published rows only, id order, no swallowed errors, no empty page", () => {
  const src = code("lib/model-index-query.ts");
  assert.equal(count(src, /\.eq\("status", "published"\)/g), 2);
  assert.equal(count(src, /if \(category\) query = query\.eq\("category", category\);/g), 1, "page query");
  assert.equal(count(src, /if \(only\) query = query\.eq\("category", only\);/g), 1, "count query");
  assert.match(src, /const fetchCount: IndexCountFetcher = \(\) => countPublished\(category\);/);
  assert.match(src, /\.select\(MODEL_INDEX_SELECT\)/);
  assert.match(src, /\.order\("id", \{ ascending: true \}\)/);
  assert.match(src, /if \(error\) throw new Error\(/);
  assert.match(src, /if \(rows\.length === 0 && \(!category \|\| \(await countPublished\(\)\) === 0\)\) \{\s*throw new Error\("\[model-index\] no published models"\);/);
  assert.doesNotMatch(src, /\bcatch\b/);
  assert.doesNotMatch(src, /\?\?\s*\[\]/);
  assert.doesNotMatch(src, /cookies|headers\(\)/);
  assert.doesNotMatch(code("lib/model-index-source.ts"), /cookies|headers\(\)/);
});

test("the sitemap lists the ten index pages", () => {
  const src = code("app/sitemap.ts");
  assert.match(src, /url: `\$\{baseUrl\}\/models`/);
  assert.match(src, /url: `\$\{baseUrl\}\/en\/models`/);
  assert.match(src, /\.\.\.MODEL_CATEGORIES\.flatMap\(\(category\) => \[/);
  assert.match(src, /url: `\$\{baseUrl\}\/categories\/\$\{category\}`/);
  assert.match(src, /url: `\$\{baseUrl\}\/en\/categories\/\$\{category\}`/);
});

test("the language switch maps the index pages to their pair", async () => {
  const { hasEnglishRoute } = await import(srcUrl("lib/locale-routing.ts"));
  for (const p of ["/models", "/models/ninebot-max-g2", "/categories/kickboard", "/guides", "/guides/x"]) {
    assert.equal(hasEnglishRoute(p), true, p);
  }
  for (const p of ["/blog", "/modelsx", "/categories", "/privacy", "/"]) assert.equal(hasEnglishRoute(p), false, p);
});

test("home pages, footer and model breadcrumbs link to the index pages", () => {
  assert.match(code("app/(ko)/page.tsx"), /<ModelIndexNav locale="ko"/);
  assert.match(code("app/en/page.tsx"), /<ModelIndexNav locale="en"/);
  const footer = code("components/layout/SiteFooter.tsx");
  assert.match(footer, /href=\{`\$\{indexPrefix\}\/models`\}/);
  assert.match(footer, /href=\{`\$\{indexPrefix\}\/categories\/\$\{category\}`\}/);
  // model breadcrumbs: see "model pages and JSON-LD take chip and breadcrumb from categoryCrumb …"
  assert.match(code("app/(ko)/models/[slug]/page.tsx"), /<a href=\{crumb\.path\}/);
  assert.match(code("app/en/models/[slug]/EnModelView.tsx"), /<a href=\{crumb\.path\}/);
});

test("footer categories match the index categories", async () => {
  const { MODEL_CATEGORIES } = await import(srcUrl("lib/model-index.ts"));
  const m = code("components/layout/SiteFooter.tsx").match(/const INDEX_CATEGORIES = \[([^\]]*)\] as const;/);
  assert.ok(m);
  assert.deepEqual(m[1].split(",").map((s) => s.trim().replace(/"/g, "")).filter(Boolean), [...MODEL_CATEGORIES]);
});

test("JSON-LD breadcrumb has the same three levels as the visible breadcrumb", () => {
  const src = code("components/models/JsonLd.tsx");
  assert.match(src, /\.\.\.\(crumb \? \[\{ name: crumb\.label, item: absoluteUrl\(crumb\.path\) \}\] : \[\]\),/);
  assert.match(src, /itemListElement: crumbs\.map\(\(crumb, i\) => \(\{/);
  assert.match(src, /position: i \+ 1,/);
  assert.doesNotMatch(src, /position: 2,/);
});

test("category crumb: label and link per language, nothing for unknown values or object keys", async () => {
  const { categoryCrumb } = await import(srcUrl("lib/model-breadcrumb.ts"));
  assert.deepEqual(categoryCrumb("kickboard", "ko"), { label: "전동킥보드", path: "/categories/kickboard" });
  assert.deepEqual(categoryCrumb("scooter", "ko"), { label: "전동스쿠터", path: "/categories/scooter" });
  assert.deepEqual(categoryCrumb("kickboard", "en"), { label: "E-Kickboard", path: "/en/categories/kickboard" });
  assert.deepEqual(categoryCrumb("unicycle", "en"), { label: "E-Unicycle", path: "/en/categories/unicycle" });
  for (const bad of ["all", "constructor", "toString", "__proto__", "Kickboard", " ebike", "", null, undefined, 3]) {
    assert.equal(categoryCrumb(bad, "ko"), null, String(bad));
    assert.equal(categoryCrumb(bad, "en"), null, String(bad));
  }
});

test("model pages and JSON-LD take chip and breadcrumb from categoryCrumb in their own language", () => {
  const ko = code("app/(ko)/models/[slug]/page.tsx");
  const en = code("app/en/models/[slug]/EnModelView.tsx");
  assert.match(ko, /const crumb = categoryCrumb\(model\.category, "ko"\);/);
  assert.match(en, /const crumb = categoryCrumb\(model\.category, "en"\);/);
  assert.match(code("components/models/JsonLd.tsx"), /const crumb = categoryCrumb\(model\.category, isEn \? "en" : "ko"\);/);
  for (const src of [ko, en]) {
    assert.equal(count(src, /\{crumb\?\.label \?\? model\.category\}/g), 1, "chip");
    assert.match(src, /<a href=\{crumb\.path\} className="hover:text-foreground">/);
    assert.doesNotMatch(src, /CATEGORY_LABELS?\[/);
  }
  assert.doesNotMatch(ko, /const CATEGORY_LABEL\b/);
});

test("JSON-LD text is written with < escaped (no </script> break-out), still valid JSON", () => {
  const src = code("components/models/JsonLd.tsx");
  assert.match(src, /const json = JSON\.stringify\(payload\)\.replace\(\/<\/g, "\\\\u003c"\);/);
  assert.match(src, /dangerouslySetInnerHTML=\{\{ __html: json \}\}/);
  assert.equal(count(src, /JSON\.stringify\(/g), 1);
  const payload = { name: "</script><script>alert(1)</script>", note: "a < b" };
  const json = JSON.stringify(payload).replace(/</g, "\\u003c");
  assert.ok(!json.includes("<"));
  assert.deepEqual(JSON.parse(json), payload);
});

test("language prefixes: EN index links carry /en, KO ones do not", () => {
  const list = code("components/models/ModelIndexList.tsx");
  assert.match(list, /const prefix = locale === "en" \? "\/en" : "";/);
  assert.match(list, /href=\{`\$\{prefix\}\/categories\/\$\{group\.category\}`\}/);
  assert.match(code("components/models/ModelIndexNav.tsx"), /const prefix = locale === "en" \? "\/en" : "";/);
  assert.match(code("components/layout/SiteFooter.tsx"), /const indexPrefix = locale === "en" \? "\/en" : "";/);
  for (const rel of [PAGES.enAll, PAGES.enCat]) assert.doesNotMatch(code(rel), /href=\{?["`]\/(models|categories)/, rel);
  assert.match(code(PAGES.enCat), /href=\{`\/en\/categories\/\$\{other\}`\}/);
  assert.match(code(PAGES.enCat), /href="\/en\/models"/);
  for (const rel of [PAGES.koAll, PAGES.koCat]) assert.doesNotMatch(code(rel), /href=\{?["`]\/en/, rel);
});

test("openGraph url and site name match the page and its language", () => {
  for (const rel of [PAGES.koAll, PAGES.enAll]) assert.match(code(rel), /openGraph: \{[^}]*url: PAGE_URL,[^}]*\}/, rel);
  for (const rel of [PAGES.koCat, PAGES.enCat]) assert.match(code(rel), /openGraph: \{[^}]*url: t\.url,[^}]*\}/, rel);
  for (const rel of [PAGES.koAll, PAGES.koCat]) assert.match(code(rel), /siteName: "퍼모위키"/, rel);
  for (const rel of [PAGES.enAll, PAGES.enCat]) {
    assert.match(code(rel), /siteName: "Pumo Wiki"/, rel);
    assert.doesNotMatch(code(rel), /[\u3131-\u318e\uac00-\ud7a3]/, `${rel}: no Korean text on an EN page`);
  }
});

test("no category-page link for the 'other' group; no index links in the Japanese footer", () => {
  assert.match(code("components/models/ModelIndexList.tsx"), /\{group\.category !== "other" && \(/);
  assert.match(code("components/layout/SiteFooter.tsx"), /\{locale !== "ja" && \(/);
});

test("EN hub title fits a search result line (60 characters with ' | Pumo Wiki') and names the types", () => {
  const m = code(PAGES.enAll).match(/const TITLE = "([^"]+)";/);
  assert.ok(m, "TITLE");
  assert.ok((m[1] + " | Pumo Wiki").length <= 60, m[1]);
  for (const word of ["e-kickboard", "e-bike", "e-scooter", "unicycle"]) assert.ok(m[1].toLowerCase().includes(word), word);
});

test("EN JSON-LD names the brand the EN page shows; KO keeps the stored name", () => {
  const src = code("components/models/JsonLd.tsx");
  assert.match(src, /const mfr = isEn \? displayManufacturer\(model\.manufacturer, "en"\) \|\| String\(model\.manufacturer \?\? ""\) : model\.manufacturer;/);
  assert.equal(count(src, /model\.manufacturer/g), 3, "only inside the mfr definition");
  assert.match(src, /const modelTitle = modelVariantTitle\(model, isEn \? "en" : "ko"\);/);
  assert.match(src, /name: modelSearchTitle\(model, isEn \? "en" : "ko"\)/);
  assert.match(src, /"@type": "Product",\s*"@id": productId,\s*name: modelTitle,/);
  assert.doesNotMatch(src, /`\$\{mfr\} \$\{model\.model_name\}/, "brand must not be glued in front of a name that may already carry it");
  assert.match(src, /"@type": "Brand",\s*name: mfr,/);
});

test("EN model page title and brand line use the EN brand rules", () => {
  assert.match(code("app/en/models/[slug]/page.tsx"), /const title = modelSearchTitle\(modelForMeta, "en"\);/);
  assert.match(code("app/en/models/[slug]/EnModelView.tsx"), /<p className="text-sm font-medium text-muted-foreground">\{displayManufacturer\(model\.manufacturer, "en"\)\}<\/p>/);
});

test("every JSON-LD script escapes <", () => {
  assert.match(code("components/guides/GuideJsonLd.tsx"), /const json = JSON\.stringify\(payload\)\.replace\(\/<\/g, "\\\\u003c"\);/);
  assert.match(code("components/layout/SiteDocument.tsx"), /JSON\.stringify\(organizationJsonLd\)\.replace\(\/<\/g, "\\\\u003c"\)/);
});
