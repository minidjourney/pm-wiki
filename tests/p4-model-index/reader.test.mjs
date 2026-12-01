// Model index reader (lib/model-index-query.ts) against a fake Supabase-like client:
// filters, keyset paging past the row cap, empty/error handling. Self-contained.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SRC, registerAliases, srcUrl } from "../p3-rss/helpers/env.mjs";

registerAliases();
const load = () => import(srcUrl("lib/model-index-query.ts"));
const stripComments = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
const code = (rel) => stripComments(readFileSync(join(SRC, rel), "utf8"));
const SELECT = "id,slug,category,manufacturer,model_name,model_name_en,sub_model";

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
function makeRows() {
  const rows = [];
  let n = 0;
  const add = (count, extra) => {
    for (let i = 0; i < count; i += 1) {
      n += 1;
      rows.push({ id: id(n), slug: `m-${n}`, category: "kickboard", manufacturer: "B", model_name: `M ${n}`,
        model_name_en: null, sub_model: null, status: "published", ...extra });
    }
  };
  add(1200, { category: "kickboard" });
  add(30, { category: "kickboard", status: "draft" });
  add(50, { category: "ebike" });
  add(5, { category: "unicycle", status: "draft" });
  return rows.reverse(); // storage order must not matter
}

// Minimal query builder: select/eq/gt/order/limit, awaited at the end like supabase-js.
function fakeClient(rows, { cap = 1000, failPage = false, failCount = false, noCount = false } = {}) {
  const log = [];
  const client = {
    from(table) {
      const q = { table, filters: [], gt: null, ordered: false, limit: null, count: false, select: null };
      log.push(q);
      const run = () => {
        let hit = rows.filter((r) => q.filters.every(([c, v]) => r[c] === v));
        if (q.count) {
          if (failCount) return { count: null, error: { message: "count down" } };
          if (noCount) return { count: undefined, error: null };
          return { count: hit.length, error: null };
        }
        if (failPage) return { data: null, error: { message: "page down" } };
        if (q.gt !== null) hit = hit.filter((r) => r.id > q.gt);
        if (q.ordered) hit = [...hit].sort((a, b) => (a.id < b.id ? -1 : 1));
        const data = hit.slice(0, Math.min(q.limit ?? Infinity, cap)).map(({ status, ...rest }) => rest);
        return { data, error: null };
      };
      const b = {
        select(cols, opts) { q.select = cols; q.count = opts?.count === "exact"; return b; },
        eq(col, val) { q.filters.push([col, val]); return b; },
        gt(col, val) { assert.equal(col, "id"); assert.equal(typeof val, "string", "keyset needs a real id (never gt null)"); q.gt = val; return b; },
        order(col, opts) { assert.equal(col, "id"); assert.deepEqual(opts, { ascending: true }); q.ordered = true; return b; },
        limit(n) { q.limit = n; return b; },
        then(resolve, reject) { try { resolve(run()); } catch (e) { reject(e); } },
      };
      return b;
    },
  };
  return { client, log };
}

test("one category: every published row past the 1,000-row cap; page and count use the same filters", async () => {
  const { loadModelIndexFrom } = await load();
  const { client, log } = fakeClient(makeRows());
  const got = await loadModelIndexFrom(client, "kickboard");
  assert.equal(got.length, 1200);
  assert.equal(new Set(got.map((r) => r.slug)).size, 1200);
  assert.ok(got.every((r) => r.category === "kickboard"));
  assert.ok(log.some((q) => q.count) && log.filter((q) => !q.count).length >= 2, "count + at least two pages");
  for (const q of log) {
    assert.equal(q.table, "pm_models");
    assert.deepEqual(q.filters, [["status", "published"], ["category", "kickboard"]]);
  }
  for (const q of log.filter((q) => !q.count)) {
    assert.equal(q.select, SELECT);
    assert.equal(q.ordered, true);
    assert.equal(q.limit, 1000);
  }
  // a count query must not download the rows (limit 1; PostgREST counts all matches anyway)
  for (const q of log.filter((q) => q.count)) assert.equal(q.limit, 1);
});

