import { modelDay, modelModified } from "@/lib/model-date";
export function ModelInformationNote({updatedAt,locale}:{updatedAt:unknown;locale:"ko"|"en"}){
  const day=modelDay(updatedAt), date=modelModified(updatedAt), en=locale==="en";
  return <aside className="mt-4 rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900 p-3 text-xs leading-relaxed text-muted-foreground" aria-label={en?"About this information":"자료 안내"}>
    <p>{day&&date?<>{en?"Data last updated: ":"자료 갱신일: "}<time dateTime={date}>{day}</time> {en?"(KST)":"(한국 시간)"}</>:en?"Update date unavailable":"자료 갱신일 미확인"}</p>
    {en && <p className="mt-1">Some older records contain original Korean text where an English translation is unavailable.</p>}
    <p className="mt-1">{en?"Prices are reference estimates, not verified sale prices. Missing information is not evidence that a model has no issues.":"시세는 참고용 범위이며 실제 거래 완료 가격을 뜻하지 않습니다. 정보가 비어 있어도 해당 문제가 없다고 단정할 수 없습니다."} <a className="whitespace-nowrap py-1 font-medium underline" href={en?"/en/about":"/about"}>{en?"Data and price methodology":"자료·시세 산정 기준"}</a></p>
    <p className="mt-2"><a className="py-1 font-medium underline" href={en?"/en/guides/compare-mobility-models":"/guides/compare-mobility-models"}>{en?"How to compare models before buying":"구매 전 모델 비교 가이드"}</a></p>
  </aside>;
}
