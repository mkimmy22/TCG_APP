import type { ConditionCode } from "@/types/catalog";
import type {
  AskingStats,
  Confidence,
  EstimateBasis,
  MarketSummary,
  PricePoint,
  PriceRecord,
} from "@/types/market";
import { toMyr, UnsupportedCurrencyError } from "@/lib/currency/fx";

/**
 * Market data service: turns raw PriceRecords into the numbers the UI shows.
 * Pure functions only, so the same logic runs against sample data today and
 * real feeds later.
 *
 * Estimate rules (strongest evidence first, Malaysia before international):
 *  1. ≥ 3 Malaysian sold records in the last 30 days → median sold price
 *  2. ≥ 2 Malaysian asking prices in the last 14 days → median asking price
 *  3. An international reference in the last 30 days → converted to MYR and
 *     labelled as international (never presented as a Malaysian price)
 *  4. Otherwise: unavailable
 */

const DAY_MS = 24 * 60 * 60 * 1000;
export const SOLD_WINDOW_DAYS = 30;
export const ASKING_WINDOW_DAYS = 14;
export const INTL_WINDOW_DAYS = 30;
export const MOVEMENT_WINDOW_DAYS = 30;
export const STALE_AFTER_DAYS = 7;
const MIN_SOLD = 3;
const MIN_ASKING = 2;

export interface Estimate {
  valueMyr: number;
  basis: Exclude<EstimateBasis, "none">;
  confidence: Confidence;
  sampleSize: number;
  isSample: boolean;
}