test("all categories: every published row, no category filter", async () => {
  const { loadModelIndexFrom } = await load();
  const { client, log } = fakeClient(makeRows());
  const got = await loadModelIndexFrom(client);
  assert.equal(got.length, 1250);
  for (const q of log) assert.deepEqual(q.filters, [["status", "published"]]);
});

test("an empty catalogue is refused; an empty category is a valid empty list", async () => {
  const { loadModelIndexFrom } = await load();
  await assert.rejects(loadModelIndexFrom(fakeClient([]).client), /no published models/);
  const drafts = makeRows().map((r) => ({ ...r, status: "draft" }));
  await assert.rejects(loadModelIndexFrom(fakeClient(drafts).client), /no published models/);
  assert.deepEqual(await loadModelIndexFrom(fakeClient(makeRows()).client, "unicycle"), []);
  assert.deepEqual(await loadModelIndexFrom(fakeClient(makeRows()).client, "scooter"), []);
});

test("an empty category is refused when the whole catalogue reads empty (broken read, keep the last good page)", async () => {
  const { loadModelIndexFrom } = await load();
  const drafts = makeRows().map((r) => ({ ...r, status: "draft" }));
  for (const c of ["kickboard", "ebike", "scooter", "unicycle"]) {
    await assert.rejects(loadModelIndexFrom(fakeClient(drafts).client, c), /no published models/, c);
    await assert.rejects(loadModelIndexFrom(fakeClient([]).client, c), /no published models/, c);
  }
  // the extra check counts every published model (no category filter), with limit 1
  const { client, log } = fakeClient(makeRows());
  assert.deepEqual(await loadModelIndexFrom(client, "unicycle"), []);
  const global = log.filter((q) => q.count && q.filters.length === 1);
  assert.equal(global.length, 1);
  assert.deepEqual(global[0].filters, [["status", "published"]]);
  assert.equal(global[0].limit, 1);
  // a non-empty category needs no extra count
  const second = fakeClient(makeRows());
  await loadModelIndexFrom(second.client, "ebike");
  assert.equal(second.log.filter((q) => q.count && q.filters.length === 1).length, 0);
});

test("a count answer without a number is refused with its own message", async () => {
  const { loadModelIndexFrom } = await load();
  await assert.rejects(loadModelIndexFrom(fakeClient(makeRows(), { noCount: true }).client, "ebike"), /count failed: missing count/);
});

test("page or count errors are refused", async () => {
  const { loadModelIndexFrom } = await load();
  await assert.rejects(loadModelIndexFrom(fakeClient(makeRows(), { failPage: true }).client, "ebike"), /page failed: page down/);
  await assert.rejects(loadModelIndexFrom(fakeClient(makeRows(), { failCount: true }).client, "ebike"), /count failed: count down/);
});

test("a server cap below the page size still reads everything", async () => {
  const { loadModelIndexFrom } = await load();
  const got = await loadModelIndexFrom(fakeClient(makeRows(), { cap: 123 }).client, "kickboard");
  assert.equal(got.length, 1200);
});

test("the server reader hands the cookie-free public client to this code", () => {
  const src = code("lib/model-index-source.ts");
  assert.match(src, /import \{ createClient \} from "@\/lib\/supabase\/server";/);
  assert.match(src, /export const loadModelIndex = cache\(async \(category\?: ModelCategory\): Promise<ModelIndexRow\[\]> =>\s*loadModelIndexFrom\(await createClient\(\), category\)\s*\);/);
  assert.match(src, /import \{ cache \} from "react";/);
  assert.doesNotMatch(code("lib/supabase/server.ts"), /cookies\(/);
  const q = code("lib/model-index-query.ts");
  assert.doesNotMatch(q, /\bcatch\b/);
  assert.doesNotMatch(q, /\?\?\s*\[\]/);
});
