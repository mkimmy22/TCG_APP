export type Game = "pokemon" | "one-piece" | "gundam";

export type CardLanguage = "en" | "jp";

export interface CardSet {
  id: string;
  name: string;
  /** Short set code printed on cards / used in trading, e.g. "SVI". */
  code: string | null;
  series: string | null;
  printedTotal: number | null;
  releaseDate: string | null;
}

/** A card normalized from any data source. Mirrors the `cards` table shape. */
export interface Card {
  id: string;
  game: Game;
  name: string;
  number: string;
  rarity: string | null;
  language: CardLanguage;
  set: CardSet;
  imageUrl: string | null;
  imageUrlLarge: string | null;
  externalIds: Record<string, string>;
}

export interface CardSearchQuery {
  name?: string;
  /** Set name, set id, or set code. */
  set?: string;
  number?: string;
  page?: number;
}

export interface CardSearchResult {
  cards: Card[];
  page: number;
  pageSize: number;
  totalCount: number;
}
