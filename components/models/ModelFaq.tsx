import type { FaqItem } from "@/lib/seo";

/**
 * Questions and answers as visible text: each question is a heading with its answer right below,
 * so a reader (or an answer engine) gets the answer without opening anything. The same list feeds
 * the FAQPage structured data, so the two always say the same thing.
 */
export function ModelFaq({
  items,
  title = "자주 묻는 질문",
  id = "faq",
}: {
  items: FaqItem[];
  title?: string;
  /** Anchor of the section (in-page table of contents). */
  id?: string;
}) {
  if (!items.length) return null;

  return (
    <section
      id={id}
      className="scroll-mt-20 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      aria-labelledby={`${id}-heading`}
    >
      <h2 id={`${id}-heading`} className="mb-3 text-base font-semibold text-foreground">
        {title}
      </h2>
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {items.map((item) => (
          <div key={item.question} className="py-3 first:pt-0 last:pb-0">
            <h3 className="text-sm font-semibold leading-snug text-foreground">{item.question}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
