import type { CardVariant, CardWithRelations, ConditionCode, LanguageCode } from "@/types/catalog";
import type { MarketSummary } from "@/types/market";
import { chartBasis, priceSeries, summarize } from "@/lib/market/summary";
import { SEED_CARDS, SEED_FRANCHISES, SEED_SETS } from "./seed/catalog";
import { SAMPLE_SOURCES, samplePriceRecordsByVariant } from "./seed/prices";
import type {
  CardFacets,
  CardListing,
  CardSearchParams,
  CardSearchResult,
  CatalogRepository,
  MarketRepository,
} from "./types";

/** Lower-case and strip accents so "pokemon" matches "Pokémon". */
export function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

const franchisesById = new Map(SEED_FRANCHISES.map((f) => [f.id, f]));
const setsById = new Map(SEED_SETS.map((s) => [s.id, s]));

const CARDS: CardWithRelations[] = SEED_CARDS.map((c) => {
  const set = setsById.get(c.setId);
  const franchise = franchisesById.get(c.franchiseId);
  if (!set || !franchise) throw new Error(`Seed card ${c.id} references unknown set/franchise`);
  return {
    id: c.id,
    franchiseId: c.franchiseId,
    setId: c.setId,
    name: c.name,
    number: c.number,
    rarity: c.rarity,
    imageUrl: c.imageUrl,
    externalIds: c.externalIds,
    set,
    franchise,
    variants: c.variants.map((v) => ({ ...v, cardId: c.id })),
  };
});
const cardsById = new Map(CARDS.map((c) => [c.id, c]));
const variantIndex = new Map<string, { variant: CardVariant; card: CardWithRelations }>();
for (const card of CARDS) for (const variant of card.variants) variantIndex.set(variant.id, { variant, card });

const searchText = new Map(
  CARDS.map((c) => [c.id, normalizeText([c.name, c.number, c.set.name, c.set.code, c.rarity ?? "", c.franchise.name].join(" "))]),
);

function preferredVariant(card: CardWithRelations, language?: LanguageCode): CardVariant | null {
  const pool = language ? card.variants.filter((v) => v.language === language) : card.variants;
  return pool[0] ?? null;
}

function summaryFor(variantId: string, condition: ConditionCode): MarketSummary {
  return summarize(variantId, samplePriceRecordsByVariant().get(variantId) ?? [], condition);
}

function matchesQuery(card: CardWithRelations, q: string): boolean {
  const haystack = searchText.get(card.id) ?? "";
  // Every token must match; "4/102" and "OP01-120" are single tokens.
  return normalizeText(q).split(/\s+/).filter(Boolean).every((token) => haystack.includes(token));
}

function compareListings(sort: CardSearchParams["sort"]) {
  const price = (l: CardListing) => l.summary.estimateMyr;
  return (a: CardListing, b: CardListing): number => {
    switch (sort) {
      case "price-desc":
        return (price(b) ?? -Infinity) - (price(a) ?? -Infinity);
      case "price-asc":
        return (price(a) ?? Infinity) - (price(b) ?? Infinity);
      case "change-desc":
        return Math.abs(b.summary.changePct ?? 0) - Math.abs(a.summary.changePct ?? 0);
      case "newest":
        return (b.card.set.releaseDate ?? "").localeCompare(a.card.set.releaseDate ?? "");
      case "relevance":
        return 0;
    }
  };
}

export const seedCatalog: CatalogRepository = {
  async listFranchises() {
    return SEED_FRANCHISES;
  },

  async getFranchise(id) {
    return franchisesById.get(id) ?? null;
  },

  async getFacets(franchiseId): Promise<CardFacets> {
    const cards = franchiseId ? CARDS.filter((c) => c.franchiseId === franchiseId) : CARDS;
    const setIds = new Set(cards.map((c) => c.setId));
    return {
      sets: SEED_SETS.filter((s) => setIds.has(s.id)).sort((a, b) =>
        (b.releaseDate ?? "").localeCompare(a.releaseDate ?? ""),
      ),
      rarities: [...new Set(cards.map((c) => c.rarity).filter((r): r is string => Boolean(r)))].sort(),
      languages: [...new Set(cards.flatMap((c) => c.variants.map((v) => v.language)))],
    };
  },

  async searchCards(params): Promise<CardSearchResult> {
    const listings: CardListing[] = [];
    for (const card of CARDS) {
      if (params.franchise && card.franchiseId !== params.franchise) continue;
      if (params.set && card.setId !== params.set) continue;
      if (params.rarity && card.rarity !== params.rarity) continue;
      if (params.q && !matchesQuery(card, params.q)) continue;
      const variant = preferredVariant(card, params.language);
      if (!variant) continue;
      listings.push({ card, variant, summary: summaryFor(variant.id, params.condition) });
    }
    listings.sort(compareListings(params.sort));
    const start = (params.page - 1) * params.pageSize;
    return {
      items: listings.slice(start, start + params.pageSize),
      total: listings.length,
      page: params.page,
      pageSize: params.pageSize,
    };
  },

  async getCard(id) {
    return cardsById.get(id) ?? null;
  },

  async getVariants(ids) {
    return ids.flatMap((id) => {
      const hit = variantIndex.get(id);
      return hit ? [hit] : [];
    });
  },
};

export const seedMarket: MarketRepository = {
  async listSources() {
    return SAMPLE_SOURCES;
  },

  async getPriceRecords(variantId) {
    return samplePriceRecordsByVariant().get(variantId) ?? [];
  },

  async getSummary(variantId, condition) {
    return summaryFor(variantId, condition);
  },

  async getSummaries(keys) {
    return keys.map((k) => summaryFor(k.variantId, k.condition));
  },

  async getSeries(variantId, condition, days) {
    const records = samplePriceRecordsByVariant().get(variantId) ?? [];
    const summary = summarize(variantId, records, condition);
    if (summary.basis === "none") return { points: [], basis: "none" };
    const basis = chartBasis(summary);
    return { points: priceSeries(variantId, records, condition, basis, days), basis };
  },

  async getMovers(limit, franchiseId) {
    const listings: CardListing[] = [];
    for (const card of CARDS) {
      if (franchiseId && card.franchiseId !== franchiseId) continue;
      const variant = card.variants[0];
      const summary = summaryFor(variant.id, "NM");
      if (summary.changePct !== null && summary.basis === "my-sold") listings.push({ card, variant, summary });
    }
    return listings
      .sort((a, b) => Math.abs(b.summary.changePct ?? 0) - Math.abs(a.summary.changePct ?? 0))
      .slice(0, limit);
  },
};
