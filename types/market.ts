import type { ConditionCode } from "./catalog";

/**
 * asking   – what a seller is requesting (listing)
 * sold     – a completed transaction
 * estimate – a reference value published by a source (not a transaction)
 */
export type PriceType = "asking" | "sold" | "estimate";

/** Where the price was observed. MY prices are never inferred from other regions. */
export type MarketRegion = "MY" | "INTL";

export type Confidence = "high" | "medium" | "low";

export type SourceKind = "sample" | "api" | "feed" | "marketplace" | "manual";

export interface DataSource {
  id: string;
  name: string;
  kind: SourceKind;
  region: MarketRegion;
  url: string | null;
  /** True for illustrative data that must never be shown as real. */
  isSample: boolean;
}

export interface PriceRecord {
  id: string;
  variantId: string;
  sourceId: string;
  priceType: PriceType;
  region: MarketRegion;
  /** Amount in `currency` major units (e.g. 12.5 = RM12.50). */
  amount: number;
  currency: string;
  condition: ConditionCode;
  /** ISO timestamp the observation was collected. */
  collectedAt: string;
  isSample: boolean;
  url: string | null;
}

/** How an estimate was derived, from strongest to weakest evidence. */
export type EstimateBasis = "my-sold" | "my-asking" | "intl-reference" | "none";

export interface AskingStats {
  lowest: number;
  average: number;
  highest: number;
  count: number;
}

export interface MarketSummary {
  variantId: string;
  condition: ConditionCode;
  /** Estimated market price in MYR, or null when unavailable. */
  estimateMyr: number | null;
  basis: EstimateBasis;
  confidence: Confidence | null;
  /** Malaysian asking prices in MYR over the asking window. */
  asking: AskingStats | null;
  /** Count of Malaysian sold records over the sold window. */
  soldCount: number;
  lastSoldMyr: number | null;
  /** Change of the estimate over the movement window, in percent. */
  changePct: number | null;
  /** Newest observation used, ISO timestamp. */
  asOf: string | null;
  isSample: boolean;
  isStale: boolean;
}

export interface PricePoint {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  valueMyr: number;
}
