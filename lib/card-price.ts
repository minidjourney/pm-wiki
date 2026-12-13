import { positiveNumber, validPriceBand } from "@/lib/seo";

/**
 * Price line of a Korean model card: the list price when it is known, otherwise the
 * used-price reference band, otherwise null (the card then says no price information).
 * Many recently added models have a used-price band but no domestic list price; showing
 * "no price information" for them contradicted their own detail page.
 */
export type CardPrice = { label: "신품가" | "중고 시세 참고"; value: string };

type PriceFields = { original_price?: unknown; used_price_min?: unknown; used_price_max?: unknown };

const inMan = (n: number): string | null => (n >= 10000 ? `${(n / 10000).toFixed(0)}만` : null);
const inWon = (n: number): string => `${Math.round(n).toLocaleString("ko-KR")}원`;

export function koCardPrice(model: PriceFields): CardPrice | null {
  const list = positiveNumber(model.original_price);
  if (list !== null && Math.round(list) > 0) {
    const man = inMan(list);
    return { label: "신품가", value: man ? `${man} 원` : inWon(list) };
  }
  const band = validPriceBand(model.used_price_min, model.used_price_max);
  if (!band) return null;
  const [low, high] = band;
  const a = inMan(low);
  const b = inMan(high);
  if (a && b) return { label: "중고 시세 참고", value: a === b ? `${a} 원` : `${a}~${b} 원` };
  const x = inWon(low);
  const y = inWon(high);
  return { label: "중고 시세 참고", value: x === y ? x : `${x}~${y}` };
}
