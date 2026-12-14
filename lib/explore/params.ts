import { DEFAULT_CONDITION, isCondition, isLanguage } from "@/lib/catalog/reference";
import { SORT_OPTIONS, type CardSearchParams, type SortOption } from "@/lib/data/types";

export const EXPLORE_PAGE_SIZE = 24;

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return v?.trim() || undefined;
}

/** Parse /explore query-string params into validated search params. */
export function parseExploreParams(raw: RawParams): CardSearchParams {
  const condition = first(raw.condition);
  const language = first(raw.lang);
  const sort = first(raw.sort);
  const page = Number(first(raw.page));
  return {
    q: first(raw.q)?.slice(0, 100),
    franchise: first(raw.franchise),
    set: first(raw.set),
    rarity: first(raw.rarity),
    language: isLanguage(language) ? language : undefined,
    condition: isCondition(condition) ? condition : DEFAULT_CONDITION,
    sort: SORT_OPTIONS.some((o) => o.value === sort) ? (sort as SortOption) : "relevance",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: EXPLORE_PAGE_SIZE,
  };
}

/** Build an /explore URL, dropping defaults so URLs stay short and shareable. */
export function exploreHref(params: Partial<CardSearchParams>): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.franchise) sp.set("franchise", params.franchise);
  if (params.set) sp.set("set", params.set);
  if (params.rarity) sp.set("rarity", params.rarity);
  if (params.language) sp.set("lang", params.language);
  if (params.condition && params.condition !== DEFAULT_CONDITION) sp.set("condition", params.condition);
  if (params.sort && params.sort !== "relevance") sp.set("sort", params.sort);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/explore?${qs}` : "/explore";
}

export function hasActiveFilters(p: CardSearchParams): boolean {
  return Boolean(p.q || p.set || p.rarity || p.language || p.condition !== DEFAULT_CONDITION || p.sort !== "relevance");
}
