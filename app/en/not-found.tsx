/**
 * Shown inside the English layout when a page calls notFound() (a removed or mistyped model
 * or guide address). Static links only: no data reads and no client-side prefetching.
 * The framework marks error documents `noindex` on its own, so nothing is set here.
 */
const CATEGORY_LINKS = [
  { href: "/en/categories/kickboard", label: "E-Kickboard" },
  { href: "/en/categories/ebike", label: "E-Bike" },
  { href: "/en/categories/scooter", label: "E-Scooter" },
  { href: "/en/categories/unicycle", label: "E-Unicycle" },
];

export default function NotFound() {
  return (
    <main className="mx-auto min-h-[60vh] max-w-6xl px-4 py-12">
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-medium text-muted-foreground">404</p>
        <h1 className="mt-1 text-xl font-bold text-foreground">Page not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This address has changed or the page was removed. Use the search icon above or start again below.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <a
            href="/en"
            className="inline-flex min-h-11 items-center rounded-full bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            Back to home
          </a>
          <a
            href="/en/models"
            className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-5 text-sm font-medium text-foreground transition-colors hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            All models
          </a>
          <a
            href="/en/guides"
            className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-5 text-sm font-medium text-foreground transition-colors hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Buying guides
          </a>
        </div>
        <nav aria-label="Models by category" className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
          {CATEGORY_LINKS.map((c) => (
            <a key={c.href} href={c.href} className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground">
              {c.label}
            </a>
          ))}
        </nav>
      </div>
    </main>
  );
}
