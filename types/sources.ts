/**
 * Shapes returned by external catalog adapters in /lib/sources before they
 * are imported into the catalog tables.
 */
export interface SourceCardSet {
  id: string;
  name: string;
  code: string | null;
  series: string | null;
  printedTotal: number | null;
  releaseDate: string | null;
}

export interface SourceCard {
  id: string;
  franchiseId: string;
  name: string;
  number: string;
  rarity: string | null;
  language: "en" | "ja";
  set: SourceCardSet;
  imageUrl: string | null;
  imageUrlLarge: string | null;
  externalIds: Record<string, string>;
}

export interface SourceCardQuery {
  name?: string;
  set?: string;
  number?: string;
  page?: number;
}

export interface SourceCardPage {
  cards: SourceCard[];
  page: number;
  pageSize: number;
  totalCount: number;
}
