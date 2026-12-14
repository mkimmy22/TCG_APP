import { describe, expect, it } from "vitest";
import type { CardSlim, ConditionCode } from "@/types/catalog";
import type { MarketSummary } from "@/types/market";
import type { CollectionEntry } from "@/types/user-data";
import {
  DEFAULT_FILTER,
  distributionByRarity,
  filterEntries,
  findDuplicates,
  mostValuable,
  sortEntries,
  valueByFranchise,
  type InfoMap,
} from "./analytics";
import {
  addCollectionEntry,
  createFolder,
  deleteFolder,
  EMPTY_STATE,
  moveEntriesToFolder,
  renameFolder,
  updateCollectionEntry,
  type Ctx,
} from "./mutations";
import { valuationKey } from "./valuation";

let i = 0;
const ctx: Ctx = { now: "2026-12-01T00:00:00.000Z", newId: () => `id${i++}` };

function entry(p: Partial<CollectionEntry> & Pick<CollectionEntry, "id" | "variantId">): CollectionEntry {
  return {
    cardId: p.variantId,
    franchiseId: "pokemon",
    quantity: 1,
    condition: "NM",
    purchasePriceMyr: null,
    purchaseDate: null,
    folderId: null,
    forSale: false,
    forTrade: false,
    notes: "",
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
    ...p,
  };
}

function info(rows: { variantId: string; condition?: ConditionCode; name: string; rarity: string | null; franchiseId?: string; est: number | null }[]): InfoMap {
  return new Map(
    rows.map((r) => {
      const card: CardSlim = {
        id: r.variantId, name: r.name, number: "1", rarity: r.rarity, imageUrl: null,
        franchiseId: r.franchiseId ?? "pokemon", franchiseName: r.franchiseId ?? "Pokémon", franchiseColor: "#000",
        setName: "Set", setCode: "SET",
      };
      const summary = { estimateMyr: r.est } as MarketSummary;
      return [valuationKey(r.variantId, r.condition ?? "NM"), { card, variantLabel: "English", summary }];
    }),
  );
}

const INFO = info([
  { variantId: "a", name: "Charizard ex", rarity: "SIR", est: 1000 },
  { variantId: "b", name: "Pikachu", rarity: "Common", est: 3 },
  { variantId: "c", name: "Shanks", rarity: "SEC", franchiseId: "one-piece", est: null },
]);

const ENTRIES = [
  entry({ id: "1", variantId: "a", purchasePriceMyr: 800, createdAt: "2026-11-03T00:00:00Z" }),
  entry({ id: "2", variantId: "b", quantity: 4, forSale: true, createdAt: "2026-11-02T00:00:00Z" }),
  entry({ id: "3", variantId: "c", franchiseId: "one-piece", purchasePriceMyr: 200, folderId: "f1" }),
  entry({ id: "4", variantId: "a", condition: "LP", purchasePriceMyr: 900 }),
];

describe("breakdowns", () => {
  it("sums value and cost by franchise, highest value first", () => {
    const rows = valueByFranchise(ENTRIES, INFO);
    expect(rows.map((r) => [r.franchiseId, r.valueMyr, r.costMyr, r.cards])).toEqual([
      ["pokemon", 1012, 1700, 6],
      ["one-piece", 0, 200, 1],
    ]);
  });

  it("counts copies by rarity, with unknown rarity grouped", () => {
    const rows = distributionByRarity(ENTRIES, INFO);
    expect(rows[0]).toEqual({ rarity: "Common", cards: 4, valueMyr: 12 });
    // Entry 4 (LP) has no info → unknown rarity
    expect(rows.find((r) => r.rarity === "Unknown rarity")?.cards).toBe(1);
  });

  it("ranks most valuable entries and skips unpriced ones", () => {
    expect(mostValuable(ENTRIES, INFO, 5).map((e) => e.id)).toEqual(["1", "2"]);
  });

  it("finds duplicates across quantity and across entries", () => {
    const dups = findDuplicates(ENTRIES);
    expect(dups.map((d) => [d.variantId, d.totalQuantity, d.entries.length])).toEqual([
      ["b", 4, 1],
      ["a", 2, 2],
    ]);
  });
});

describe("filter and sort", () => {
  it("filters by folder, unfiled, availability, franchise and duplicates", () => {
    const ids = (f: Partial<typeof DEFAULT_FILTER>) => filterEntries(ENTRIES, INFO, { ...DEFAULT_FILTER, ...f }).map((e) => e.id);
    expect(ids({ folderId: "f1" })).toEqual(["3"]);
    expect(ids({ folderId: "unfiled" })).toEqual(["1", "2", "4"]);
    expect(ids({ availability: "for-sale" })).toEqual(["2"]);
    expect(ids({ franchiseId: "one-piece" })).toEqual(["3"]);
    expect(ids({ duplicatesOnly: true })).toEqual(["1", "2", "4"]);
    expect(ids({ query: "char" })).toEqual(["1", "4"]); // 4 has no info yet, so stays visible
  });

  it("sorts with missing metrics last", () => {
    expect(sortEntries(ENTRIES, INFO, "value-desc").map((e) => e.id)).toEqual(["1", "2", "3", "4"]);
    expect(sortEntries(ENTRIES, INFO, "value-asc").map((e) => e.id).slice(0, 2)).toEqual(["2", "1"]);
    expect(sortEntries(ENTRIES, INFO, "gain-desc").map((e) => e.id)[0]).toBe("1");
    expect(sortEntries(ENTRIES, INFO, "recent").map((e) => e.id).slice(0, 2)).toEqual(["1", "2"]);
  });
});

describe("folders", () => {
  const ref = { cardId: "c1", variantId: "v1", franchiseId: "pokemon", cardName: "Card" };
  const input = { quantity: 1, condition: "NM" as const, purchasePriceMyr: null, purchaseDate: null, notes: "", forSale: false, forTrade: false };

  it("creates folders and rejects duplicates case-insensitively", () => {
    const a = createFolder(EMPTY_STATE, ctx, " Binder ");
    expect(a.state.folders[0].name).toBe("Binder");
    const b = createFolder(a.state, ctx, "binder");
    expect(b.folderId).toBeNull();
    expect(b.state).toBe(a.state);
    expect(renameFolder(a.state, a.folderId!, "  ").folders[0].name).toBe("Binder");
  });

  it("moves entries and unfiles them when the folder is deleted", () => {
    const { state, folderId } = createFolder(EMPTY_STATE, ctx, "Graded");
    let s = addCollectionEntry(state, ctx, ref, input);
    const id = s.collection[0].id;
    s = moveEntriesToFolder(s, ctx, [id], folderId);
    expect(s.collection[0].folderId).toBe(folderId);
    s = deleteFolder(s, folderId!);
    expect(s.folders).toHaveLength(0);
    expect(s.collection[0].folderId).toBeNull();
  });

  it("ignores unknown folder ids on add and update", () => {
    let s = addCollectionEntry(EMPTY_STATE, ctx, ref, input, false, "nope");
    expect(s.collection[0].folderId).toBeNull();
    s = updateCollectionEntry(s, ctx, s.collection[0].id, { folderId: "nope", quantity: 3 }, "Card");
    expect(s.collection[0]).toMatchObject({ folderId: null, quantity: 3 });
  });
});
