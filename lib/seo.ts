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
/**
 * Meta description: the leading facts of the summary, in the same order (title, price band, specs,
 * one-line summary), kept to DESCRIPTION_MAX characters by stopping before the first fact that
 * does not fit. It never ends inside a number or a unit ("무게 28." for 28.8kg) nor inside a
 * sentence ("…wheels and a…"): each fact is there in full or not at all, and nothing follows a
 * fact that was left out.
 */
export const DESCRIPTION_MAX = 160;
function boundedDescription(model:any,locale:"ko"|"en"):string {
  const en=locale==="en";
  const title=`${modelSearchTitle(model,locale)}.`;
  // A title longer than the whole budget (not seen in the catalogue) is the whole description,
  // shortened with an ellipsis: between words when it has spaces, else at the limit, but never
  // through a character, and a number or its unit left unfinished at the cut is dropped whole.
  if(title.length>DESCRIPTION_MAX){
    const room=DESCRIPTION_MAX-1;
    const at=title.slice(0,room).lastIndexOf(" ");
    if(at>=12) return `${title.slice(0,at).replace(/[\s,.;:·~\-–]+$/,"")}…`;
    const cut=title.slice(0,room).replace(/[\uD800-\uDBFF]$/,"");
    // The unfinished token: from a digit to the end, made only of digits, letters and unit
    // signs ("25km/h", "1,368.5Wh", "99%"). One class repeated once: a nested form such as
    // (?:digits+ letters*)+$ backtracks exponentially on a long run of digits.
    const tail=cut.match(/\p{Nd}[\p{Nd}\p{L}.,%/]*$/u);
    const unfinished=/^[\p{Nd}\p{L}.,%/]/u.test(title.slice(cut.length));
    return `${tail&&unfinished?cut.slice(0,tail.index):cut}…`;
  }
  let out=title;
  const room=()=>DESCRIPTION_MAX-out.length-1;
  const band=validPriceBand(en?model.used_price_min_usd:model.used_price_min,en?model.used_price_max_usd:model.used_price_max);
  if(band){
    const f=en?formatUsd:formatKrw;
    const text=en?`Used-price reference: ${f(band[0])}–${f(band[1])}.`:`중고 시세 참고 범위 ${f(band[0])}~${f(band[1])}.`;
    if(text.length>room()) return out;
    out+=` ${text}`;
  }
  const specs=specValues(model,locale);
  const kept:string[]=[];
  for(const spec of specs){
    if(`${[...kept,spec].join(", ")}.`.length>room()) break;
    kept.push(spec);
  }
  if(kept.length) out+=` ${kept.join(", ")}.`;
  if(kept.length<specs.length) return out;
  const summary=en?model.one_line_summary_en:model.one_line_summary;
  const line=typeof summary==="string"?summary.trim():"";
  if(line&&line.length<=room()) out+=` ${line}`;
  return out;
}
export function buildModelDescription(model:any):string {return boundedDescription(model,"ko");}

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
  } else if (orig) {
    // The new price does not depend on a used-price band being known (same slot, so still 8 at most).
    faqs.push({
      question: `${name} 신품 가격은 얼마인가요?`,
      answer: `${name}의 신품가는 ${orig}입니다. 중고 시세 참고 범위는 아직 등록되지 않았습니다.`,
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

  // One short question per figure people ask about (range, weight or load, battery, speed or
  // motor power), then the general "key specs" answer as before, so no figure it carried (tyre
  // size, model year, ...) leaves the questions. At most 3 + 4 + 1 = MODEL_FAQ_MAX entries.
  faqs.push(...specFaqs(model, name));
  const bits = specValues(model,"ko");
  if (bits.length) {
    faqs.push({
      question: `${name} 핵심 스펙은 어떻게 되나요?`,
      answer: `${name}의 핵심 스펙은 ${bits.join(", ")}입니다. 확인된 정보는 상세 페이지에 정리되어 있습니다.`,
    });
  }

  return faqs.slice(0, MODEL_FAQ_MAX);
}

/** Price, known issues, checklist, four figure questions and the general spec answer. */
export const MODEL_FAQ_MAX = 8;

/**
 * Direct answers from stored figures only: a question appears when its figure is a valid positive
 * number, and the answer states that figure and nothing derived from it.
 */
function specFaqs(model: any, name: string): FaqItem[] {
  const out: FaqItem[] = [];
  const n = (key: string) => positiveNumber(model[key]);
  const range = n("range_official"), weight = n("weight"), load = n("max_load"), speed = n("max_speed");
  const rated = n("motor_power_rated"), peak = n("motor_power_peak");
  const wh = n("battery_wh"), volt = n("nominal_voltage"), ah = n("battery_capacity"), charge = n("charge_time");
  if (range !== null) {
    out.push({
      question: `${name} 주행거리는 얼마나 되나요?`,
      answer: `${name}의 공식 주행거리는 ${range}km입니다. 제조사 표기 값이므로 실제 주행거리는 탑승자 체중, 기온, 속도, 노면에 따라 달라질 수 있습니다.`,
    });
  }
  if (weight !== null) {
    out.push({
      question: `${name} 무게는 몇 kg인가요?`,
      answer: `${name}의 무게는 ${weight}kg입니다.${load !== null ? ` 최대 하중은 ${load}kg입니다.` : ""}`,
    });
  } else if (load !== null) {
    // The load does not depend on the weight being known.
    out.push({
      question: `${name} 최대 하중은 몇 kg인가요?`,
      answer: `${name}의 최대 하중은 ${load}kg입니다.`,
    });
  }
  const pack = volt !== null && ah !== null ? `${volt}V ${ah}Ah` : ah !== null ? `${ah}Ah` : volt !== null ? `${volt}V` : null;
  const battery = pack && wh !== null ? `${pack}(${wh}Wh)` : pack ?? (wh !== null ? `${wh}Wh` : null);
  if (battery) {
    // A voltage alone is not a capacity: the question then asks for the voltage.
    const hasCapacity = ah !== null || wh !== null;
    const what = hasCapacity ? "배터리 용량" : "배터리 전압";
    out.push({
      question: charge !== null ? `${name} ${what}과 충전 시간은 어떻게 되나요?` : `${name} ${what}은 얼마인가요?`,
      answer: `${name}의 ${hasCapacity ? "배터리는" : "배터리 전압은"} ${battery}입니다.${charge !== null ? ` 충전에는 약 ${charge}시간이 걸립니다.` : ""}`,
    });
  } else if (charge !== null) {
    // The charge time does not depend on a battery figure being known.
    out.push({
      question: `${name} 충전 시간은 얼마나 걸리나요?`,
      answer: `${name}의 충전에는 약 ${charge}시간이 걸립니다.`,
    });
  }
  const power = rated !== null ? `모터 정격 출력은 ${rated}W${peak !== null ? `, 최대 출력은 ${peak}W` : ""}입니다.` : peak !== null ? `모터 최대 출력은 ${peak}W입니다.` : "";
  if (speed !== null) {
    out.push({
      question: `${name} 최고 속도는 얼마인가요?`,
      answer: `${name}의 최고 속도는 ${speed}km/h입니다.${power ? ` ${power}` : ""}`,
    });
  } else if (power) {
    // The motor power does not depend on the top speed being known.
    out.push({
      question: `${name} 모터 출력은 얼마인가요?`,
      answer: `${name}의 ${power}`,
    });
  }
  return out;
}

/** BLUF: 첫 화면에 바로 인용 가능한 수치 요약 */
export function buildAnswerCapsule(model:any):string { return modelSummary(model,"ko",false); }
export function buildModelDescriptionEn(model:any):string { return boundedDescription(model,"en"); }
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