export function median(values: number[]): number {
  if (values.length === 0) throw new Error("median of empty list");
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function safeMyr(r: PriceRecord): number | null {
  try {
    return toMyr(r.amount, r.currency);
  } catch (err) {
    if (err instanceof UnsupportedCurrencyError) return null;
    throw err;
  }
}

function within(r: PriceRecord, at: number, days: number): boolean {
  const t = Date.parse(r.collectedAt);
  return t <= at && t > at - days * DAY_MS;
}

function myrValues(records: PriceRecord[]): { values: number[]; isSample: boolean } {
  const values: number[] = [];
  let isSample = false;
  for (const r of records) {
    const v = safeMyr(r);
    if (v === null) continue;
    values.push(v);
    isSample ||= r.isSample;
  }
  return { values, isSample };
}

function soldEstimate(records: PriceRecord[], at: number): Estimate | null {
  const { values, isSample } = myrValues(
    records.filter((r) => r.region === "MY" && r.priceType === "sold" && within(r, at, SOLD_WINDOW_DAYS)),
  );
  if (values.length < MIN_SOLD) return null;
  return {
    valueMyr: median(values),
    basis: "my-sold",
    confidence: values.length >= 8 ? "high" : "medium",
    sampleSize: values.length,
    isSample,
  };
}

function askingEstimate(records: PriceRecord[], at: number): Estimate | null {
  const { values, isSample } = myrValues(
    records.filter((r) => r.region === "MY" && r.priceType === "asking" && within(r, at, ASKING_WINDOW_DAYS)),
  );
  if (values.length < MIN_ASKING) return null;
  return { valueMyr: median(values), basis: "my-asking", confidence: "low", sampleSize: values.length, isSample };
}

function intlEstimate(records: PriceRecord[], at: number): Estimate | null {
  const latest = records
    .filter((r) => r.region === "INTL" && r.priceType === "estimate" && within(r, at, INTL_WINDOW_DAYS))
    .sort((a, b) => Date.parse(b.collectedAt) - Date.parse(a.collectedAt));
  for (const r of latest) {
    const v = safeMyr(r);
    if (v !== null) {
      return { valueMyr: v, basis: "intl-reference", confidence: "low", sampleSize: 1, isSample: r.isSample };
    }
  }
  return null;
}

const ESTIMATORS: Record<Estimate["basis"], (r: PriceRecord[], at: number) => Estimate | null> = {
  "my-sold": soldEstimate,
  "my-asking": askingEstimate,
  "intl-reference": intlEstimate,
};

/** Best available estimate at time `at`, optionally restricted to one basis. */
export function estimateAt(
  records: PriceRecord[],
  at: number,
  basis?: Estimate["basis"],
): Estimate | null {
  if (basis) return ESTIMATORS[basis](records, at);
  return soldEstimate(records, at) ?? askingEstimate(records, at) ?? intlEstimate(records, at);
}

export function askingStats(records: PriceRecord[], at: number): AskingStats | null {
  const { values } = myrValues(
    records.filter((r) => r.region === "MY" && r.priceType === "asking" && within(r, at, ASKING_WINDOW_DAYS)),
  );
  if (values.length === 0) return null;
  return {
    lowest: Math.min(...values),
    highest: Math.max(...values),
    average: values.reduce((s, v) => s + v, 0) / values.length,
    count: values.length,
  };
}

function latestTime(records: PriceRecord[]): number | null {
  let latest: number | null = null;
  for (const r of records) {
    const t = Date.parse(r.collectedAt);
    if (latest === null || t > latest) latest = t;
  }
  return latest;
}

/**
 * Summarise one variant + condition. Windows are anchored at the newest
 * observation, so sparse or old data yields "last known" values that are
 * flagged stale relative to `now` rather than silently disappearing.
 */
export function summarize(
  variantId: string,
  allRecords: PriceRecord[],
  condition: ConditionCode,
  now: Date = new Date(),
): MarketSummary {
  const records = allRecords.filter((r) => r.variantId === variantId && r.condition === condition);
  const anchor = latestTime(records);

  if (anchor === null) {
    return {
      variantId, condition, estimateMyr: null, basis: "none", confidence: null, asking: null,
      soldCount: 0, lastSoldMyr: null, changePct: null, asOf: null, isSample: false, isStale: false,
    };
  }

  const current = estimateAt(records, anchor);
  let changePct: number | null = null;
  if (current) {
    const previous = estimateAt(records, anchor - MOVEMENT_WINDOW_DAYS * DAY_MS, current.basis);
    if (previous && previous.valueMyr > 0) {
      changePct = ((current.valueMyr - previous.valueMyr) / previous.valueMyr) * 100;
    }
  }

  const sold = records
    .filter((r) => r.region === "MY" && r.priceType === "sold" && within(r, anchor, SOLD_WINDOW_DAYS))
    .sort((a, b) => Date.parse(b.collectedAt) - Date.parse(a.collectedAt));

  return {
    variantId,
    condition,
    estimateMyr: current?.valueMyr ?? null,
    basis: current?.basis ?? "none",
    confidence: current?.confidence ?? null,
    asking: askingStats(records, anchor),
    soldCount: sold.length,
    lastSoldMyr: sold[0] ? safeMyr(sold[0]) : null,
    changePct,
    asOf: new Date(anchor).toISOString(),
    isSample: records.some((r) => r.isSample),
    isStale: now.getTime() - anchor > STALE_AFTER_DAYS * DAY_MS,
  };
}

/**
 * Daily estimate series for charts, using a single basis so the line never
 * jumps between evidence types. Days without enough evidence are omitted.
 */
export function priceSeries(
  variantId: string,
  allRecords: PriceRecord[],
  condition: ConditionCode,
  basis: Estimate["basis"],
  days: number,
): PricePoint[] {
  const records = allRecords.filter((r) => r.variantId === variantId && r.condition === condition);
  const anchor = latestTime(records);
  if (anchor === null) return [];
  const endOfDay = Math.floor(anchor / DAY_MS) * DAY_MS + DAY_MS - 1;
  const points: PricePoint[] = [];
  for (let d = days - 1; d >= 0; d--) {
    const at = endOfDay - d * DAY_MS;
    const e = estimateAt(records, at, basis);
    if (e) points.push({ date: new Date(at).toISOString().slice(0, 10), valueMyr: e.valueMyr });
  }
  return points;
}

/** Which basis a chart should use for a variant: MY sales when they exist, else intl reference. */
export function chartBasis(summary: MarketSummary): Estimate["basis"] {
  return summary.basis === "my-sold" ? "my-sold" : "intl-reference";
}

export const BASIS_LABEL: Record<EstimateBasis, string> = {
  "my-sold": "Malaysian sold prices",
  "my-asking": "Malaysian asking prices",
  "intl-reference": "International reference (converted)",
  none: "No market data",
};
