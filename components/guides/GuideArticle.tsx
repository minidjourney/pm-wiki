import { readFile } from "fs/promises";
import path from "path";
import Link from "next/link";
import { RelatedModels } from "@/components/blog/RelatedModels";
import { CoupangPartnersSlot } from "@/components/ads/CoupangPartnersSlot";
import { CoupangRails } from "@/components/ads/CoupangRails";
import { GuideJsonLd } from "@/components/guides/GuideJsonLd";
import { GuideToc, type TocItem } from "@/components/guides/GuideToc";
import type { Guide } from "@/lib/guides";
import { guidesIndexPath } from "@/lib/guides";
import type { LocaleCode } from "@/lib/locale";
import {
  extractGuideFaqs,
  markdownToHtml,
  readFrontmatterDate,
  slugifyHeading,
  stripFrontmatter,
} from "@/lib/markdown";
import type { FaqItem } from "@/lib/seo";

type Props = {
  guide: Guide;
  locale: LocaleCode;
};

/** Extract H2 headings for TOC; skip the "목차" section itself. */
function extractToc(markdown: string): TocItem[] {
  const text = stripFrontmatter(markdown).replace(/\r\n/g, "\n");
  const items: TocItem[] = [];
  for (const line of text.split("\n")) {
    const m = /^##\s+(.+)$/.exec(line);
    if (!m) continue;
    const label = m[1].replace(/\s*\{#[^}]+\}\s*$/, "").trim();
    if (!label || /^목차$/.test(label) || /^table of contents$/i.test(label)) {
      continue;
    }
    items.push({ id: slugifyHeading(label), label });
  }
  return items;
}

/**
 * Guide article shell for Design to refine:
 * intro → TOC → body (checklist / red flags / FAQ in markdown) →
 * related-model rail → soft CTA.
 */
export async function GuideArticle({ guide, locale }: Props) {
  const lang = locale === "en" ? "en" : "ko";
  const title = guide.title[lang];
  const description = guide.description[lang];
  const homeHref = locale === "en" ? "/en" : "/";
  const ctaModels = lang === "en" ? "Browse models" : "모델 둘러보기";
  const ctaGuides = lang === "en" ? "All guides" : "가이드 목록";
  const tocTitle = lang === "en" ? "Contents" : "목차";

  let bodyHtml = "";
  let toc: TocItem[] = [];
  let faqs: FaqItem[] = [];
  let dateModified: string | undefined;

  if (guide.markdownPath && lang === "ko") {
    try {
      const full = path.join(process.cwd(), guide.markdownPath);
      const raw = await readFile(full, "utf8");
      toc = extractToc(raw);
      faqs = extractGuideFaqs(raw);
      dateModified = readFrontmatterDate(raw, "updated");
      // demoteH1: shell already renders the unique H1
      bodyHtml = markdownToHtml(raw, { demoteH1: true });
    } catch {
      bodyHtml = "";
      toc = [];
      faqs = [];
    }
  }

  if (!bodyHtml && guide.sections.length > 0) toc = guide.sections.map(section => ({id: section.id, label: section.title[lang]}));

  return (
    <>
      <GuideJsonLd
        guide={guide}
        locale={lang}
        faqs={faqs}
        dateModified={dateModified}
      />
      <main className="min-h-screen py-10">
        <CoupangRails
          seed={guide.slug}
          contentMaxClassName="max-w-3xl"
          showRails={lang === "ko"}
          className="px-2 sm:px-0"
        >
          <div className="px-4">
            {/* Same three levels and names as the BreadcrumbList in GuideJsonLd. */}
            <nav aria-label="breadcrumb" className="mb-4 text-sm text-muted-foreground">
              <ol className="flex flex-wrap items-center gap-1">
                <li>
                  <Link href={lang === "en" ? "/en" : "/"} prefetch={false} className="hover:text-primary">
                    {lang === "en" ? "Home" : "홈"}
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li>
                  <Link href={guidesIndexPath(locale)} className="hover:text-primary">
                    {lang === "en" ? "Guides" : "가이드"}
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li className="text-foreground">{title}</li>
              </ol>
            </nav>

            <article>
              <header>
                <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">
                  {title}
                </h1>
                <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                  {description}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {guide.publishedAt}
                </p>
              </header>

              {toc.length > 0 ? <GuideToc items={toc} title={tocTitle} /> : null}

              {bodyHtml ? (
                <div
                  className="prose prose-slate mt-10 max-w-none dark:prose-invert prose-headings:scroll-mt-24 prose-a:text-primary prose-table:text-sm"
                  dangerouslySetInnerHTML={{ __html: bodyHtml }}
                />
              ) : guide.sections.length > 0 ? (
                <div className="mt-10 space-y-8">
                  {guide.sections.map(section => (
                    <section key={section.id} id={section.id} className="scroll-mt-24">
                      <h2 className="text-xl font-semibold">{section.title[lang]}</h2>
                      {section.paragraphs[lang].map((paragraph, index) => <p key={index} className="mt-3 leading-relaxed">{paragraph}</p>)}
                      {section.checklist?.[lang].length ? <ul className="mt-3 list-disc pl-6">{section.checklist[lang].map((item,index) => <li key={index}>{item}</li>)}</ul> : null}
                    </section>
                  ))}
                </div>
              ) : (
                <p className="mt-10 text-muted-foreground">
                  {lang === "en"
                    ? "Korean editorial body is live on /guides; EN translation forthcoming."
                    : "본문을 불러오지 못했습니다."}
                </p>
              )}

              {lang === "ko" ? (
                <CoupangPartnersSlot
                  seed={guide.slug}
                  placement="inline"
                  variant="section"
                />
              ) : null}

              {guide.relatedModelSlugs.length > 0 ? (
                <RelatedModels slugs={guide.relatedModelSlugs} locale={lang} />
              ) : null}

              {lang === "ko" ? (
                <CoupangPartnersSlot seed={guide.slug} placement="bottom" />
              ) : null}

              <div className="mt-10 flex flex-wrap gap-3">
                <Link
                  href={homeHref}
                  className="inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                >
                  {ctaModels}
                </Link>
                <Link
                  href={guidesIndexPath(locale)}
                  className="inline-flex items-center rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-foreground dark:border-slate-700"
                >
                  {ctaGuides}
                </Link>
              </div>
            </article>
          </div>
        </CoupangRails>
      </main>
    </>
  );
}
