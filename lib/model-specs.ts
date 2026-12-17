import { formatKrw, positiveNumber, validPriceBand } from "@/lib/seo";
import { pickLocalizedText } from "@/lib/locale";

// The visible cards and structured properties use the same values and labels.
// No inferred Wh, range, voltage or invented placeholder data.
export function modelSpecs(model: Record<string,any>, locale:"ko"|"en") {
  const en=locale==="en";
  const result:Array<{key:string;label:string;value:string}>=[];
  const add=(key:string,label:string,value:string|null)=>{if(value) result.push({key,label,value});};
  const number=(key:string,ko:string,english:string,unit:string,prefix="")=>{const n=positiveNumber(model[key]);if(n!==null)add(key,en?english:ko,`${prefix}${n}${unit}`);};
  number("release_year","출시 연도","Model year",en?"":"년");
  number("max_speed","최고 속도","Top speed","km/h");
  number("range_official","공식 주행거리","Official range","km");
  number("motor_power_rated","정격 출력","Rated power","W");
  number("motor_power_peak","최대 출력","Peak power","W");
  number("battery_wh","배터리 전력량","Battery energy","Wh");
  const v=positiveNumber(model.nominal_voltage),ah=positiveNumber(model.battery_capacity);
  // One card under one key (the pages attach its icon by key). When only one of the two is
  // known it is still shown, under a label that names it; the other is never derived.
  if(v!==null&&ah!==null)add("battery_detail",en?"Battery details":"배터리 상세",`${v}V ${ah}Ah`);
  else if(ah!==null)add("battery_detail",en?"Battery capacity":"배터리 용량",`${ah}Ah`);
  else if(v!==null)add("battery_detail",en?"Battery voltage":"배터리 전압",`${v}V`);
  number("charge_time","충전 소요시간","Charging time",en?" hr":"시간",en?"Approx. ":"약 ");
  number("max_load","최대 하중","Maximum load","kg");
  number("weight","기체 무게","Weight","kg");
  number("tire_size","타이어 크기","Tire size",en?"″":"인치");
  for(const [key,ko,english] of [["brake_type","브레이크","Brakes"],["suspension_type","서스펜션","Suspension"],["dimensions","기체 크기","Dimensions"]]) {
    const text=(x:unknown)=>typeof x==="string"?x:null;
    add(key,en?english:ko,pickLocalizedText(en?text(model[key+"_en"]):null,text(model[key])));
  }
  return result;
}

/**
 * "At a glance" rows of the Korean model page: kind, brand, year, prices and the four figures
 * people compare first. Spec values come from modelSpecs above, prices from the same validity rules
 * as the price block, so this table can never disagree with the sections below it. A row is
 * present only when its value is.
 */
export type KeyFact = { key: string; label: string; value: string; href?: string };

export function modelKeyFacts(
  model: Record<string, any>,
  links: { category?: { label: string; path: string } | null; brand?: { label: string; path: string } | null } = {}
): KeyFact[] {
  const specs = new Map(modelSpecs(model, "ko").map((spec) => [spec.key, spec.value]));
  const rows: KeyFact[] = [];
  const add = (key: string, label: string, value: string | null | undefined, href?: string) => {
    if (value) rows.push(href ? { key, label, value, href } : { key, label, value });
  };
  add("category", "종류", links.category?.label, links.category?.path);
  add("brand", "브랜드", links.brand?.label, links.brand?.path);
  add("release_year", "출시 연도", specs.get("release_year"));
  const band = validPriceBand(model.used_price_min, model.used_price_max);
  add("used_price", "중고 시세 참고 범위", band ? `${formatKrw(band[0])}~${formatKrw(band[1])}` : null);
  add("original_price", "신품가", formatKrw(model.original_price));
  add("range_official", "공식 주행거리", specs.get("range_official"));
  add("weight", "무게", specs.get("weight"));
  add("max_speed", "최고 속도", specs.get("max_speed"));
  const pack = specs.get("battery_detail");
  const wh = specs.get("battery_wh");
  add("battery", "배터리", pack && wh ? `${pack} (${wh})` : pack ?? wh);
  if (model.is_discontinued === true) add("discontinued", "판매 상태", "단종");
  return rows;
}
