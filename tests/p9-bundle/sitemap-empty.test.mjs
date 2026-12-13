// The sitemap must not be rebuilt without models. A read that "succeeds" with zero rows
// (wrong database, changed access rule) is treated like a failed read: the function throws,
// so the last good sitemap stays in place — the same rule the RSS feed and the model lists use.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";

registerAliases();
register("../p8-korea-first/helpers/stub-hooks.mjs", { parentURL: import.meta.url, data: { rows: [] } });

const { default: sitemap } = await import(srcUrl("app/sitemap.ts"));

test("an empty published-model read is refused instead of producing a sitemap without models", async () => {
  await assert.rejects(() => sitemap(), /\[sitemap\] no published models/);
});
