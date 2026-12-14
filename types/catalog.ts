/**
 * Catalog domain types. These mirror the `franchises`, `card_sets`, `cards`
 * and `card_variants` tables in supabase/migrations/0001_initial_schema.sql.
 */

/** Franchise ids are data, not a union: new TCGs are added as rows, not code. */
export type FranchiseId = string;

/** ISO-639-1 style language codes printed on the card. */
export type LanguageCode = "en" | "ja" | "zh" | "ko" | "fr" | "de" | "it" | "es" | "pt";

/** Raw-card condition scale used across all franchises. */
export type ConditionCode = "NM" | "LP" | "MP" | "HP" | "DMG";

export type Finish = "normal" | "holo" | "reverse-holo" | "foil" | "parallel";

export interface Franchise {
  id: FranchiseId;
  name: string;
  shortName: string;
  /** Brand-neutral identity colour used for chips and placeholder art. */
  color: string;
  /** False while a franchise is registered but its catalog isn't imported yet. */
  catalogAvailable: boolean;
}

export interface CardSet {
  id: string;
  franchiseId: FranchiseId;
  name: string;
  /** Code printed on cards or used by traders, e.g. "MEW", "OP01". */
  code: string;
  language: LanguageCode | "multi";
  releaseDate: string | null;
}

/** One printed card identity (name + set + number). */
export interface Card {
  id: string;
  franchiseId: FranchiseId;
  setId: string;
  name: string;
  number: string;
  rarity: string | null;
  imageUrl: string | null;
  /** Ids of this card in external catalogs, e.g. { pokemontcg: "sv3pt5-6" }. */
  externalIds: Record<string, string>;
}

/**
 * A purchasable variant of a card. Prices, collection entries and listings
 * always reference a variant so EN/JP, 1st Edition/Unlimited and
 * foil/non-foil copies are never merged.
 */
export interface CardVariant {
  id: string;
  cardId: string;
  language: LanguageCode;
  edition: string;
  finish: Finish;
  /** Human label, e.g. "English · 1st Edition". */
  label: string;
}

export interface CardWithRelations extends Card {
  set: CardSet;
  franchise: Franchise;
  variants: CardVariant[];
}

/** Compact, serialisable card shape for client components and API responses. */
export interface CardSlim {
  id: string;
  name: string;
  number: string;
  rarity: string | null;
  imageUrl: string | null;
  franchiseId: FranchiseId;
  franchiseName: string;
  franchiseColor: string;
  setName: string;
  setCode: string;
}

export function toCardSlim(card: CardWithRelations): CardSlim {
  return {
    id: card.id,
    name: card.name,
    number: card.number,
    rarity: card.rarity,
    imageUrl: card.imageUrl,
    franchiseId: card.franchiseId,
    franchiseName: card.franchise.shortName,
    franchiseColor: card.franchise.color,
    setName: card.set.name,
    setCode: card.set.code,
  };
}
