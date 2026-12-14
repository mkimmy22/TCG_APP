import type { ConditionCode } from "@/types/catalog";
import type { DataSource, PriceRecord } from "@/types/market";
import { SAMPLE_FX_RATES } from "@/lib/currency/fx";
import { SEED_CARDS, sampleVariantMultiplier } from "./catalog";
import { gaussian, hashString, mulberry32 } from "./random";
import { SAMPLE_AS_OF } from "./meta";

export { SAMPLE_AS_OF };

/**
 * ILLUSTRATIVE SAMPLE PRICES
 * Every record generated here is flagged `isSample: true` and attributed to a
 * sample source. None of it is a real listing, sale or market price.
 * Generation is deterministic and anchored to SAMPLE_AS_OF (not "now"), so the
 * UI can honestly say how old the sample data is.
 */

const HISTORY_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;

export const SAMPLE_SOURCES: DataSource[] = [
  { id: "sample-my-listings", name: "Sample · Malaysian listings", kind: "sample", region: "MY", url: null, isSample: true },
  { id: "sample-my-sales", name: "Sample · Malaysian sales", kind: "sample", region: "MY", url: null, isSample: true },
  { id: "sample-intl-reference", name: "Sample · International reference", kind: "sample", region: "INTL", url: null, isSample: true },
];

const CONDITION_FACTORS: Partial<Record<ConditionCode, number>> = { NM: 1, LP: 0.78 };

function roundMyr(value: number): number {
  return value >= 50 ? Math.round(value) : Math.round(value * 2) / 2;
}

function generate(): PriceRecord[] {
  const records: PriceRecord[] = [];
  const asOf = Date.parse(SAMPLE_AS_OF);
  const usdPerMyr = 1 / SAMPLE_FX_RATES.USD;

  for (const card of SEED_CARDS) {
    for (const variant of card.variants) {
      const rand = mulberry32(hashString(variant.id));
      const drift = -0.2 + rand() * 0.55; // total log-change over the window
      const base = card.sampleBaseMyr * sampleVariantMultiplier(variant);

      // Daily "true" price path in MYR (index 0 = oldest day).
      const path: number[] = [];
      let walk = 0;
      for (let d = 0; d <= HISTORY_DAYS; d++) {
        walk += gaussian(rand) * 0.012;
        path.push(base * Math.exp(drift * (d / HISTORY_DAYS - 1) + walk));
      }

      for (const [condition, factor] of Object.entries(CONDITION_FACTORS) as [ConditionCode, number][]) {
        const saleChance = card.sampleLiquidity ** 2 * 0.6 * (condition === "NM" ? 1 : 0.45);
        let seq = 0;
        const push = (r: Omit<PriceRecord, "id" | "variantId" | "condition" | "isSample" | "url">) =>
          records.push({ ...r, id: `${variant.id}:${condition}:${seq++}`, variantId: variant.id, condition, isSample: true, url: null });

        for (let d = 0; d <= HISTORY_DAYS; d++) {
          const day = asOf - (HISTORY_DAYS - d) * DAY_MS;
          const fair = path[d] * factor;

          if (!card.sampleIntlOnly && rand() < saleChance) {
            push({
              sourceId: "sample-my-sales", priceType: "sold", region: "MY", currency: "MYR",
              amount: roundMyr(fair * (1 + gaussian(rand) * 0.05)),
              collectedAt: new Date(day + rand() * DAY_MS * 0.9).toISOString(),
            });
          }
          if (d % 7 === 0) {
            push({
              sourceId: "sample-intl-reference", priceType: "estimate", region: "INTL", currency: "USD",
              amount: Math.round(fair * usdPerMyr * (0.85 + rand() * 0.2) * 100) / 100,
              collectedAt: new Date(day).toISOString(),
            });
          }
        }

        // Currently open asking listings, all collected within the last 10 days.
        const listings = card.sampleIntlOnly ? 0 : Math.round(1 + card.sampleLiquidity * 7 * (condition === "NM" ? 1 : 0.5));
        const now = path[HISTORY_DAYS] * factor;
        for (let i = 0; i < listings; i++) {
          push({
            sourceId: "sample-my-listings", priceType: "asking", region: "MY", currency: "MYR",
            amount: roundMyr(now * (1.0 + rand() * 0.28)),
            collectedAt: new Date(asOf - rand() * 10 * DAY_MS).toISOString(),
          });
        }
      }
    }
  }
  return records;
}

let cache: PriceRecord[] | null = null;
let byVariant: Map<string, PriceRecord[]> | null = null;

export function samplePriceRecords(): PriceRecord[] {
  cache ??= generate();
  return cache;
}

export function samplePriceRecordsByVariant(): Map<string, PriceRecord[]> {
  if (!byVariant) {
    byVariant = new Map();
    for (const r of samplePriceRecords()) {
      const list = byVariant.get(r.variantId) ?? [];
      list.push(r);
      byVariant.set(r.variantId, list);
    }
  }
  return byVariant;
}
