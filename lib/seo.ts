import { SITE_URL } from "@/lib/site";
import { brandedModelTitle, displayModelName, shouldShowSubModel, pickLocalizedArray } from "@/lib/locale";

export function absoluteUrl(path = ""): string {
  if (!path) return SITE_URL;
  return path.startsWith("http") ? path : `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function positiveNumber(value:unknown):number|null {
  if(typeof value!=="number" && (typeof value!=="string"||!/^\d+(?:\.\d+)?$/.test(value.trim()))) return null;
  const n=Number(value);return Number.isFinite(n)&&n>0?n:null;
}
export function validPriceBand(min:unknown,max:unknown):[number,number]|null {
  const a=positiveNumber(min),b=positiveNumber(max);
  return a!==null&&b!==null&&Math.round(a)>0&&a<=b?[a,b]:null;
}
export function formatKrw(n: unknown): string | null {
  const x=positiveNumber(n); return x===null||Math.round(x)===0?null:`${Math.round(x).toLocaleString("ko-KR")}원`;
}
export function formatUsd(n: unknown): string | null {
  const x=positiveNumber(n); return x===null||Math.round(x)===0?null:`$${Math.round(x).toLocaleString("en-US")}`;
}
export function knownDefects(model:any,locale:"ko"|"en"):string[] {
  const clean=(v:unknown):string[]=>(Array.isArray(v)?v:[]).map(defectText).filter((x):x is string=>typeof x==="string"&&!!x.trim()).map(x=>x.trim());
  const source=clean(model.chronic_defects);
  if(locale==="ko")return source;
  const translated=clean(model.chronic_defects_en);
  return translated.length?translated:source;
}
function specValues(model:any,locale:"ko"|"en"):string[] {
  const en=locale==="en", parts:string[]=[];
  for(const [key,ko,english,unit] of [["range_official","공식 주행거리","Official range","km"],["weight","무게","Weight","kg"],["max_speed","최고 속도","Top speed","km/h"],["motor_power_rated","정격 출력","Rated power","W"],["motor_power_peak","최대 출력","Peak power","W"],["battery_wh","배터리","Battery","Wh"],["tire_size","타이어","Tire size",en?"″":"인치"],["release_year","출시 연도","Model year",en?"":"년"]]) {
    const n=positiveNumber(model[key]); if(n!==null) parts.push(`${en?english:ko} ${n}${unit}`);
  }
  const v=positiveNumber(model.nominal_voltage),ah=positiveNumber(model.battery_capacity); if(v!==null&&ah!==null) parts.push(`${en?"Battery":"배터리"} ${v}V ${ah}Ah`);
  return parts;
}
function titleTopics(model:any,locale:"ko"|"en") {
  const en=locale==="en", parts:string[]=[];
  if(validPriceBand(en?model.used_price_min_usd:model.used_price_min,en?model.used_price_max_usd:model.used_price_max)) parts.push(en?"used price":"중고가");
  if(specValues(model,locale).length) parts.push(en?"specs":"스펙");
  if(knownDefects(model,locale).length) parts.push(en?"known issues":"고질병");
  return parts;
}
export function modelVariantTitle(model:any,locale:"ko"|"en"):string {
  const name=brandedModelTitle({...model,model_name:model.model_name??""},locale);
  const shown=displayModelName(model,locale);
  return shouldShowSubModel(shown,model.sub_model,[model.model_name,model.model_name_en])?`${name} ${model.sub_model.trim()}`:name;
}
export function modelSearchTitle(model:any,locale:"ko"|"en"):string {
  const name=modelVariantTitle(model,locale);
  const topics=titleTopics(model,locale);
  const suffix=locale==="ko"?topics.join("·")||"모델 정보":topics.length>1?`${topics.slice(0,-1).join(", ")} & ${topics.at(-1)}`:topics[0]||"model information";
  return `${name} ${suffix}`;
}
function modelSummary(model:any,locale:"ko"|"en",includeSummary:boolean):string {
  const en=locale==="en";const parts=[`${modelSearchTitle(model,locale)}.`];
  const band=validPriceBand(en?model.used_price_min_usd:model.used_price_min,en?model.used_price_max_usd:model.used_price_max);
  if(band){const f=en?formatUsd:formatKrw;parts.push(en?`Used-price reference: ${f(band[0])}–${f(band[1])}.`:`중고 시세 참고 범위 ${f(band[0])}~${f(band[1])}.`);}
  const specs=specValues(model,locale);if(specs.length)parts.push(`${specs.join(", ")}.`);
  if(includeSummary){const summary=en?model.one_line_summary_en:model.one_line_summary;if(typeof summary==="string"&&summary.trim())parts.push(summary.trim());}
  return parts.join(" ");
}
export function buildModelDescription(model:any):string {return modelSummary(model,"ko",true).slice(0,160);}

export type FaqItem = { question: string; answer: string };

function defectText(item: unknown): string | null {
  if (typeof item === "string") return item;
  if (item && typeof item === "object" && "issue" in item) {
    const issue = (item as { issue?: unknown }).issue;
    return typeof issue === "string" ? issue : null;
  }
  return null;
}

function checklistText(item: unknown): string | null {
  if (typeof item === "string") return item;
  if (!item || typeof item !== "object") return null;
  const row = item as Record<string, unknown>;
  if (typeof row.title === "string" && typeof row.description === "string") {
    return `${row.title}: ${row.description}`;
  }
  if (typeof row.part === "string" && typeof row.check_action === "string") {
    return `${row.part}: ${row.check_action}`;
  }
  if (typeof row.issue === "string") return row.issue;
  return null;
}

/** GEO용 FAQ — 페이지에 노출하는 문구와 JSON-LD가 동일해야 함 */
export function buildModelFaqs(model: any): FaqItem[] {
  const faqs: FaqItem[] = [];
  const name = String(model.model_name ?? "이 모델");
  const band = validPriceBand(model.used_price_min, model.used_price_max);
  const min = band ? formatKrw(band[0]) : null;
  const max = band ? formatKrw(band[1]) : null;
  const orig = formatKrw(model.original_price);

  if (min && max) {
    faqs.push({
      question: `${name} 중고 적정가는 얼마인가요?`,
      answer: `${name}의 국내 중고 시세 참고 범위는 약 ${min}~${max} 구간으로 보고 있습니다.${orig ? ` 신품가는 약 ${orig}입니다.` : ""} 상태·배터리 노후·사고 이력에 따라 편차가 있으니 구매 전 제조사 정보와 전문 점검 결과를 확인하세요.`,
    });
  }

  const defectJoined = knownDefects(model,"ko").slice(0, 5).join("; ");
  if (defectJoined) {
    faqs.push({
      question: `${name}의 고질병·주의사항은 무엇인가요?`,
      answer: defectJoined,
    });
  }

  const checklist = Array.isArray(model.used_checklist) ? model.used_checklist : [];
  const checkJoined = checklist.map(checklistText).filter(Boolean).slice(0, 4).join(" ");
  if (checkJoined) {
    faqs.push({
      question: `중고 ${name} 직거래 시 무엇을 확인해야 하나요?`,
      answer: checkJoined,
    });
  }

  const bits = specValues(model,"ko");
  if (bits.length) {
    faqs.push({
      question: `${name} 핵심 스펙은 어떻게 되나요?`,
      answer: `${name}의 핵심 스펙은 ${bits.join(", ")}입니다. 확인된 정보는 상세 페이지에 정리되어 있습니다.`,
    });
  }

  return faqs.slice(0, 6);
}

/** BLUF: 첫 화면에 바로 인용 가능한 수치 요약 */
export function buildAnswerCapsule(model:any):string { return modelSummary(model,"ko",false); }
export function buildModelDescriptionEn(model:any):string { return modelSummary(model,"en",true).slice(0,160); }
export function buildAnswerCapsuleEn(model:any, displayName:string):string {
  return modelSummary(model.model_name||model.model_name_en||model.slug ? model : {...model,model_name:displayName},"en",false);
}

export function buildModelFaqsEn(model: any, displayName: string): FaqItem[] {
  const faqs: FaqItem[] = [];
  const name = displayName || "this model";
  const band = validPriceBand(model.used_price_min_usd, model.used_price_max_usd);
  const min = band ? formatUsd(band[0]) : null;
  const max = band ? formatUsd(band[1]) : null;
  const orig = formatUsd(model.original_price_usd);

  if (min && max) {
    faqs.push({
      question: `What is the used price range for ${name}?`,
      answer: `The reference used-price range for ${name} is about ${min}–${max}.${orig ? ` MSRP is about ${orig}.` : ""} Condition, battery health and accident history affect prices. Consult the manufacturer and a qualified service technician before buying.`,
    });
  }

  const defectJoined = knownDefects(model,"en").slice(0, 5).join("; ");
  if (defectJoined) {
    faqs.push({
      question: `What are known issues with ${name}?`,
      answer: defectJoined,
    });
  }

  const checklist = pickLocalizedArray(model.used_checklist_en, model.used_checklist);
  const checkJoined = checklist.map(checklistText).filter(Boolean).slice(0, 4).join(" ");
  if (checkJoined) {
    faqs.push({
      question: `What should I check when buying a used ${name}?`,
      answer: checkJoined,
    });
  }

  const bits = specValues(model,"en");
  if (bits.length) {
    faqs.push({
      question: `What are the key specs of ${name}?`,
      answer: `Key specs: ${bits.join(", ")}.`,
    });
  }

  return faqs.slice(0, 6);
}
