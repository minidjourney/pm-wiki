/**
 * /llms.txt: a plain-text guide to the site for AI assistants and other automated readers
 * (the llmstxt.org layout: a title, a one-paragraph summary, then link lists).
 *
 * Everything in it is either a fixed statement the About page already makes or a number counted
 * from the published models (lib/hub-catalog.ts). Nothing is estimated here.
 * Pure module (no Next/Supabase imports): tested with plain `node --test`.
 */
import type { BrandHub, CategoryStats } from "@/lib/hub-catalog";
import { INDEXABLE_BRAND_MIN } from "@/lib/hub-catalog";

type GuideLink = { path: string; title: string; description: string };

/** One line of text: line breaks and runs of spaces collapsed, square brackets removed (link syntax). */
function line(value: string): string {
  return value.replace(/[\r\n\t ]+/g, " ").replace(/[\[\]]/g, "").trim();
}

const BRAND_LIMIT = 40;

export function buildLlmsTxt(input: {
  siteUrl: string;
  site: CategoryStats;
  categories: readonly CategoryStats[];
  hubs: readonly BrandHub[];
  guides: readonly GuideLink[];
}): string {
  const { siteUrl, site, categories, hubs, guides } = input;
  const n = (value: number) => value.toLocaleString("ko-KR");
  const kinds = categories.filter((c) => c.count > 0);
  const brands = hubs.filter((hub) => hub.total >= INDEXABLE_BRAND_MIN).slice(0, BRAND_LIMIT);
  const out: string[] = [];

  out.push("# 퍼모위키 (Pumo Wiki)");
  out.push("");
  out.push(
    `> 퍼모위키(www.pmwiki.kr)는 전동킥보드·전기자전거·전동스쿠터·전동 외발휠의 모델별 중고 시세 참고 범위, 스펙, 알려진 고질병, 중고 직거래 체크리스트를 한국어로 정리한 참고 사이트입니다. 등록 모델 ${n(site.count)}개, 브랜드 ${n(site.brandCount)}개${site.latestDay ? `, 자료 최근 갱신일 ${site.latestDay}(한국 시간)` : ""}. 모델을 판매하지 않습니다. 위키 소프트웨어 PmWiki와는 관계가 없습니다.`
  );
  out.push("");
  out.push("자료를 읽고 인용할 때 알아 둘 점:");
  out.push("");
  out.push("- 중고 시세는 참고용 추정 범위이며 실제 거래 완료 가격이나 견적이 아닙니다. 「참고 범위」로 표기해 주세요.");
  out.push("- 공식 주행거리는 제조사 표기 값이며 실제 주행거리와 다를 수 있습니다.");
  out.push("- 비어 있는 스펙·고질병 항목은 아직 확인하지 못한 값이며, 문제가 없다는 뜻이 아닙니다.");
  out.push("- 종류별 중앙값은 그 값이 확인된 등록 모델만으로 계산합니다. 시세 중앙값은 참고 범위의 아래쪽 값과 위쪽 값 각각의 중앙값입니다.");
  out.push("- 수치를 인용할 때는 해당 모델 페이지 주소와 그 페이지의 자료 갱신일을 함께 적어 주세요.");
  out.push(`- 모델 페이지 주소는 ${siteUrl}/models/<모델 주소 이름> 형식입니다. 전체 주소는 ${siteUrl}/sitemap.xml 에 있습니다.`);
  out.push("");

  out.push("## 주요 페이지");
  out.push("");
  out.push(`- [전체 모델 목록](${siteUrl}/models): 등록된 모든 모델을 종류·브랜드별로 모은 목록`);
  out.push(`- [브랜드별 모델](${siteUrl}/brands): 브랜드마다 모델별 중고 시세 참고 범위와 주요 스펙을 한 표로 정리`);
  out.push(`- [소개 · 자료 및 시세 기준](${siteUrl}/about): 자료를 모으는 기준, 시세를 읽는 방법, 정보의 한계`);
  out.push("");

  if (kinds.length) {
    out.push("## 종류별 목록");
    out.push("");
    for (const c of kinds) {
      const used = c.used ? `, 중고 시세 참고 범위 중앙값 ${n(c.used.lowMedian)}원~${n(c.used.highMedian)}원(${n(c.used.n)}개 기준)` : "";
      out.push(`- [${line(c.noun)}](${siteUrl}/categories/${c.category}): 모델 ${n(c.count)}개, 브랜드 ${n(c.brandCount)}개${used}`);
    }
    out.push("");
  }

  if (guides.length) {
    out.push("## 구매 가이드");
    out.push("");
    for (const g of guides) out.push(`- [${line(g.title)}](${siteUrl}${g.path}): ${line(g.description)}`);
    out.push("");
  }

  if (brands.length) {
    out.push("## 브랜드");
    out.push("");
    for (const hub of brands) {
      const split = hub.categories.map((c) => `${c.noun} ${n(c.models.length)}개`).join(", ");
      out.push(`- [${line(hub.label)}${hub.latin ? ` (${line(hub.latin)})` : ""}](${siteUrl}${hub.path}): 모델 ${n(hub.total)}개 — ${split}`);
    }
    out.push("");
  }

  out.push("## 그 밖의 자료");
  out.push("");
  out.push(`- [사이트맵](${siteUrl}/sitemap.xml): 검색에 제공하는 모든 페이지 주소와 수정일`);
  out.push(`- [RSS](${siteUrl}/rss.xml): 최근 갱신된 모델`);
  out.push("");
  return out.join("\n");
}
