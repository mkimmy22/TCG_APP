import type { PostItem, PostSize, PostTemplate, PriceMode } from "./types";

/**
 * Pagination and totals shared by the browser (page count, text) and the
 * image route (rendering), so both always agree.
 */

/** Cards per page for grid/list layouts at each size. Tuned for legibility at 1080px wide. */
const CAPACITY: Record<"grid" | "list", Record<PostSize, number>> = {
  grid: { square: 4, portrait: 8, story: 12 },
  list: { square: 6, portrait: 8, story: 12 },
};

/** Showcase: up to 3 hero cards plus this many list rows on the first page. */
const SHOWCASE_ROWS: Record<PostSize, number> = { square: 0, portrait: 2, story: 5 };
export const MAX_HEROES = 3;

export interface PostPage {
  layout: "grid" | "list" | "showcase";
  /** Large cards (showcase only). */
  heroes: PostItem[];
  items: PostItem[];
}

export function capacity(layout: "grid" | "list", size: PostSize): number {
  return CAPACITY[layout][size];
}

/**
 * Split items into pages. Showcase puts the first 1–3 cards on page one as
 * heroes; overflow continues as list pages so 20+ cards stay legible.
 */
export function paginate(items: PostItem[], template: PostTemplate, size: PostSize): PostPage[] {
  if (items.length === 0) return [{ layout: template === "grid" ? "grid" : "list", heroes: [], items: [] }];

  const pages: PostPage[] = [];
  let rest = items;
  let layout: "grid" | "list" = template === "grid" ? "grid" : "list";

  if (template === "showcase") {
    const heroes = rest.slice(0, MAX_HEROES);
    rest = rest.slice(heroes.length);
    const rows = rest.slice(0, SHOWCASE_ROWS[size]);
    rest = rest.slice(rows.length);
    pages.push({ layout: "showcase", heroes, items: rows });
    layout = "list";
  }

  const per = capacity(layout, size);
  for (let i = 0; i < rest.length; i += per) {
    pages.push({ layout, heroes: [], items: rest.slice(i, i + per) });
  }
  return pages;
}

export interface PostTotal {
  /** Σ qty × price shown, or null when the mode shows no prices. */
  totalMyr: number | null;
  /** Copies without a price under this mode (excluded from the total). */
  unpricedCount: number;
  totalCards: number;
  /** True when the total includes sample market references. */
  includesSample: boolean;
}

/** The per-copy price a mode uses for totals: own price, market, or own-then-market. */
export function priceForTotal(item: PostItem, mode: PriceMode): number | null {
  switch (mode) {
    case "own":
      return item.priceMyr;
    case "market":
      return item.marketMyr;
    case "both":
      return item.priceMyr ?? item.marketMyr;
    case "none":
      return null;
  }
}

export function postTotal(items: PostItem[], mode: PriceMode): PostTotal {
  let total = 0;
  let unpriced = 0;
  let cards = 0;
  let includesSample = false;
  for (const item of items) {
    cards += item.quantity;
    const p = priceForTotal(item, mode);
    if (p === null) {
      unpriced += item.quantity;
      continue;
    }
    total += p * item.quantity;
    if (item.marketIsSample && p === item.marketMyr && item.priceMyr === null) includesSample = true;
    if (item.marketIsSample && mode === "market") includesSample = true;
  }
  return {
    totalMyr: mode === "none" ? null : total,
    unpricedCount: mode === "none" ? 0 : unpriced,
    totalCards: cards,
    includesSample,
  };
}

/** True when the post will show any sample-derived market price. */
export function showsSampleMarket(items: PostItem[], mode: PriceMode): boolean {
  if (mode !== "market" && mode !== "both") return false;
  return items.some((i) => i.marketIsSample && i.marketMyr !== null);
}

/** Unique franchise names in item order, e.g. "Pokémon · One Piece". */
export function franchiseSummary(items: PostItem[]): string {
  return [...new Set(items.map((i) => i.franchiseName))].join(" · ");
}
