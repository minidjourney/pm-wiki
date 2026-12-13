// Site-wide ad switch (lib/ads ADS_ENABLED). Owner decision 2026-12-13: all ads off for now.
// Pins that the AdSense loader/units and every Coupang Partners slot/rail render nothing,
// that no empty ad box is left behind, and that ads.txt keeps the publisher line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SRC, registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";

registerAliases();
const read = (p) => readFileSync(join(SRC, p), "utf8");
// Source without comments, so a guard that only survives in a comment does not pass.
const code = (p) => read(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("the site-wide ad switch is off and AdSense reports disabled", async () => {
  const ads = await import(srcUrl("lib/ads.ts"));
  assert.equal(ads.ADS_ENABLED, false);
  assert.equal(ads.isAdSenseEnabled(), false);
  assert.match(code("lib/ads.ts"), /export const ADS_ENABLED = false;/);
});

test("ads.txt still publishes the AdSense seller line (not an ad, needed to turn ads back on)", async () => {
  const ads = await import(srcUrl("lib/ads.ts"));
  assert.equal(ads.getAdSensePublisherId(), "pub-5912452512065794");
  const route = code("app/ads.txt/route.ts");
  assert.match(route, /getAdSensePublisherId\(\)/);
  assert.doesNotMatch(route, /isAdSenseEnabled|ADS_ENABLED/);
});

test("Coupang Partners is off through the same switch, offers kept for later", async () => {
  const c = await import(srcUrl("lib/coupang.ts"));
  assert.equal(c.isCoupangPartnersEnabled(), false);
  assert.ok(c.COUPANG_OFFERS.length > 0);
  assert.ok(c.getCoupangTrackingCode());
  assert.match(code("lib/coupang.ts"), /return ADS_ENABLED && Boolean\(/);
});

test("the AdSense loader script returns before creating <Script>", () => {
  const s = code("components/ads/AdSenseScript.tsx");
  const guard = s.indexOf("if (!isAdSenseEnabled()) return null;");
  assert.ok(guard > 0, "guard missing");
  assert.ok(guard < s.indexOf("<Script"), "guard must run before the script element");
  // the root layout only reaches AdSense through this component
  const doc = code("components/layout/SiteDocument.tsx");
  assert.doesNotMatch(doc, /googlesyndication|adsbygoogle|ca-pub-/);
});

test("AdSense units render nothing while the switch is off", () => {
  const s = code("components/ads/AdSlot.tsx");
  assert.match(s, /const client = isAdSenseEnabled\(\) \? getAdSenseClientId\(\) : null;/);
  assert.match(s, /if \(!client \|\| !unitId\) return null;/);
  assert.match(s, /if \(!client \|\| !unitId \|\| pushed\.current\) return;/);
});

test("Coupang slots render nothing and set no A/B cookie; rails leave no gutters", () => {
  const slot = code("components/ads/CoupangPartnersSlot.tsx");
  const effectGuard = slot.indexOf("if (!isCoupangPartnersEnabled()) return;");
  assert.ok(effectGuard > 0, "effect guard missing");
  // the guard is the first statement of the (only) effect, before any cookie read or write
  assert.equal([...slot.matchAll(/useEffect\(/g)].length, 1);
  assert.match(slot, /useEffect\(\(\) => \{\s*if \(!isCoupangPartnersEnabled\(\)\) return;/);
  assert.ok(effectGuard < slot.indexOf("writeCoupangAbCookie("), "cookie write must sit after the guard");
  assert.ok(effectGuard < slot.indexOf("readCoupangAbCookie("), "cookie read must sit after the guard");
  assert.doesNotMatch(slot, /document\.cookie/);
  assert.match(slot, /if \(!isCoupangPartnersEnabled\(\)\) return null;/);
  const rails = code("components/ads/CoupangRails.tsx");
  assert.match(rails, /const showRails = showRailsProp && isCoupangPartnersEnabled\(\);/);
  // every rail and the order-2 shift hang off the gated value, not the raw prop
  assert.equal([...rails.matchAll(/\{showRails \? \(/g)].length, 2);
  assert.match(rails, /showRails \? "order-2" : ""/);
  assert.doesNotMatch(rails, /showRailsProp \?/);
});

test("the KO model price card keeps no empty bordered ad strip", () => {
  const page = code("app/(ko)/models/[slug]/page.tsx");
  assert.match(
    page,
    /\{isCoupangPartnersEnabled\(\) \? \(\s*<div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">\s*<CoupangPartnersSlot seed=\{slug\} placement="inline" variant="embedded" \/>\s*<\/div>\s*\) : null\}/,
  );
  // no other unguarded wrapper around an inline Coupang slot
  assert.equal([...page.matchAll(/<CoupangPartnersSlot /g)].length, 2);
});
