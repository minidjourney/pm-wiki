/**
 * Category level of a model page breadcrumb, shared by the visible breadcrumb
 * (KO page, EN view), the category chip next to it and the JSON-LD
 * BreadcrumbList, so all three always agree. Only the four known categories
 * get a level; anything else (including object prototype keys such as
 * "constructor") gets none. It imports only pure helpers (lib/locale,
 * lib/model-index), so it can be tested with plain `node --test`.
 */
import { CATEGORY_LABELS } from "@/lib/locale";
import { isModelCategory } from "@/lib/model-index";

export type CrumbLocale = "ko" | "en";

export function categoryCrumb(category: unknown, locale: CrumbLocale): { label: string; path: string } | null {
  if (!isModelCategory(category)) return null;
  const label = CATEGORY_LABELS[locale][category];
  if (typeof label !== "string" || !label) return null;
  return { label, path: `${locale === "en" ? "/en" : ""}/categories/${category}` };
}
