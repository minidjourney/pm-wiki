// Runs the real middleware.ts (next/server replaced by a stand-in) and checks what it returns
// for each kind of visitor. Source patterns alone missed a lost cookie redirect and a redirect
// added to the "skip" path, so the behaviour itself is pinned here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";

registerAliases();
register("./helpers/stub-hooks.mjs", { parentURL: import.meta.url, data: {} });

const ORIGIN = "https://www.pmwiki.kr";
const { middleware } = await import(srcUrl("middleware.ts"));

function request(path, cookie, headers = {}) {
  const url = new URL(path, ORIGIN);
  return {
    url: url.href,
    nextUrl: { pathname: url.pathname, clone: () => new URL(url.href) },
    cookies: {
      get(name) {
        assert.equal(name, "pmwiki_locale");
        return cookie === undefined ? undefined : { value: cookie };
      },
    },
    headers: new Headers(headers),
  };
}

function run(path, cookie, headers) {
  return middleware(request(path, cookie, headers));
}

function staysOn(path, cookie, headers) {
  const out = run(path, cookie, headers);
  assert.equal(out.kind, "next", JSON.stringify({ path, cookie, headers, out }));
  // The layout still receives the path for <html lang>.
  assert.equal(out.options.request.headers.get("x-pathname"), new URL(path, ORIGIN).pathname);
}

function redirectsTo(path, cookie, headers, location) {
  const out = run(path, cookie, headers);
  assert.equal(out.kind, "redirect", JSON.stringify({ path, cookie, headers, out }));
  assert.equal(out.location, `${ORIGIN}${location}`);
}

const VISITORS = [
  {},
  { "accept-language": "en-US,en;q=0.9", "x-vercel-ip-country": "US" },
  { "accept-language": "en-GB,en;q=0.8", "cf-ipcountry": "GB" },
  { "accept-language": "ko-KR,ko;q=0.9", "cf-ipcountry": "KR" },
  { "x-vercel-ip-country": "US" },
  { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)", "accept-language": "en", "x-vercel-ip-country": "US" },
  { "user-agent": "Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)", "accept-language": "en", "cf-ipcountry": "US" },
  { "user-agent": "AdsBot-Google (+http://www.google.com/adsbot.html)", "x-vercel-ip-country": "US" },
];

test("without a saved language choice nobody is redirected, whatever the browser language or country", () => {
  for (const path of ["/", "/en", "/en/", "/models/en-route", "/en/models/en-route", "/guides", "/en/guides/x", "/blog", "/about"]) {
    for (const headers of VISITORS) staysOn(path, undefined, headers);
  }
});

test("a saved English choice opens /en from the first screen only, keeping the query string", () => {
  redirectsTo("/", "en", {}, "/en");
  redirectsTo("/?a=b", "en", { "accept-language": "ko-KR" }, "/en?a=b");
  redirectsTo("/", " En ", {}, "/en");
  for (const path of ["/en", "/en/", "/models/x", "/guides/x", "/blog", "/about", "/en/models/x"]) staysOn(path, "en", {});
});

test("a saved Korean choice opens / from the English first screen only", () => {
  redirectsTo("/en", "ko", {}, "/");
  redirectsTo("/en?q=1", "ko", { "accept-language": "en-US" }, "/?q=1");
  redirectsTo("/en/", "ko", {}, "/");
  for (const path of ["/", "/models/x", "/en/models/x", "/en/guides", "/en/about"]) staysOn(path, "ko", {});
});

test("no redirect loop: following any redirect once lands on a page that stays", () => {
  for (const cookie of ["en", "ko"]) {
    for (const path of ["/", "/en", "/en/"]) {
      const first = run(path, cookie, {});
      if (first.kind !== "redirect") continue;
      const next = new URL(first.location);
      staysOn(next.pathname + next.search, cookie, {});
    }
  }
});

test("other cookie values, the Japanese stub and non-page paths are left alone", () => {
  for (const cookie of ["ja", "fr", "", "english"]) {
    staysOn("/", cookie, { "accept-language": "en" });
    staysOn("/en", cookie, { "accept-language": "ko" });
  }
  for (const path of ["/robots.txt", "/sitemap.xml", "/rss.xml", "/ads.txt", "/api/foo", "/ja", "/favicon.ico", "/_next/static/x.js", "/og-default.png"]) {
    staysOn(path, "en", {});
    staysOn(path, "ko", {});
  }
});
