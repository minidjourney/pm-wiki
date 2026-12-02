// round14 1단계(검색엔진용 내부 정리) 고정 시험. 대상: PMWIKI_SRC (없으면 저장소 루트).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { SRC, registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";

registerAliases();
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const code = (rel) => stripComments(read(rel));
const count = (src, re) => (src.match(re) || []).length;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(relative(SRC, p));
  }
  return out;
}
const APP_FILES = walk(join(SRC, "app"));

test("no route-level loading.tsx: page text is in <main> of the HTML, not in a hidden streamed block", () => {
  const loading = APP_FILES.filter((f) => /(^|\/)loading\.(t|j)sx?$/.test(f));
  assert.deepEqual(loading, []);
});

test("home title names the site (the layout template does not reach the same-segment page)", () => {
  const src = code("app/(ko)/page.tsx");
  assert.match(src, /title: \{ absolute: "전동킥보드·전기자전거·전동휠 중고 시세·스펙 \| 퍼모위키" \},/);
  const t = src.match(/absolute: "([^"]+)"/)[1];
  assert.ok(t.length <= 40, `home title length ${t.length}`);
});

test("share images: absolute https URLs, 1200x630, files exist in public/", async () => {
  const site = await import(srcUrl("lib/site.ts"));
  for (const [img, file] of [[site.DEFAULT_OG_IMAGE, "public/og-default.png"], [site.DEFAULT_OG_IMAGE_EN, "public/og-default-en.png"]]) {
    assert.equal(img.url, `${site.SITE_URL}/${file.slice("public/".length)}`);
    assert.equal(img.width, 1200);
    assert.equal(img.height, 630);
    assert.ok(img.alt && img.alt.length > 5);
    assert.ok(existsSync(join(SRC, file)), file);
    const buf = readFileSync(join(SRC, file));
    assert.equal(buf.readUInt32BE(16), 1200, `${file} width`);
    assert.equal(buf.readUInt32BE(20), 630, `${file} height`);
  }
  assert.doesNotMatch(site.DEFAULT_OG_IMAGE_EN.alt, /[\uac00-\ud7a3]/, "EN alt text has no Korean");
});

