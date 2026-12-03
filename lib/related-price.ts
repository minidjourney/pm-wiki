import { formatKrw, formatUsd, validPriceBand } from "@/lib/seo";
export function relatedPrice(model:{original_price?:unknown;used_price_min?:unknown;used_price_max?:unknown;original_price_usd?:unknown;used_price_min_usd?:unknown;used_price_max_usd?:unknown},locale:"ko"|"en"):string {
  const en=locale==="en",format=en?formatUsd:formatKrw;
  const band=validPriceBand(en?model.used_price_min_usd:model.used_price_min,en?model.used_price_max_usd:model.used_price_max);
  if(band) return `${en?"Used estimate":"중고 참고"} ${format(band[0])}–${format(band[1])}`;
  const orig=format(en?model.original_price_usd:model.original_price);
  return orig?`${en?"MSRP":"신품가"} ${orig}`:en?"USD price unavailable":"가격 정보 미확인";
}
