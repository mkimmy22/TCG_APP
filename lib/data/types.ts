import type {
  CardSet,
  CardVariant,
  CardWithRelations,
  ConditionCode,
  Franchise,
  LanguageCode,
} from "@/types/catalog";
import type { DataSource, MarketSummary, PricePoint, PriceRecord } from "@/types/market";

export const SORT_OPTIONS = [
  { value: "relevance", label: "Relevance" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "change-desc", label: "Biggest movers" },
  { value: "newest", label: "Newest sets" },
] as const;

export type SortOption = (typeof SORT_OPTIONS)[number]["value"];

export interface CardSearchParams {
  q?: string;
  franchise?: string;
  set?: string;
  rarity?: string;
  language?: LanguageCode;
  /** Condition used for the price shown on each result. */
  condition: ConditionCode;
  sort: SortOption;
  page: number;
  pageSize: number;
}

/** A card as shown in lists: its preferred variant and that variant's summary. */
export interface CardListing {
  card: CardWithRelations;
  variant: CardVariant;
  summary: MarketSummary;
}

export interface CardSearchResult {
  items: CardListing[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CardFacets {
  sets: CardSet[];
  rarities: string[];
  languages: LanguageCode[];
}

/** Read access to the card catalog. Implemented by seed data today, Supabase later. */
export interface CatalogRepository {
  listFranchises(): Promise<Franchise[]>;
  getFranchise(id: string): Promise<Franchise | null>;
  getFacets(franchiseId?: string): Promise<CardFacets>;
  searchCards(params: CardSearchParams): Promise<CardSearchResult>;
  getCard(id: string): Promise<CardWithRelations | null>;
  /** Resolve variants (with their cards) by id, e.g. for a user's collection. */
  getVariants(ids: string[]): Promise<{ variant: CardVariant; card: CardWithRelations }[]>;
}

/** Read access to market price data. */
export interface MarketRepository {
  listSources(): Promise<DataSource[]>;
  getPriceRecords(variantId: string): Promise<PriceRecord[]>;
  getSummary(variantId: string, condition: ConditionCode): Promise<MarketSummary>;
  getSummaries(keys: { variantId: string; condition: ConditionCode }[]): Promise<MarketSummary[]>;
  getSeries(variantId: string, condition: ConditionCode, days: number): Promise<{ points: PricePoint[]; basis: MarketSummary["basis"] }>;
  /** Biggest movers among variants with enough data, by absolute change. */
  getMovers(limit: number, franchiseId?: string): Promise<CardListing[]>;
}
