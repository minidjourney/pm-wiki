import type { PmModel } from "@/types/database";
import { modelVariantTitle } from "@/lib/seo";
import { calculateValueScore } from "@/lib/pm-score";
import { formatKrw, formatUsd, positiveNumber, validPriceBand } from "@/lib/seo";

/** Only stored, positive quantities. Ah and Wh are different fields, never inferred. */
type ComparedModel = PmModel & { battery_wh?: number | null };

export function comparisonRows(locale:"ko"|"en") {
  const en=locale==="en", price=en?formatUsd:formatKrw;
  const number=(v:unknown)=>positiveNumber(v)??"—";
  const used=(m:PmModel)=>{const band=validPriceBand(en?m.used_price_min_usd:m.used_price_min,en?m.used_price_max_usd:m.used_price_max);return band?`${price(band[0])} – ${price(band[1])}`:"—";};
  const rows:Array<{key:string;label:string;get:(m:ComparedModel)=>string|number}>=[
    {key:"name",label:en?"Model":"모델명",get:m=>modelVariantTitle(m,locale)},
    {key:"op",label:en?"MSRP (USD)":"신품가 (원)",get:m=>price(en?m.original_price_usd:m.original_price)??"—"},
    {key:"used_range",label:en?"Used-price estimate (USD)":"중고 시세 참고 범위 (원)",get:used},
    {key:"ah",label:en?"Battery capacity (Ah)":"배터리 용량 (Ah)",get:m=>number(m.battery_capacity)},
    {key:"wh",label:en?"Battery energy (Wh)":"배터리 에너지 (Wh)",get:m=>number(m.battery_wh)},
    {key:"motor",label:en?"Peak motor power (W)":"최대 모터 출력 (W)",get:m=>number(m.motor_power_peak)},
    {key:"weight",label:en?"Weight (kg)":"무게 (kg)",get:m=>number(m.weight)},
    {key:"range",label:en?"Official range (km)":"공식 주행거리 (km)",get:m=>number(m.range_official)},
  ];
  // Existing value-score formula uses the Korean original price (not USD).
  if(!en) rows.push({key:"score",label:"가성비 참고 점수",get:m=>{const n=calculateValueScore(m);return typeof n==="number"&&Number.isFinite(n)&&n>0?`${n}점`:"—";}});
  return rows;
}