test("every metadata openGraph/twitter object lists an image (a page object replaces the layout's)", () => {
  const files = [...APP_FILES.filter((f) => /\.(tsx|ts)$/.test(f)), "components/layout/SiteDocument.tsx"];
  let checked = 0;
  for (const rel of files) {
    const src = code(rel);
    for (const key of ["openGraph", "twitter"]) {
      const re = new RegExp(`${key}: \\{`, "g");
      let m;
      while ((m = re.exec(src))) {
        // the object literal up to its matching closing brace
        let depth = 0, i = m.index + m[0].length - 1, end = -1;
        for (; i < src.length; i += 1) {
          if (src[i] === "{") depth += 1;
          else if (src[i] === "}") { depth -= 1; if (depth === 0) { end = i; break; } }
        }
        const obj = src.slice(m.index, end + 1);
        assert.match(obj, /\bimages\s*[:,]/, `${rel}: ${key} without images`); // "images: x" or shorthand "images,"
        // never an empty list: either the default image or the model photo with the default as fallback
        assert.doesNotMatch(obj, /images:\s*\[\s*\]/, `${rel}: ${key} has an empty images list`);
        if (/images:\s*\[/.test(obj)) assert.match(obj, /images:\s*\[(DEFAULT_OG_IMAGE(_EN)?(\.url)?|data\.image_url)\]/, `${rel}: ${key} images value`);
        else assert.match(src, /const images = data\.image_url \? \[\{ url: data\.image_url \}\] : \[DEFAULT_OG_IMAGE(_EN)?\];/, `${rel}: shorthand images source`);
        const en = rel.startsWith("app/en/");
        if (en) assert.doesNotMatch(obj, /DEFAULT_OG_IMAGE(?!_EN)/, `${rel}: EN page uses the Korean share image`);
        else if (rel.startsWith("app/(ko)/")) assert.doesNotMatch(obj, /DEFAULT_OG_IMAGE_EN/, `${rel}: KO page uses the EN share image`);
        checked += 1;
      }
    }
  }
  assert.ok(checked >= 26, `checked ${checked} objects`);
});

test("model pages keep their own photo first and fall back to the default share image", () => {
  assert.match(code("app/(ko)/models/[slug]/page.tsx"), /const images = data\.image_url \? \[\{ url: data\.image_url \}\] : \[DEFAULT_OG_IMAGE\];/);
  assert.match(code("app/(ko)/models/[slug]/page.tsx"), /images: data\.image_url \? \[data\.image_url\] : \[DEFAULT_OG_IMAGE\.url\],/);
  assert.match(code("app/en/models/[slug]/page.tsx"), /const images = data\.image_url \? \[\{ url: data\.image_url \}\] : \[DEFAULT_OG_IMAGE_EN\];/);
  assert.match(code("app/en/models/[slug]/page.tsx"), /images: data\.image_url \? \[data\.image_url\] : \[DEFAULT_OG_IMAGE_EN\.url\],/);
});

test("/index is the home page: language links map it to /, and the URL redirects permanently", async () => {
  const { stripLocalePrefix, hrefForLocale } = await import(srcUrl("lib/locale.ts"));
  assert.equal(stripLocalePrefix("/index"), "/");
  assert.equal(stripLocalePrefix("/en/index"), "/");
  assert.equal(hrefForLocale("ko", "/index"), "/");
  assert.equal(hrefForLocale("en", "/index"), "/en");
  // unchanged paths
  assert.equal(stripLocalePrefix("/"), "/");
  assert.equal(stripLocalePrefix("/en"), "/");
  assert.equal(stripLocalePrefix("/en/models/a"), "/models/a");
  assert.equal(stripLocalePrefix("/models/index-x"), "/models/index-x");
  assert.equal(stripLocalePrefix("/indexes"), "/indexes");
  assert.equal(hrefForLocale("ko", "/en/models/a"), "/models/a");
  const cfg = code("next.config.ts");
  assert.match(cfg, /\{ source: "\/index", destination: "\/", permanent: true \}/);
  assert.match(cfg, /\{ source: "\/en\/index", destination: "\/en", permanent: true \}/);
});

test("model JSON-LD: no second Organization/WebSite, no sales claims, brand once in names", () => {
  const src = code("components/models/JsonLd.tsx");
  assert.doesNotMatch(src, /"@type": "(Organization|WebSite)"/);
  assert.match(src, /isPartOf: \{ "@id": websiteId \}/);
  // the referenced node must exist on the page: same @id string as the layout's WebSite
  assert.match(src, /const websiteId = `\$\{SITE_URL\}\/#website`;/);
  assert.match(code("components/layout/SiteDocument.tsx"), /"@type": "WebSite",\s*"@id": `\$\{SITE_URL\}\/#website`,/);
  assert.match(code("components/layout/SiteDocument.tsx"), /inLanguage: \["ko-KR", "en-US"\],/);
  assert.doesNotMatch(src, /offers|AggregateOffer|InStock|seller|priceValidUntil/);
  const layout = code("components/layout/SiteDocument.tsx");
  assert.equal(count(layout, /"@type": "Organization"/g), 1);
  assert.equal(count(layout, /"@type": "WebSite"/g), 1);
  assert.equal(count(layout, /alternateName: "Pumo Wiki"/g), 2);
});

test("brandedModelTitle names the brand once (the rule the JSON-LD now uses)", async () => {
  const { brandedModelTitle } = await import(srcUrl("lib/locale.ts"));
  assert.equal(brandedModelTitle({ model_name: "킹송 S16 Pro 84V (17.6Ah)", manufacturer: "킹송" }, "ko"), "킹송 S16 Pro 84V (17.6Ah)");
  assert.equal(brandedModelTitle({ model_name: "듀얼트론 스톰 LTD 84V (45Ah)", manufacturer: "미니모터스" }, "ko"), "미니모터스 듀얼트론 스톰 LTD 84V (45Ah)");
  assert.equal(brandedModelTitle({ model_name: "나인봇 맥스 G2", manufacturer: "세그웨이 나인봇" }, "ko"), "세그웨이 나인봇 맥스 G2");
});

test("RSS: content:encoded body with escaped values, CDATA cannot be closed early, namespace declared", async () => {
  const { buildRssXml, cdataSafe } = await import(srcUrl("lib/rss-xml.ts"));
  const { modelRssItem, modelRssContentHtml, RSS_MODEL_SELECT } = await import(srcUrl("lib/rss-items.ts"));
  assert.equal(cdataSafe("a]]>b"), "a]]]]><![CDATA[>b");
  // the writer itself must use cdataSafe: raw "]]>" in a body must still give well-formed XML
  const rawXml = buildRssXml(
    { title: "t", link: "https://www.pmwiki.kr/", description: "d", language: "ko", selfLink: "https://www.pmwiki.kr/rss.xml" },
    [{ title: "x", link: "https://www.pmwiki.kr/models/x", description: "x", date: null, contentHtml: "A ]]> B" }],
    new Date("2026-12-01T00:00:00Z")
  );
  assert.match(rawXml, /<content:encoded><!\[CDATA\[A \]\]\]\]><!\[CDATA\[> B\]\]><\/content:encoded>/);
  const row = {
    slug: "kingsong-s16-pro-84v-17-6ah", model_name: "킹송 S16 Pro 84V (17.6Ah)", manufacturer: "킹송",
    one_line_summary: "16인치급 <외발휠> & ]]> 시험", used_price_min: 1400000, used_price_max: 2100000,
    range_official: 120, weight: 33, max_speed: 60, motor_power_rated: 3000, motor_power_peak: null,
    battery_wh: 1500, nominal_voltage: 84, battery_capacity: 17.6, tire_size: 16, updated_at: "2026-11-30T00:00:00Z",
  };
  const item = modelRssItem(row);
  assert.equal(item.title, "킹송 S16 Pro 84V (17.6Ah) 중고가·스펙·고질병");
  const html = item.contentHtml;
  assert.match(html, /<p>16인치급 &lt;외발휠&gt; &amp; \]\]&gt; 시험<\/p>/);
  assert.match(html, /<li>중고 시세\(퍼모위키 참고 구간\): 약 1,400,000원~2,100,000원<\/li>/);
  assert.match(html, /<li>공식 주행거리: 120km<\/li>/);
  assert.match(html, /<li>배터리 상세: 84V 17\.6Ah<\/li>/);
  assert.doesNotMatch(html, /최대 출력/, "missing value is not listed");
  assert.doesNotMatch(html, /고질병/, "the body does not promise a defects list it does not carry");
  assert.match(html, /<a href="https:\/\/www\.pmwiki\.kr\/models\/kingsong-s16-pro-84v-17-6ah">/);
  // empty / zero / bad values list nothing and still give the link paragraph
  const bare = modelRssContentHtml({ slug: "x", model_name: "X", used_price_min: 0, used_price_max: 5, weight: "abc", range_official: -1 }, "X", "https://www.pmwiki.kr/models/x");
  assert.doesNotMatch(bare, /<ul>|<li>/);
  assert.match(bare, /^<p><a href="https:\/\/www\.pmwiki\.kr\/models\/x">X<\/a>/);
  const xml = buildRssXml(
    { title: "t", link: "https://www.pmwiki.kr/", description: "d", language: "ko", selfLink: "https://www.pmwiki.kr/rss.xml" },
    [item, { title: "b", link: "https://www.pmwiki.kr/blog/b", description: "b", date: null }],
    new Date("2026-12-01T00:00:00Z")
  );
  assert.match(xml, /xmlns:content="http:\/\/purl\.org\/rss\/1\.0\/modules\/content\/"/);
  assert.equal(count(xml, /<content:encoded>/g), 1, "blog items carry no body");
  const { parseFeed } = await import("../p3-rss/helpers/feed.mjs");
  parseFeed(xml); // real XML parser: well-formed even with "]]>" in the text
  parseFeed(rawXml);
  // reversed price band is left out; equal ends are kept
  const rev = modelRssContentHtml({ slug: "r", model_name: "R", used_price_min: 200, used_price_max: 100 }, "R", "https://www.pmwiki.kr/models/r");
  assert.doesNotMatch(rev, /중고 시세/);
  const same = modelRssContentHtml({ slug: "s", model_name: "S", used_price_min: 100, used_price_max: 100 }, "S", "https://www.pmwiki.kr/models/s");
  assert.match(same, /약 100원~100원/);
  assert.doesNotMatch(RSS_MODEL_SELECT, /image_url|content|chronic_defects|used_checklist|pros|cons|safety_rules|affiliate/);
});

test("pages without their own share object no longer point og:url at the home page", () => {
  const cases = [
    ["app/(ko)/blog/page.tsx", /url: `\$\{SITE_URL\}\/blog`,/],
    ["app/(ko)/blog/[slug]/page.tsx", /const url = absoluteUrl\(`\/blog\/\$\{encodeURIComponent\(slug\)\}`\);[\s\S]*openGraph: \{[\s\S]*?\burl,/],
    ["app/(ko)/guides/page.tsx", /url: `\$\{SITE_URL\}\/guides`,/],
    ["app/en/guides/page.tsx", /url: `\$\{SITE_URL\}\/en\/guides`,/],
  ];
  for (const [rel, re] of cases) {
    const src = code(rel);
    assert.match(src, re, rel);
    assert.match(src, /openGraph: \{/, rel);
    assert.match(src, /twitter: \{/, rel);
  }
  assert.match(code("app/(ko)/blog/[slug]/page.tsx"), /alternates: \{ canonical: url \}/);
});
