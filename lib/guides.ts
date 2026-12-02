import type { LocaleCode } from "@/lib/locale";

export type GuideSection = {
  id: string;
  title: { ko: string; en: string };
  paragraphs: { ko: string[]; en: string[] };
  checklist?: { ko: string[]; en: string[] };
};

export type Guide = {
  slug: string;
  title: { ko: string; en: string };
  description: { ko: string; en: string };
  publishedAt: string;
  /** Markdown body under repo root (KO editorial). */
  markdownPath?: string;
  /** Model slugs for RelatedModels rail. */
  relatedModelSlugs: string[];
  /** Optional topic chips on guides index cards. */
  tags?: string[];
  sections: GuideSection[];
};

export const GUIDES: Guide[] = [
  {
    slug: "compare-mobility-models",
    title: {ko:"전동킥보드·전기자전거 구매 전 모델 비교하는 법",en:"How to compare electric mobility models before buying"},
    description: {ko:"용도, 무게, 주행거리, 가격과 자료의 한계를 기준으로 후보 모델을 비교하는 방법입니다.",en:"Compare shortlisted e-kickboards and e-bikes by use case, weight, range, price and data availability."},
    publishedAt: "2026-12-02",
    relatedModelSlugs: ["ninebot-max-g2","ninebot-max-g30-36v-15ah"],
    tags: ["모델 비교","구매 가이드"],
    sections: [
      {id:"start",title:{ko:"사용 목적부터 정하기",en:"Start with your use case"},paragraphs:{ko:["출퇴근 거리, 보관 공간, 들고 옮겨야 하는 횟수부터 적어 보세요. 제품마다 장점이 다르므로 한 가지 숫자로 순위를 정하기보다 실제 필요한 조건을 먼저 정하면 비교가 쉬워집니다.","홈에서 종류를 선택한 뒤 모델 카드의 비교 버튼으로 후보를 두 개 이상 모아 비교해 보세요."],en:["Write down your commute distance, storage space and how often you need to carry the vehicle. Start with real requirements rather than ranking every model by a single number.","Choose a category on the home page, then add at least two models using their comparison controls."]}},
      {id:"specs",title:{ko:"같은 기준의 스펙 비교",en:"Compare like-for-like specifications"},paragraphs:{ko:["공식 주행거리와 실제 이용 환경의 주행거리는 같은 값이 아닙니다. 무게도 배터리 포함 여부와 제품 구성에 따라 달라질 수 있으므로 제조사가 표시한 단위와 조건을 확인하세요.","공란은 미확인 정보로 취급하고, 비교에 중요한 항목이라면 제조사의 정확한 모델 자료를 우선 확인하세요."],en:["An official range figure and real-world range are not the same measurement. Weight can also depend on included equipment; check the manufacturer's units and stated conditions.","Treat empty fields as unknown. Verify important specifications against documentation for the exact model."]}},
      {id:"price",title:{ko:"시세 범위는 참고 자료로",en:"Read price ranges as reference information"},paragraphs:{ko:["퍼모위키의 중고 시세는 실제 거래 완료 금액이 아니라 참고 범위일 수 있습니다. 판매자가 제시한 가격을 같은 연식·구성의 다른 매물과 대조하고, 수리 이력과 포함 구성품을 확인하세요.","국내 원화 시세와 별도로 조사된 달러 시세는 서로 다른 시장의 자료입니다. 가격을 바로 비교하거나 환산하여 같은 시세라고 판단하지 마세요."],en:["Used-price bands are reference estimates, not verified transaction prices. Compare asking prices with listings for the same year and configuration, and ask about repair history and included accessories.","Korean-won estimates and independently researched USD estimates refer to different markets. Do not treat currency conversion as evidence that two markets have the same price."]}},
      {id:"condition",title:{ko:"상태와 호환성 확인",en:"Confirm condition and compatibility"},paragraphs:{ko:["정확한 모델명과 제조사 정보를 확인하고, 판매자 설명과 점검 기록을 대조하세요. 고질병 목록이 없다는 이유만으로 문제가 없다고 판단하지 않습니다.","충전기나 배터리 호환성이 불분명하거나 손상이 의심되면 직접 분해·시험하지 말고 제조사 또는 자격 있는 정비 전문가에게 점검을 의뢰하세요."],en:["Confirm the exact model and compare the seller's description with maintenance records. An empty known-issues list does not show that a model has no problems.","If battery or charger compatibility is uncertain or damage is suspected, do not disassemble or test the equipment yourself. Seek the manufacturer or a qualified service technician."]}},
      {id:"decision",title:{ko:"후보를 줄이고 다시 확인하기",en:"Narrow the shortlist and verify"},paragraphs:{ko:["비교표에서 자신에게 중요한 항목부터 확인하세요. 필요한 값이 여러 곳에서 서로 다르면 기록하고, 최종 구매 전에 정확한 모델과 최신 제조사 자료로 다시 검토하는 것이 좋습니다."],en:["Prioritize the fields that matter for your use. Note disagreements between sources and verify the exact configuration against current manufacturer documentation before committing to a purchase."]}}
    ],
  },
  {
    slug: "used-electric-kickboard-checklist",
    title: {
      ko: "중고 전동킥보드 살 때 체크리스트",
      en: "Used Electric Kickboard Buying Checklist",
    },
    description: {
      ko: "당근·중고나라 직거래 기준으로 배터리 Wh·제조일·공유킥 출신·시승·레드플래그를 순서대로 확인하는 구매 가이드. 시세는 모델 페이지 밴드로 대조하세요.",
      en: "A practical used e-kickboard buying checklist — battery Wh & age, shared-fleet origins, test ride, red flags, and how to read pmwiki price bands.",
    },
    publishedAt: "2026-09-21",
    markdownPath: "content/guides/used-electric-kickboard-checklist.md",
    relatedModelSlugs: [
      "ninebot-max-g2",
      "ninebot-max-g30-36v-15ah",
      "dualtron-mini-special-52v-21ah",
      "dualtron-togo-pro-48v-15ah",
      "xiaomi-electric-scooter-4-ultra-46-8v-12ah",
    ],
    tags: ["중고", "킥보드", "체크리스트"],
    sections: [],
  },
];

export function listGuides(): Guide[] {
  return GUIDES;
}

export function getGuide(slug: string): Guide | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

export function guidePath(slug: string, locale: LocaleCode = "ko"): string {
  const base = `/guides/${slug}`;
  return locale === "en" ? `/en${base}` : base;
}

export function guidesIndexPath(locale: LocaleCode = "ko"): string {
  return locale === "en" ? "/en/guides" : "/guides";
}
