/**
 * Shown inside the Korean layout when a page calls notFound() (a removed or mistyped model,
 * guide or blog address). Static links only: no data reads and no client-side prefetching.
 * The framework marks error documents `noindex` on its own, so nothing is set here.
 */
const CATEGORY_LINKS = [
  { href: "/categories/kickboard", label: "전동킥보드" },
  { href: "/categories/ebike", label: "전기자전거" },
  { href: "/categories/scooter", label: "전동스쿠터" },
  { href: "/categories/unicycle", label: "전동 외발휠" },
];

export default function NotFound() {
  return (
    <main className="mx-auto min-h-[60vh] max-w-6xl px-4 py-12">
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-medium text-muted-foreground">404</p>
        <h1 className="mt-1 text-xl font-bold text-foreground">페이지를 찾을 수 없습니다</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          주소가 바뀌었거나 삭제된 페이지입니다. 위쪽 돋보기로 모델명을 검색하거나 아래에서 다시 찾아보세요.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <a
            href="/"
            className="inline-flex min-h-11 items-center rounded-full bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            홈으로
          </a>
          <a
            href="/models"
            className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-5 text-sm font-medium text-foreground transition-colors hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            전체 모델 목록
          </a>
          <a
            href="/guides"
            className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-5 text-sm font-medium text-foreground transition-colors hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            구매 가이드
          </a>
        </div>
        <nav aria-label="종류별 모델" className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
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
