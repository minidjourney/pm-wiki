import type { PmCategory, PmModel, RankingSignalScores } from "@/types/database";
import type { LocaleCode } from "@/lib/locale";
import { pickTopByCategory } from "@/lib/retention";

/** 카드가 실제로 읽는 값만 전달한다. 상세 설명·배열은 상세 페이지에 남긴다. */
export type ModelCardData = Pick<
  PmModel,
  | "id"
  | "slug"
  | "category"
  | "manufacturer"
  | "model_name"
  | "model_name_en"
  | "sub_model"
  | "original_price"
  | "used_price_min"
  | "used_price_max"
  | "used_price_min_usd"
  | "used_price_max_usd"
  | "original_price_usd"
  | "range_official"
  | "weight"
  | "motor_power_peak"
  | "max_speed"
  | "battery_capacity"
  | "is_discontinued"
>;

export type HomeCategory = "all" | PmCategory;
export type HomeTopByCategory = Record<HomeCategory, ModelCardData[]>;

export function toModelCard(model: PmModel): ModelCardData {
  return {
    id: model.id,
    slug: model.slug,
    category: model.category,
    manufacturer: model.manufacturer,
    model_name: model.model_name,
    model_name_en: model.model_name_en,
    sub_model: model.sub_model,
    original_price: model.original_price,
    used_price_min: model.used_price_min,
    used_price_max: model.used_price_max,
    used_price_min_usd: model.used_price_min_usd,
    used_price_max_usd: model.used_price_max_usd,
    original_price_usd: model.original_price_usd,
    range_official: model.range_official,
    weight: model.weight,
    motor_power_peak: model.motor_power_peak,
    max_speed: model.max_speed,
    battery_capacity: model.battery_capacity,
    is_discontinued: model.is_discontinued,
  };
}

export type HomeTotals = Record<HomeCategory, number>;

const HOME_CATEGORIES: HomeCategory[] = ["all", "kickboard", "ebike", "scooter", "unicycle"];

/** Cards the home grid shows per filter before "더 보기" (same number as the grid's page size). */
export const HOME_GRID_PAGE = 24;

/**
 * What the home page sends for its model grid: the first page of every filter (all + each
 * category) and the total behind each filter. The rest of the list is fetched from
 * /catalog.json when a visitor presses "더 보기", so the page itself stays small.
 * `models` must already be in grid order; the result keeps that order.
 */
export function initialGrid(models: readonly PmModel[], pageSize: number = HOME_GRID_PAGE): { cards: ModelCardData[]; totals: HomeTotals } {
  const totals = { all: models.length, kickboard: 0, ebike: 0, scooter: 0, unicycle: 0 } as HomeTotals;
  const keep = new Set<number>();
  models.forEach((model, i) => {
    if (i < pageSize) keep.add(i);
    const category = model.category as HomeCategory;
    if (category !== "all" && Object.prototype.hasOwnProperty.call(totals, category)) {
      if (totals[category] < pageSize) keep.add(i);
      totals[category] += 1;
    }
  });
  return { cards: models.filter((_, i) => keep.has(i)).map(toModelCard), totals };
}

export function buildHomePayload(
  models: PmModel[],
  locale: LocaleCode,
  signalsByModelId: Record<string, RankingSignalScores | null | undefined>
) {
  // 기존 정렬 함수·전체 입력·안정 정렬 순서를 그대로 사용한다.
  const topByCategory = {} as HomeTopByCategory;
  for (const category of HOME_CATEGORIES) {
    topByCategory[category] = pickTopByCategory(models, category, {
      locale,
      limit: 10,
      signalsByModelId,
    }).map(toModelCard);
  }
  return { grid: initialGrid(models), topByCategory };
}
