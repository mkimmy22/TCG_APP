import { describe, expect, it } from "vitest";
import type { PriceRecord } from "@/types/market";
import { estimateAt, median, priceSeries, summarize } from "./summary";

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.parse("2026-11-30T12:00:00Z");
let n = 0;

function rec(p: Partial<PriceRecord> & Pick<PriceRecord, "priceType" | "amount">, daysAgo: number): PriceRecord {
  return {
    id: `r${n++}`,
    variantId: "v1",
    sourceId: "s",
    region: "MY",
    currency: "MYR",
    condition: "NM",
    collectedAt: new Date(T0 - daysAgo * DAY).toISOString(),
    isSample: false,
    url: null,
    ...p,
  };
}

describe("median", () => {
  it("handles odd and even lengths", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe("estimateAt", () => {
  it("prefers Malaysian sold prices when there are at least 3", () => {
    const records = [
      rec({ priceType: "sold", amount: 100 }, 1),
      rec({ priceType: "sold", amount: 110 }, 2),
      rec({ priceType: "sold", amount: 90 }, 3),
      rec({ priceType: "asking", amount: 200 }, 1),
      rec({ priceType: "asking", amount: 220 }, 1),
    ];
    expect(estimateAt(records, T0)).toMatchObject({ valueMyr: 100, basis: "my-sold", confidence: "medium" });
  });

  it("falls back to Malaysian asking prices, then international references", () => {
    const asking = [rec({ priceType: "sold", amount: 100 }, 1), rec({ priceType: "asking", amount: 120 }, 1), rec({ priceType: "asking", amount: 140 }, 2)];
    expect(estimateAt(asking, T0)).toMatchObject({ valueMyr: 130, basis: "my-asking", confidence: "low" });

    const intl = [rec({ priceType: "estimate", region: "INTL", currency: "USD", amount: 10 }, 5)];
    const e = estimateAt(intl, T0);
    expect(e?.basis).toBe("intl-reference");
    expect(e?.valueMyr).toBeCloseTo(42); // sample USD rate 4.2
  });

  it("never treats international data as a Malaysian sale or listing", () => {
    const records = [1, 2, 3, 4].map((d) => rec({ priceType: "sold", region: "INTL", amount: 50 }, d));
    expect(estimateAt(records, T0)).toBeNull();
  });

  it("ignores records outside the window and unknown currencies", () => {
    const records = [
      rec({ priceType: "sold", amount: 100 }, 40),
      rec({ priceType: "sold", amount: 100 }, 41),
      rec({ priceType: "sold", amount: 100 }, 42),
      rec({ priceType: "asking", amount: 5, currency: "XYZ" }, 1),
      rec({ priceType: "asking", amount: 5, currency: "XYZ" }, 1),
    ];
    expect(estimateAt(records, T0)).toBeNull();
  });
});

describe("summarize", () => {
  it("returns an explicit no-data summary when there are no records", () => {
    expect(summarize("v1", [], "NM", new Date(T0))).toMatchObject({ estimateMyr: null, basis: "none", isStale: false });
  });

  it("keeps conditions separate", () => {
    const records = [1, 2, 3].map((d) => rec({ priceType: "sold", amount: 100, condition: "LP" }, d));
    expect(summarize("v1", records, "NM").estimateMyr).toBeNull();
    expect(summarize("v1", records, "LP").estimateMyr).toBe(100);
  });

  it("computes asking stats, change % on the same basis, staleness and sample flag", () => {
    const records = [
      ...[1, 2, 3].map((d) => rec({ priceType: "sold", amount: 120, isSample: true }, d)),
      ...[31, 32, 33].map((d) => rec({ priceType: "sold", amount: 100 }, d)),
      rec({ priceType: "asking", amount: 130 }, 1),
      rec({ priceType: "asking", amount: 150 }, 2),
    ];
    const s = summarize("v1", records, "NM", new Date(T0 + 30 * DAY));
    expect(s.estimateMyr).toBe(120);
    expect(s.changePct).toBeCloseTo(20);
    expect(s.asking).toEqual({ lowest: 130, average: 140, highest: 150, count: 2 });
    expect(s.soldCount).toBe(3);
    expect(s.isSample).toBe(true);
    expect(s.isStale).toBe(true);
    expect(summarize("v1", records, "NM", new Date(T0)).isStale).toBe(false);
  });
});

describe("priceSeries", () => {
  it("emits one point per day with enough evidence, oldest first", () => {
    const records = [1, 2, 3, 4].map((d) => rec({ priceType: "sold", amount: 100 + d }, d));
    const points = priceSeries("v1", records, "NM", "my-sold", 5);
    expect(points.length).toBeGreaterThan(0);
    expect(points.map((p) => p.date)).toEqual([...points.map((p) => p.date)].sort());
  });
});
