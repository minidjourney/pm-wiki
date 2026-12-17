import type { CategoryStats } from "@/lib/hub-catalog";

/**
 * About page (KO and EN). The five explanatory sections are the reviewed texts and are unchanged.
 * The Korean page adds, around them: a one-paragraph definition of the site, a facts table with
 * the current size of the catalogue (`stats`, from the shared hub list), where each kind of
 * information lives, and how to quote the figures. Nothing here states a fact the site cannot
 * show: the numbers are counted from the published models.
 */
export function AboutSite({locale,stats,byCategory}:{locale:"ko"|"en";stats?:CategoryStats;byCategory?:CategoryStats[]}){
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
 const ko=!en;
 const kinds=(byCategory??[]).filter(c=>c.count>0);
 return <main className="mx-auto max-w-3xl px-4 py-10">
  {ko && <nav aria-label="breadcrumb" className="mb-3 text-xs text-muted-foreground"><ol className="flex flex-wrap items-center gap-1"><li><a href="/" className="hover:text-foreground">홈</a></li><li aria-hidden="true">/</li><li className="text-foreground">소개·시세 기준</li></ol></nav>}
  <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
  {ko && <p className="mt-4 leading-relaxed text-foreground">퍼모위키(Pumo Wiki, www.pmwiki.kr)는 전동킥보드·전기자전거·전동스쿠터·전동 외발휠 같은 퍼스널 모빌리티의 모델별 중고 시세 참고 범위, 스펙, 알려진 고질병, 직거래 체크리스트를 한국어로 정리한 참고 사이트입니다. 위키 소프트웨어 「PmWiki」와는 관계가 없는 별개의 사이트입니다.</p>}
  {ko && stats && stats.count>0 && <section className="mt-6 rounded-xl border border-slate-200 p-5" aria-labelledby="about-facts"><h2 id="about-facts" className="text-lg font-semibold">퍼모위키 한눈에 보기</h2>
   <table className="mt-2 w-full border-collapse text-sm"><caption className="sr-only">퍼모위키 등록 자료 요약</caption><tbody className="divide-y divide-slate-100 dark:divide-slate-800">
    <tr><th scope="row" className="w-[40%] py-2 pr-3 text-left font-medium text-muted-foreground">다루는 종류</th><td className="py-2 font-medium">전동킥보드, 전기자전거, 전동스쿠터, 전동 외발휠</td></tr>
    <tr><th scope="row" className="py-2 pr-3 text-left font-medium text-muted-foreground">등록 모델</th><td className="py-2 font-medium tabular-nums">{stats.count.toLocaleString("ko-KR")}개{kinds.length>0 && <> ({kinds.map(c=>`${c.noun} ${c.count.toLocaleString("ko-KR")}개`).join(", ")})</>}</td></tr>
    <tr><th scope="row" className="py-2 pr-3 text-left font-medium text-muted-foreground">등록 브랜드</th><td className="py-2 font-medium tabular-nums">{stats.brandCount.toLocaleString("ko-KR")}개</td></tr>
    {stats.latestDay && <tr><th scope="row" className="py-2 pr-3 text-left font-medium text-muted-foreground">자료 최근 갱신일</th><td className="py-2 font-medium tabular-nums"><time dateTime={stats.latestDay}>{stats.latestDay}</time> (한국 시간)</td></tr>}
    <tr><th scope="row" className="py-2 pr-3 text-left font-medium text-muted-foreground">모델 페이지에 담는 것</th><td className="py-2 font-medium">중고 시세 참고 범위, 신품가, 스펙, 장단점, 고질병·주의사항, 중고 직거래 체크리스트, 자주 묻는 질문</td></tr>
    <tr><th scope="row" className="py-2 pr-3 text-left font-medium text-muted-foreground">판매 여부</th><td className="py-2 font-medium">판매하지 않음(정보 제공만)</td></tr>
   </tbody></table></section>}
  <div className="mt-6 space-y-5">{sections.map(([heading,text])=><section key={heading} className="rounded-xl border border-slate-200 p-5"><h2 className="text-lg font-semibold">{heading}</h2><p className="mt-2 leading-relaxed text-muted-foreground">{text}</p></section>)}
  {ko && <section className="rounded-xl border border-slate-200 p-5"><h2 className="text-lg font-semibold">어디에서 무엇을 볼 수 있나요</h2><ul className="mt-2 space-y-1.5 leading-relaxed text-muted-foreground">
    <li><a className="py-1 font-medium text-foreground underline" href="/models">전체 모델 목록</a> — 등록된 모든 모델을 종류·브랜드별로 모은 목록</li>
    <li><a className="py-1 font-medium text-foreground underline" href="/brands">브랜드별 모델</a> — 한 브랜드의 모델별 중고 시세 참고 범위와 주요 스펙을 한 표로</li>
    <li>종류별 목록 — <a className="py-1 font-medium text-foreground underline" href="/categories/kickboard">전동킥보드</a>, <a className="py-1 font-medium text-foreground underline" href="/categories/ebike">전기자전거</a>, <a className="py-1 font-medium text-foreground underline" href="/categories/scooter">전동스쿠터</a>, <a className="py-1 font-medium text-foreground underline" href="/categories/unicycle">전동 외발휠</a></li>
    <li><a className="py-1 font-medium text-foreground underline" href="/guides">구매 가이드</a> — 중고 구매 체크리스트와 모델 비교 방법</li>
  </ul></section>}
  {ko && <section className="rounded-xl border border-slate-200 p-5"><h2 className="text-lg font-semibold">퍼모위키 자료를 인용할 때</h2><p className="mt-2 leading-relaxed text-muted-foreground">수치를 인용할 때는 해당 모델 페이지 주소와 그 페이지에 표시된 자료 갱신일을 함께 적어 주세요. 중고 시세는 실제 거래 가격이 아니라 「참고 범위」로 표기해 주세요. 종류별 중앙값은 등록 모델 가운데 그 값이 확인된 모델만으로 계산한 값이며, 시세 중앙값은 참고 범위의 아래쪽 값과 위쪽 값 각각의 중앙값입니다.</p></section>}
  </div><nav className="mt-8 flex gap-4 text-sm"><a className="py-1 underline" href={en?"/en/models":"/models"}>{en?"All models":"전체 모델"}</a><a className="py-1 underline" href={en?"/en/guides":"/guides"}>{en?"Buying guides":"구매 가이드"}</a></nav></main>;
}
