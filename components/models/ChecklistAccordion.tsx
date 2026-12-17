import { uiCopy } from "@/lib/ui-copy";

interface ChecklistItem {
  title?: string;
  description?: string;
  // Older rows used other keys (issue, content).
  issue?: string;
  content?: string;
}

/**
 * Used-purchase checklist as a plain numbered list: every item and its explanation is in the page
 * HTML and visible without a click. (The earlier accordion put only the titles in the server HTML;
 * an explanation reached the page source only through the folded FAQ answer, which quotes the
 * first four items, and a reader had to open each row to see it.)
 * The export keeps its name so both model pages keep importing it.
 */
export function ChecklistAccordion({
  items,
  locale = "ko",
}: {
  items: ChecklistItem[];
  locale?: "ko" | "en";
}) {
  if (!items || items.length === 0) return null;
  const t = uiCopy(locale);

  return (
    <ol className="w-full divide-y divide-slate-100 dark:divide-slate-800">
      {items.map((item, index) => {
        const title = item.title || item.issue || t.checklistItem(index + 1);
        const content = item.description || item.content || item;

        return (
          <li key={index} className="flex gap-2.5 py-3">
            <span
              className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-500 dark:bg-slate-800"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold leading-snug text-foreground">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {typeof content === "string" ? content : t.checklistFallback}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
