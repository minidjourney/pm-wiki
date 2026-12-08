// Loader hooks for tests that run middleware.ts and app/sitemap.ts as they are, without npm
// packages: `next/server` and `@supabase/supabase-js` are replaced by small in-memory stand-ins.
// Register AFTER the "@/..." alias hooks (tests/p3-rss/helpers/env.mjs registerAliases) so that
// everything else keeps resolving to the real source files.
let rows = [];

export function initialize(data) {
  rows = Array.isArray(data?.rows) ? data.rows : [];
}

const asModule = (code) => ({
  url: `data:text/javascript,${encodeURIComponent(code)}`,
  shortCircuit: true,
});

const NEXT_SERVER = `
export class NextResponse {
  static next(options) { return { kind: "next", options }; }
  static redirect(url) { return { kind: "redirect", location: String(url && url.href ? url.href : url) }; }
}
`;

// Just enough of the query builder used by lib/published-models.ts listPublishedModels:
// from().select(cols, {count}).eq().gt().order().limit() → { data | count, error }.
const supabase = () => `
const rows = ${JSON.stringify(rows)};
export const calls = [];
export function createClient() {
  return {
    from(table) {
      return {
        select(columns, opts) {
          let after = null;
          const wantCount = Boolean(opts && opts.count === "exact");
          const q = {
            eq(column, value) { calls.push([table, "eq", column, value]); return q; },
            gt(column, value) { after = value; return q; },
            order() { return q; },
            async limit(n) {
              if (wantCount) return { count: rows.length, error: null };
              const page = rows.filter((r) => after === null || r.id > after).slice(0, n);
              return { data: page, error: null };
            },
          };
          return q;
        },
      };
    },
  };
}
`;

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "next/server") return asModule(NEXT_SERVER);
  if (specifier === "@supabase/supabase-js") return asModule(supabase());
  return nextResolve(specifier, context);
}
