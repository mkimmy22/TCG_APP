import { describe, expect, it } from "vitest";
import type { MarketSummary } from "@/types/market";
import {
  addCollectionEntry,
  addPurchaseListEntry,
  clearDemoData,
  createPurchaseList,
  EMPTY_STATE,
  parsePersisted,
  removeCollectionEntry,
  renamePurchaseList,
  updatePurchaseListEntry,
  type CardRef,
  type Ctx,
} from "./mutations";
import { validateCollectionInput, validatePurchaseEntryInput } from "./validation";
import { collectionTotals, holdingsValueSeries, valuationKey } from "./valuation";

let i = 0;
const ctx: Ctx = { now: "2026-12-01T00:00:00.000Z", newId: () => `id${i++}` };
const ref: CardRef = { cardId: "c1", variantId: "v1", franchiseId: "pokemon", cardName: "Charizard ex" };
const input = { quantity: 2, condition: "NM" as const, purchasePriceMyr: 100, purchaseDate: null, notes: "", forSale: false, forTrade: false };

describe("validateCollectionInput", () => {
  const base = { quantity: "1", condition: "NM", purchasePriceMyr: "", purchaseDate: "", notes: "", forSale: false, forTrade: false };
  const today = new Date("2026-12-01T00:00:00Z");

  it("accepts minimal input with optional fields empty", () => {
    expect(validateCollectionInput(base, today)).toEqual({
      ok: true,
      value: { quantity: 1, condition: "NM", purchasePriceMyr: null, purchaseDate: null, notes: "", forSale: false, forTrade: false },
    });
  });

  it("parses RM-formatted prices", () => {
    const r = validateCollectionInput({ ...base, purchasePriceMyr: "RM 1,250.50" }, today);
    expect(r.ok && r.value.purchasePriceMyr).toBe(1250.5);
  });

  it("reports field errors", () => {
    const r = validateCollectionInput({ ...base, quantity: "0", condition: "MINT", purchasePriceMyr: "-5", purchaseDate: "2027-01-01" }, today);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["condition", "purchaseDate", "purchasePriceMyr", "quantity"]);
  });

  it("rejects fractional quantities", () => {
    expect(validateCollectionInput({ ...base, quantity: "1.5" }, today).ok).toBe(false);
  });
});

describe("validatePurchaseEntryInput", () => {
  it("requires a valid priority", () => {
    expect(validatePurchaseEntryInput({ quantity: "1", condition: "NM", targetPriceMyr: "", priority: "urgent" }).ok).toBe(false);
  });
});

