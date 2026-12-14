import type { ConditionCode } from "@/types/catalog";
import type { MarketSummary, PricePoint } from "@/types/market";
import type { CollectionEntry } from "@/types/user-data";

export const valuationKey = (variantId: string, condition: ConditionCode) => `${variantId}|${condition}`;

export interface CollectionTotals {
  /** Sum of qty × estimate for entries that have an estimate. */
  valueMyr: number;
  /** Sum of qty × purchase price for entries with a purchase price. */
  investedMyr: number;
  /** Value − cost, only over entries that have BOTH a cost and an estimate. */
  unrealisedMyr: number;
  unrealisedPct: number | null;
  /** Cost and value over only the entries that have both (the basis of gain/loss). */
  comparableCostMyr: number;
  comparableValueMyr: number;
  totalCards: number;
  uniqueCards: number;
  /** Copies with no market estimate (excluded from value). */
  unvaluedCards: number;
  /** Copies with no purchase price (excluded from P/L). */
  uncostedCards: number;
  staleCards: number;
  usesSampleData: boolean;
}

export function collectionTotals(
  entries: CollectionEntry[],
  summaries: Map<string, MarketSummary>,
): CollectionTotals {
  let valueMyr = 0;
  let investedMyr = 0;
  let comparableValue = 0;
  let comparableCost = 0;
  let totalCards = 0;
  let unvaluedCards = 0;
  let uncostedCards = 0;
  let staleCards = 0;
  let usesSampleData = false;
  const unique = new Set<string>();

  for (const e of entries) {
    const s = summaries.get(valuationKey(e.variantId, e.condition));
    const estimate = s?.estimateMyr ?? null;
    totalCards += e.quantity;
    unique.add(e.variantId);
    if (estimate === null) unvaluedCards += e.quantity;
    else valueMyr += estimate * e.quantity;
    if (s?.isStale) staleCards += e.quantity;
    if (s?.isSample) usesSampleData = true;
    if (e.purchasePriceMyr === null) uncostedCards += e.quantity;
    else investedMyr += e.purchasePriceMyr * e.quantity;
    if (estimate !== null && e.purchasePriceMyr !== null) {
      comparableValue += estimate * e.quantity;
      comparableCost += e.purchasePriceMyr * e.quantity;
    }
  }

  const unrealisedMyr = comparableValue - comparableCost;
  return {
    valueMyr,
    investedMyr,
    unrealisedMyr,
    unrealisedPct: comparableCost > 0 ? (unrealisedMyr / comparableCost) * 100 : null,
    comparableCostMyr: comparableCost,
    comparableValueMyr: comparableValue,
    totalCards,
    uniqueCards: unique.size,
    unvaluedCards,
    uncostedCards,
    staleCards,
    usesSampleData,
  };
}

/**
 * Value of current holdings over time: for each date, Σ qty × last known
 * estimate on or before that date. Entries without history contribute
 * nothing until their first point.
 */
export function holdingsValueSeries(
  entries: CollectionEntry[],
  series: Map<string, PricePoint[]>,
): PricePoint[] {
  const dates = new Set<string>();
  for (const e of entries) for (const p of series.get(valuationKey(e.variantId, e.condition)) ?? []) dates.add(p.date);
  const sortedDates = [...dates].sort();
  if (sortedDates.length === 0) return [];

  const totals = new Map<string, number>(sortedDates.map((d) => [d, 0]));
  for (const e of entries) {
    const points = series.get(valuationKey(e.variantId, e.condition)) ?? [];
    if (points.length === 0) continue;
    let i = 0;
    let last: number | null = null;
    for (const d of sortedDates) {
      while (i < points.length && points[i].date <= d) last = points[i++].valueMyr;
      if (last !== null) totals.set(d, (totals.get(d) ?? 0) + last * e.quantity);
    }
  }
  return sortedDates.map((date) => ({ date, valueMyr: totals.get(date) ?? 0 }));
}
