export function AboutSite({locale}:{locale:"ko"|"en"}){
 const en=locale==="en"; const title=en?"About Pumo Wiki and our data":"퍼모위키 소개 · 자료 및 시세 기준";
 const sections=en?[
   ["What we do","Pumo Wiki is a reference site for comparing e-kickboards, e-bikes, e-scooters and electric unicycles. It does not sell the listed models."],
   ["Where the information comes from","For newer model entries we consult manufacturer information, independent sources and evidence of domestic distribution. We separate directly supported specifications from missing information. Older entries were collected under earlier workflows and individual public citations are not yet complete."],
   ["How to interpret prices","Korean used-price ranges may be estimates based on the original price, model age or comparable models when transaction evidence is unavailable. They are not quotes or verified final transaction prices. USD fields are separate researched values; unavailable USD data is not converted from KRW."],
   ["Updates and limitations","A model's displayed update date comes from its stored record. An update date does not guarantee every field was rechecked on that date. Blank specifications and absent issue lists mean information may be missing, not that a product is free of defects."],
   ["Buying and safety","Check the exact model and manufacturer documentation, and obtain a qualified inspection if there is uncertainty about condition, battery or charger compatibility. Do not rely on a general listing or a price estimate alone."]
 ]:[
   ["퍼모위키의 목적","퍼모위키는 전동킥보드, 전기자전거, 전동스쿠터, 전동 외발휠의 모델 정보와 시세를 비교하는 참고 사이트입니다. 등록 모델을 직접 판매하는 곳이 아닙니다."],
   ["자료를 모으는 기준","최근 신규 등록 모델은 제조사 자료, 독립 자료 및 국내 유통 여부를 참고합니다. 확인된 수치를 기록하고 미확인 정보는 비워 둡니다. 이전에 등록한 모델은 다른 절차로 수집되었으며 개별 자료의 공개 출처 표기는 아직 완전하지 않습니다."],
   ["시세를 읽는 방법","국내 중고 시세는 거래 근거가 부족한 경우 정가, 모델 연식 또는 유사 모델을 바탕으로 추정한 참고 범위입니다. 실제 거래 완료 금액이나 견적이 아닙니다. 영어 페이지의 달러 자료는 별도로 조사한 값만 쓰며 원화 가격을 임의 환산하지 않습니다."],
   ["갱신일과 정보의 한계","모델의 자료 갱신일은 저장된 기록을 기준으로 표시합니다. 그 날짜에 모든 정보를 다시 확인했다는 뜻은 아닙니다. 비어 있는 스펙·고질병 항목은 미확인일 수 있으며 문제가 없음을 보증하지 않습니다."],
   ["구매·안전 안내","구매 전 정확한 모델과 제조사의 안내를 확인하고, 상태나 배터리·충전기 호환성이 불확실하면 전문 점검을 받으세요. 일반 검색 결과나 시세 추정치만으로 구매를 결정하지 마세요."]
 ];
 return <main className="mx-auto max-w-3xl px-4 py-10"><h1 className="text-3xl font-bold tracking-tight">{title}</h1><div className="mt-6 space-y-5">{sections.map(([heading,text])=><section key={heading} className="rounded-xl border border-slate-200 p-5"><h2 className="text-lg font-semibold">{heading}</h2><p className="mt-2 leading-relaxed text-muted-foreground">{text}</p></section>)}</div><nav className="mt-8 flex gap-4 text-sm"><a className="underline" href={en?"/en/models":"/models"}>{en?"All models":"전체 모델"}</a><a className="underline" href={en?"/en/guides":"/guides"}>{en?"Buying guides":"구매 가이드"}</a></nav></main>;
}