describe("mutations", () => {
  it("adds and removes collection entries with activity", () => {
    const added = addCollectionEntry(EMPTY_STATE, ctx, ref, input);
    expect(added.collection).toHaveLength(1);
    expect(added.activity[0].type).toBe("collection.add");
    const removed = removeCollectionEntry(added, ctx, added.collection[0].id, ref.cardName);
    expect(removed.collection).toHaveLength(0);
  });

  it("merges the same variant + condition on a purchase list", () => {
    const { state, listId } = createPurchaseList(EMPTY_STATE, ctx, " Wishlist ");
    const entry = { quantity: 1, condition: "NM" as const, targetPriceMyr: 50, priority: "medium" as const };
    let s = addPurchaseListEntry(state, ctx, listId, ref, entry);
    s = addPurchaseListEntry(s, ctx, listId, ref, { ...entry, quantity: 2 });
    expect(s.purchaseLists[0].name).toBe("Wishlist");
    expect(s.purchaseListEntries).toHaveLength(1);
    expect(s.purchaseListEntries[0].quantity).toBe(3);
    // A different condition is a different line.
    s = addPurchaseListEntry(s, ctx, listId, ref, { ...entry, condition: "LP" });
    expect(s.purchaseListEntries).toHaveLength(2);
  });

  it("edits a list entry and merges into a twin when the condition collides", () => {
    const { state, listId } = createPurchaseList(EMPTY_STATE, ctx, "Wishlist");
    const entry = { quantity: 1, condition: "NM" as const, targetPriceMyr: 50, priority: "medium" as const };
    let s = addPurchaseListEntry(state, ctx, listId, ref, entry);
    s = addPurchaseListEntry(s, ctx, listId, ref, { ...entry, condition: "LP", quantity: 2 });
    const nm = s.purchaseListEntries.find((e) => e.condition === "NM")!;

    const edited = updatePurchaseListEntry(s, ctx, nm.id, { ...entry, targetPriceMyr: 80, priority: "high" });
    expect(edited.purchaseListEntries.find((e) => e.id === nm.id)).toMatchObject({ targetPriceMyr: 80, priority: "high" });

    const merged = updatePurchaseListEntry(s, ctx, nm.id, { ...entry, condition: "LP", quantity: 1 });
    expect(merged.purchaseListEntries).toHaveLength(1);
    expect(merged.purchaseListEntries[0]).toMatchObject({ id: nm.id, condition: "LP", quantity: 3 });
  });

  it("renames a list, ignoring blank names", () => {
    const { state, listId } = createPurchaseList(EMPTY_STATE, ctx, "Old");
    expect(renamePurchaseList(state, ctx, listId, "  New  ").purchaseLists[0].name).toBe("New");
    expect(renamePurchaseList(state, ctx, listId, "  ").purchaseLists[0].name).toBe("Old");
  });

  it("clears only demo entries", () => {
    let s = addCollectionEntry(EMPTY_STATE, ctx, ref, input, true);
    s = addCollectionEntry(s, ctx, ref, input);
    expect(clearDemoData(s).collection).toHaveLength(1);
  });

  it("recovers from corrupt or unknown persisted data", () => {
    expect(parsePersisted("{not json")).toBe(EMPTY_STATE);
    expect(parsePersisted(JSON.stringify({ version: 99 }))).toBe(EMPTY_STATE);
    expect(parsePersisted(JSON.stringify({ version: 1, collection: [] })).preferences.theme).toBe("system");
  });
});

describe("valuation", () => {
  const summary = (estimateMyr: number | null): MarketSummary => ({
    variantId: "v1", condition: "NM", estimateMyr, basis: estimateMyr === null ? "none" : "my-sold", confidence: null,
    asking: null, soldCount: 0, lastSoldMyr: null, changePct: null, asOf: null, isSample: true, isStale: false,
  });

  it("excludes unpriced and uncosted cards from the right totals", () => {
    let s = addCollectionEntry(EMPTY_STATE, ctx, ref, input); // 2 × cost 100, est 150
    s = addCollectionEntry(s, ctx, { ...ref, variantId: "v2" }, { ...input, quantity: 1, purchasePriceMyr: null }); // est 40, no cost
    s = addCollectionEntry(s, ctx, { ...ref, variantId: "v3" }, { ...input, quantity: 1 }); // cost 100, no estimate
    const summaries = new Map([
      [valuationKey("v1", "NM"), summary(150)],
      [valuationKey("v2", "NM"), summary(40)],
      [valuationKey("v3", "NM"), summary(null)],
    ]);
    const t = collectionTotals(s.collection, summaries);
    expect(t.valueMyr).toBe(340);
    expect(t.investedMyr).toBe(300);
    expect(t.unrealisedMyr).toBe(100); // only v1 has both cost and estimate
    expect(t.unrealisedPct).toBe(50);
    expect(t).toMatchObject({ totalCards: 4, uniqueCards: 3, unvaluedCards: 1, uncostedCards: 1, usesSampleData: true });
  });

  it("carries the last known price forward when building holdings history", () => {
    const s = addCollectionEntry(EMPTY_STATE, ctx, ref, input);
    const series = new Map([[valuationKey("v1", "NM"), [{ date: "2026-11-01", valueMyr: 10 }, { date: "2026-11-03", valueMyr: 20 }]]]);
    const other = new Map([...series, [valuationKey("v9", "NM"), [{ date: "2026-11-02", valueMyr: 1 }]]]);
    const s2 = addCollectionEntry(s, ctx, { ...ref, variantId: "v9" }, { ...input, quantity: 1 });
    expect(holdingsValueSeries(s2.collection, other)).toEqual([
      { date: "2026-11-01", valueMyr: 20 },
      { date: "2026-11-02", valueMyr: 21 },
      { date: "2026-11-03", valueMyr: 41 },
    ]);
  });
});
