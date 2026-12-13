// The empty-catalogue guard refuses zero rows only. A catalogue of one model is a real catalogue.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";

registerAliases();
register("../p8-korea-first/helpers/stub-hooks.mjs", {
  parentURL: import.meta.url,
  data: { rows: [{ id: "001", slug: "only-model", updated_at: "2026-12-01T00:00:00+00:00" }] },
});

const { default: sitemap } = await import(srcUrl("app/sitemap.ts"));

test("a catalogue of one model gets a sitemap that lists that model", async () => {
  const urls = (await sitemap()).map((entry) => entry.url);
  assert.deepEqual(urls.filter((u) => u.includes("/models/")), ["https://www.pmwiki.kr/models/only-model"]);
  assert.ok(urls.includes("https://www.pmwiki.kr"));
});
