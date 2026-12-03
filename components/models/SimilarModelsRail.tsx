import Link from "next/link";
import Image from "next/image";
import { ImageOff } from "lucide-react";
import type { PmModel } from "@/types/database";
import type { LocaleCode } from "@/lib/locale";
import { modelVariantTitle } from "@/lib/seo";
import { modelPath } from "@/lib/locale-routing";
import { relatedPrice } from "@/lib/related-price";
import { uiCopy } from "@/lib/ui-copy";

export function SimilarModelsRail({
  models,
  locale = "ko",
}: {
  models: PmModel[];
  locale?: LocaleCode;
}) {
  if (!models.length) return null;
  const t = uiCopy(locale === "ja" ? "ja" : locale);

  return (
    <section className="border-t border-slate-100 bg-white px-4 py-6" aria-labelledby="similar-models-heading">
      <h2 id="similar-models-heading" className="mb-3 text-base font-semibold text-foreground">
        {t.similarModels}
      </h2>
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 snap-x snap-mandatory [scrollbar-width:thin]">
        {models.map((model) => {
          const lang = locale === "en" ? "en" : "ko";
          const name = modelVariantTitle(model, lang);
          const href = modelPath(model.slug, lang);
          const img = model.image_url && !model.image_url.includes("placeholder") ? model.image_url : null;
          return (
            <Link
              key={model.id}
              href={href}
              prefetch={false}
              className="snap-start shrink-0 w-[10rem] rounded-2xl border border-slate-100 bg-slate-50/80 p-2.5 shadow-sm transition hover:border-blue-200 hover:bg-white dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="relative mb-2 flex h-24 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-slate-100 to-slate-200/60 dark:from-slate-800 dark:to-slate-900/80">
                {img ? (
                  <Image src={img} alt={name} width={160} height={160} className="h-full w-full object-contain p-2" />
                ) : (
                  <span
                    className="flex items-center justify-center text-muted-foreground"
                    aria-hidden="true"
                    title={locale === "en" ? "No photo" : locale === "ja" ? "画像なし" : "이미지 없음"}
                  >
                    <ImageOff className="size-6 opacity-40" strokeWidth={1.5} />
                  </span>
                )}
              </div>
              <p className="line-clamp-2 text-xs font-semibold leading-snug text-foreground">{name}</p>
              <p className="mt-1 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                {relatedPrice(model, lang)}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
