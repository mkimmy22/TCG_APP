import { describe, expect, it } from "vitest";
import type { UserDataState } from "@/types/user-data";
import { addCollectionEntry, EMPTY_STATE, removeCollectionEntry, type CardRef, type Ctx } from "./mutations";
import {
  addSellingEntries,
  availableToList,
  createSellingList,
  listingWarnings,
  markSold,
  publishBlockers,
  referencedPhotoIds,
  setSellingEntryPhotos,
  setSellingStatus,
  updateSellingEntry,
} from "./selling";
import { validateSellingEntryInput, validateSoldInput } from "./validation";

let i = 0;
const ctx: Ctx = { now: "2026-12-10T00:00:00.000Z", newId: () => `id${i++}` };
const ref: CardRef = { cardId: "c1", variantId: "v1", franchiseId: "pokemon", cardName: "Charizard ex" };

function setup(qty = 3): { s: UserDataState; listId: string; collectionId: string } {
  let s = addCollectionEntry(EMPTY_STATE, ctx, ref, {
    quantity: qty,
    condition: "NM",
    purchasePriceMyr: 100,
    purchaseDate: null,
    forSale: true,
    forTrade: false,
    notes: "",
  });
  const collectionId = s.collection[0].id;
  const created = createSellingList(s, ctx, " Sale ");
  s = created.state;
  return { s, listId: created.listId, collectionId };
}

const input = { quantity: 1, askingPriceMyr: 500, negotiable: true, description: "Pack fresh" };

describe("selling lists", () => {
  it("adds collection cards as drafts with all available copies, never over-listing", () => {
    const { s, listId, collectionId } = setup(3);
    const once = addSellingEntries(s, ctx, listId, [collectionId]);
    expect(once.sellingListEntries[0]).toMatchObject({ quantity: 3, status: "draft", condition: "NM", cardId: "c1" });
    expect(availableToList(once, collectionId)).toBe(0);
    // Nothing left to list: second add is a no-op.
    expect(addSellingEntries(once, ctx, listId, [collectionId])).toBe(once);
  });

  it("needs an asking price to publish; losing the price unpublishes", () => {
    const { s, listId, collectionId } = setup();
    let st = addSellingEntries(s, ctx, listId, [collectionId]);
    const id = st.sellingListEntries[0].id;
    expect(publishBlockers(st.sellingListEntries[0])).toContain("Set an asking price");
    expect(setSellingStatus(st, ctx, id, "published")).toBe(st);

    st = updateSellingEntry(st, ctx, id, input);
    st = setSellingStatus(st, ctx, id, "published");
    expect(st.sellingListEntries[0]).toMatchObject({ status: "published", publishedAt: ctx.now });
    st = setSellingStatus(st, ctx, id, "reserved");
    expect(st.sellingListEntries[0].status).toBe("reserved");

    st = updateSellingEntry(st, ctx, id, { ...input, askingPriceMyr: null });
    expect(st.sellingListEntries[0].status).toBe("draft");
  });

  it("partial sale splits the listing and updates the collection", () => {
    const { s, listId, collectionId } = setup(3);
    let st = addSellingEntries(s, ctx, listId, [collectionId]);
    const id = st.sellingListEntries[0].id;
    st = updateSellingEntry(st, ctx, id, { ...input, quantity: 3 });
    st = markSold(st, ctx, id, { quantity: 2, soldPriceMyr: 450, removeFromCollection: true });

    const remaining = st.sellingListEntries.find((e) => e.id === id)!;
    const sold = st.sellingListEntries.find((e) => e.status === "sold")!;
    expect(remaining).toMatchObject({ quantity: 1, status: "draft" });
    expect(sold).toMatchObject({ quantity: 2, soldPriceMyr: 450, soldAt: ctx.now });
    expect(st.collection[0].quantity).toBe(1);
    expect(st.activity[0].type).toBe("wts.sold");
  });

  it("full sale defaults the sold price to the asking price and can keep the collection", () => {
    const { s, listId, collectionId } = setup(1);
    let st = addSellingEntries(s, ctx, listId, [collectionId]);
    const id = st.sellingListEntries[0].id;
    st = updateSellingEntry(st, ctx, id, input);
    st = markSold(st, ctx, id, { quantity: 1, soldPriceMyr: null, removeFromCollection: false });
    expect(st.sellingListEntries[0]).toMatchObject({ status: "sold", soldPriceMyr: 500 });
    expect(st.collection).toHaveLength(1);
    // Sold copies no longer count as listed.
    expect(availableToList(st, collectionId)).toBe(1);
  });

  it("selling the last copy unlinks the listing from the deleted collection entry", () => {
    const { s, listId, collectionId } = setup(1);
    let st = addSellingEntries(s, ctx, listId, [collectionId]);
    const id = st.sellingListEntries[0].id;
    st = markSold(st, ctx, id, { quantity: 1, soldPriceMyr: 300, removeFromCollection: true });
    expect(st.collection).toHaveLength(0);
    expect(st.sellingListEntries[0].collectionEntryId).toBeNull();
  });

  it("deleting a collection entry keeps the listing but unlinks it", () => {
    const { s, listId, collectionId } = setup(1);
    let st = addSellingEntries(s, ctx, listId, [collectionId]);
    st = removeCollectionEntry(st, ctx, collectionId, "Charizard ex");
    expect(st.sellingListEntries[0]).toMatchObject({ collectionEntryId: null, cardId: "c1" });
  });

  it("caps and de-duplicates photos; warns about missing photos", () => {
    const { s, listId, collectionId } = setup(1);
    let st = addSellingEntries(s, ctx, listId, [collectionId]);
    const id = st.sellingListEntries[0].id;
    expect(listingWarnings(st.sellingListEntries[0])[0]).toMatch(/No photos/);
    st = setSellingEntryPhotos(st, ctx, id, ["a", "a", "b", "c", "d", "e", "f", "g", "h", "i"]);
    expect(st.sellingListEntries[0].photoIds).toEqual(["a", "b", "c", "d", "e", "f", "g", "h"]);
    expect(referencedPhotoIds(st).has("h")).toBe(true);
    expect(listingWarnings(st.sellingListEntries[0])).toHaveLength(0);
  });
});

describe("selling validation", () => {
  const raw = { quantity: "2", askingPriceMyr: "RM 1,200", negotiable: false, description: " ok " };
  it("parses ringgit and enforces the available quantity", () => {
    expect(validateSellingEntryInput(raw, 2)).toEqual({
      ok: true,
      value: { quantity: 2, askingPriceMyr: 1200, negotiable: false, description: "ok" },
    });
    const over = validateSellingEntryInput(raw, 1);
    expect(over.ok).toBe(false);
  });
  it("rejects a zero price but allows blank (draft)", () => {
    expect(validateSellingEntryInput({ ...raw, askingPriceMyr: "0" }, null).ok).toBe(false);
    expect(validateSellingEntryInput({ ...raw, askingPriceMyr: "" }, null).ok).toBe(true);
  });
  it("limits sold quantity to what's listed", () => {
    expect(validateSoldInput({ quantity: "3", soldPriceMyr: "" }, 2).ok).toBe(false);
    expect(validateSoldInput({ quantity: "2", soldPriceMyr: "90" }, 2)).toEqual({ ok: true, value: { quantity: 2, soldPriceMyr: 90 } });
  });
});
