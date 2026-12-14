import type { CardSlim, ConditionCode } from "@/types/catalog";
import type { MarketSummary } from "@/types/market";
import type { CollectionEntry } from "@/types/user-data";
import { valuationKey } from "./valuation";

/**
 * Collection analytics, filtering and sorting. Pure functions over entries
 * plus the card/market info returned by the valuations API, so they are
 * unit-tested and reusable on a server later.
 */

/** Card + market info for one variant/condition (the shape of a ValuationItem). */
export interface EntryInfo {
  card: CardSlim;
  variantLabel: string;
  summary: MarketSummary;
}

export type InfoMap = Map<string, EntryInfo>;

export const infoFor = (info: InfoMap, e: Pick<CollectionEntry, "variantId" | "condition">) =>
  info.get(valuationKey(e.variantId, e.condition));

/** qty × estimate, or null when there's no estimate. */
export function entryValue(e: CollectionEntry, info: InfoMap): number | null {
  const est = infoFor(info, e)?.summary.estimateMyr;
  return est == null ? null : est * e.quantity;
}

export function entryCost(e: CollectionEntry): number | null {
  return e.purchasePriceMyr === null ? null : e.purchasePriceMyr * e.quantity;
}

/** Gain/loss for an entry; null unless it has both a cost and an estimate. */
export function entryGain(e: CollectionEntry, info: InfoMap): number | null {
  const value = entryValue(e, info);
  const cost = entryCost(e);
  return value === null || cost === null ? null : value - cost;
}

// ─── Breakdowns ───────────────────────────────────────────────────────────

export interface FranchiseBreakdown {
  franchiseId: string;
  name: string;
  color: string;
  valueMyr: number;
  costMyr: number;
  cards: number;
}

export function valueByFranchise(entries: CollectionEntry[], info: InfoMap): FranchiseBreakdown[] {
  const groups = new Map<string, FranchiseBreakdown>();
  for (const e of entries) {
    const card = infoFor(info, e)?.card;
    const g = groups.get(e.franchiseId) ?? {
      franchiseId: e.franchiseId,
      name: card?.franchiseName ?? e.franchiseId,
      color: card?.franchiseColor ?? "var(--muted)",
      valueMyr: 0,
      costMyr: 0,
      cards: 0,
    };
    g.valueMyr += entryValue(e, info) ?? 0;
    g.costMyr += entryCost(e) ?? 0;
    g.cards += e.quantity;
    groups.set(e.franchiseId, g);
  }
  return [...groups.values()].sort((a, b) => b.valueMyr - a.valueMyr || b.cards - a.cards);
}

export interface RarityBreakdown {
  rarity: string;
  cards: number;
  valueMyr: number;
}

export const UNKNOWN_RARITY = "Unknown rarity";

export function distributionByRarity(entries: CollectionEntry[], info: InfoMap): RarityBreakdown[] {
  const groups = new Map<string, RarityBreakdown>();
  for (const e of entries) {
    const rarity = infoFor(info, e)?.card.rarity ?? UNKNOWN_RARITY;
    const g = groups.get(rarity) ?? { rarity, cards: 0, valueMyr: 0 };
    g.cards += e.quantity;
    g.valueMyr += entryValue(e, info) ?? 0;
    groups.set(rarity, g);
  }
  return [...groups.values()].sort((a, b) => b.cards - a.cards || b.valueMyr - a.valueMyr);
}

export function mostValuable(entries: CollectionEntry[], info: InfoMap, limit: number): CollectionEntry[] {
  return entries
    .filter((e) => entryValue(e, info) !== null)
    .sort((a, b) => (entryValue(b, info) ?? 0) - (entryValue(a, info) ?? 0))
    .slice(0, limit);
}

export interface DuplicateGroup {
  variantId: string;
  totalQuantity: number;
  entries: CollectionEntry[];
}

/**
 * Variants owned more than once: either quantity > 1 on one entry, or the
 * same variant recorded in several entries (e.g. different conditions or
 * purchases). Sorted by total copies.
 */
export function findDuplicates(entries: CollectionEntry[]): DuplicateGroup[] {
  const groups = new Map<string, DuplicateGroup>();
  for (const e of entries) {
    const g = groups.get(e.variantId) ?? { variantId: e.variantId, totalQuantity: 0, entries: [] };
    g.totalQuantity += e.quantity;
    g.entries.push(e);
    groups.set(e.variantId, g);
  }
  return [...groups.values()].filter((g) => g.totalQuantity > 1).sort((a, b) => b.totalQuantity - a.totalQuantity);
}

// ─── Filtering & sorting ──────────────────────────────────────────────────

/** "unfiled" selects entries without a folder; null means all folders. */
export interface CollectionFilter {
  query: string;
  franchiseId: string | null;
  folderId: string | "unfiled" | null;
  condition: ConditionCode | null;
  availability: "all" | "for-sale" | "for-trade";
  duplicatesOnly: boolean;
}

export const DEFAULT_FILTER: CollectionFilter = {
  query: "",
  franchiseId: null,
  folderId: null,
  condition: null,
  availability: "all",
  duplicatesOnly: false,
};

export function filterEntries(entries: CollectionEntry[], info: InfoMap, f: CollectionFilter): CollectionEntry[] {
  const q = f.query.trim().toLowerCase();
  const dupVariants = f.duplicatesOnly ? new Set(findDuplicates(entries).map((g) => g.variantId)) : null;
  return entries.filter((e) => {
    if (f.franchiseId && e.franchiseId !== f.franchiseId) return false;
    if (f.folderId === "unfiled" ? e.folderId !== null : f.folderId && e.folderId !== f.folderId) return false;
    if (f.condition && e.condition !== f.condition) return false;
    if (f.availability === "for-sale" && !e.forSale) return false;
    if (f.availability === "for-trade" && !e.forTrade) return false;
    if (dupVariants && !dupVariants.has(e.variantId)) return false;
    if (q) {
      const c = infoFor(info, e)?.card;
      // Keep unresolved entries visible while info loads rather than hiding them.
      if (c && !`${c.name} ${c.number} ${c.setName} ${c.setCode}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });
}

export const COLLECTION_SORTS = [
  { value: "recent", label: "Recently added" },
  { value: "value-desc", label: "Value: high to low" },
  { value: "value-asc", label: "Value: low to high" },
  { value: "gain-desc", label: "Biggest gain" },
  { value: "gain-asc", label: "Biggest loss" },
  { value: "name", label: "Name A–Z" },
] as const;

export type CollectionSort = (typeof COLLECTION_SORTS)[number]["value"];

/** Entries missing the sort metric always go last. */
export function sortEntries(entries: CollectionEntry[], info: InfoMap, sort: CollectionSort): CollectionEntry[] {
  const byNullable = (get: (e: CollectionEntry) => number | null, dir: 1 | -1) => (a: CollectionEntry, b: CollectionEntry) => {
    const x = get(a);
    const y = get(b);
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    return (x - y) * dir;
  };
  const list = [...entries];
  switch (sort) {
    case "recent":
      return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case "value-desc":
      return list.sort(byNullable((e) => entryValue(e, info), -1));
    case "value-asc":
      return list.sort(byNullable((e) => entryValue(e, info), 1));
    case "gain-desc":
      return list.sort(byNullable((e) => entryGain(e, info), -1));
    case "gain-asc":
      return list.sort(byNullable((e) => entryGain(e, info), 1));
    case "name":
      return list.sort((a, b) => (infoFor(info, a)?.card.name ?? "").localeCompare(infoFor(info, b)?.card.name ?? ""));
  }
}
