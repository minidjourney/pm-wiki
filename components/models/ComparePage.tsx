"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useCompareStore } from "@/store/useCompareStore";
import { comparisonRows } from "@/lib/model-comparison";
import { modelPath } from "@/lib/locale-routing";
import type { PmModel } from "@/types/database";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { getLocaleFromPath, localePath } from "@/lib/locale";
import { modelVariantTitle } from "@/lib/seo";
import { usePathname } from "next/navigation";
import { uiCopy } from "@/lib/ui-copy";

export default function ComparePage() {
  const locale = getLocaleFromPath(usePathname() ?? "/") === "en" ? "en" : "ko";
  const en=locale==="en";
  const t = uiCopy(locale);
  const homeHref = localePath("/", locale);
  const items = useCompareStore((s) => s.items);
  const slugs = items.map((i) => i.slug);
  const clear = useCompareStore((s) => s.clear);
  const [models, setModels] = useState<PmModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (slugs.length === 0) {
      setLoading(false);
      setModels([]);
      return;
    }
    let alive=true;
    setFailed(false); setModels([]); setLoading(true);
    const supabase = createClient();
    supabase
      .from("pm_models")
      .select("*")
      .eq("status", "published")
      .in("slug", slugs)
      .then(({ data, error }) => {
        if (!alive) return;
        setLoading(false);
        if (!error && data) {
          const ordered = slugs.map(
            (slug) => (data as PmModel[]).find((m) => m.slug === slug)
          ).filter(Boolean) as PmModel[];
          setModels(ordered);
          setFailed(ordered.length !== slugs.length);
        } else {
          setFailed(true);setModels([]);
        }
      },()=>{if(alive){setModels([]);setFailed(true);setLoading(false);}});
    return ()=>{alive=false;};
  }, [slugs.join(",")]);

  if (slugs.length < 2) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-12">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-xl font-bold text-foreground">{t.compareTitle}</h1>
          <p className="mt-2 text-muted-foreground">
            {t.compareEmptyHint}
          </p>
          <Button asChild className="mt-4">
            <Link href={homeHref}>
              <ArrowLeft className="mr-2 size-4" />
              {t.backHome}
            </Link>
          </Button>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-12">
        <p className="text-center text-muted-foreground">{en?"Loading comparison…":"비교 데이터 불러오는 중..."}</p>
      </main>
    );
  }

  const rows = comparisonRows(locale);
  if (failed) return <main className="mx-auto max-w-6xl px-4 py-12"><h1 className="text-xl font-bold">{t.compareTitle}</h1><p className="mt-3">{en?"Some selected models are unavailable. Return to the catalogue and choose again.":"선택한 모델 중 일부 정보를 불러오지 못했습니다. 홈에서 다시 선택해 주세요."}</p><Button asChild className="mt-4"><Link href={homeHref}>{t.backHome}</Link></Button></main>;

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild>
            <Link href={homeHref}>
              <ArrowLeft className="mr-1 size-4" />
              {t.home}
            </Link>
          </Button>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t.compareTitle}
          </h1>
        </div>
        <Button variant="outline" size="sm" onClick={() => clear()}>
          {t.compareClear}
        </Button>
      </div>

      <p className="mb-4 text-sm text-muted-foreground">{en?"Prices are reference estimates. A dash means the data is unavailable.":"시세는 참고 범위이며 — 표시는 자료 미확인입니다."}</p>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 z-10 w-[112px] bg-white font-semibold dark:bg-slate-900">
                {en?"Specifications":"스펙"}
              </TableHead>
              {models.map((m) => (
                <TableHead key={m.id} className="min-w-[148px] font-semibold">
                  <Link
                    href={modelPath(m.slug,locale)}
                    className="text-primary hover:underline"
                  >
                    {modelVariantTitle(m, locale)}
                  </Link>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.key}>
                <TableCell className="sticky left-0 z-10 bg-white font-medium text-muted-foreground dark:bg-slate-900">
                  {row.label}
                </TableCell>
                {models.map((m) => (
                  <TableCell key={m.id}>{String(row.get(m))}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </main>
  );
}
