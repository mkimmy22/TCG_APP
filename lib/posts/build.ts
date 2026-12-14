import { languageShort } from "@/lib/catalog/reference";
import type { CardSlim, ConditionCode, LanguageCode } from "@/types/catalog";
import type { MarketSummary } from "@/types/market";
import type { Priority } from "@/types/user-data";
import type { PostItem } from "./types";

export interface PostItemSource {
  key: string;
  card: CardSlim;
  language: LanguageCode;
  variantLabel: string;
  summary: MarketSummary | null;
  condition: ConditionCode;
  quantity: number;
  priceMyr: number | null;
  priority?: Priority;
}

/** Shape resolved catalog + market data into a post line. Used by the browser and the image route. */
export function buildPostItem(src: PostItemSource): PostItem {
  return {
    key: src.key,
    cardName: src.card.name,
    setCode: src.card.setCode,
    number: src.card.number,
    language: languageShort(src.language),
    // Labels are "Language · Edition · Finish"; language is shown separately.
    variantExtra: src.variantLabel.split(" · ").slice(1).join(" · "),
    condition: src.condition,
    quantity: src.quantity,
    priceMyr: src.priceMyr,
    marketMyr: src.summary?.estimateMyr ?? null,
    marketBasis: src.summary?.basis ?? "none",
    marketIsSample: src.summary?.isSample ?? false,
    imageUrl: src.card.imageUrl,
    franchiseName: src.card.franchiseName,
    franchiseColor: src.card.franchiseColor,
    priority: src.priority,
  };
}

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

/** High priority first, then by most recently added order preserved. */
export function sortByPriority<T extends { priority?: Priority }>(items: T[]): T[] {
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => PRIORITY_RANK[a.item.priority ?? "medium"] - PRIORITY_RANK[b.item.priority ?? "medium"] || a.i - b.i)
    .map((x) => x.item);
}
