import type { Card, CardSet, CardVariant, Franchise } from "@/types/catalog";

/**
 * SAMPLE CATALOG
 * A small, hand-picked set of cards used until real catalog imports
 * (pokemontcg.io and others) populate the database. Card details are
 * illustrative and may not exactly match official card lists.
 */

export const SEED_FRANCHISES: Franchise[] = [
  { id: "pokemon", name: "Pokémon TCG", shortName: "Pokémon", color: "#E9B91C", catalogAvailable: true },
  { id: "one-piece", name: "One Piece Card Game", shortName: "One Piece", color: "#D2463C", catalogAvailable: true },
  { id: "gundam", name: "Gundam Card Game", shortName: "Gundam", color: "#3B6FC4", catalogAvailable: false },
  { id: "digimon", name: "Digimon Card Game", shortName: "Digimon", color: "#E9822F", catalogAvailable: false },
  { id: "yugioh", name: "Yu-Gi-Oh!", shortName: "Yu-Gi-Oh!", color: "#8A5CC9", catalogAvailable: true },
  { id: "mtg", name: "Magic: The Gathering", shortName: "Magic", color: "#9C7B4E", catalogAvailable: true },
  { id: "dbs", name: "Dragon Ball Super Card Game", shortName: "Dragon Ball", color: "#E0662C", catalogAvailable: false },
];

export const SEED_SETS: CardSet[] = [
  { id: "pkm-base1", franchiseId: "pokemon", name: "Base Set", code: "BS", language: "en", releaseDate: "1999-01-09" },
  { id: "pkm-swsh7", franchiseId: "pokemon", name: "Evolving Skies", code: "EVS", language: "en", releaseDate: "2021-08-27" },
  { id: "pkm-sv2", franchiseId: "pokemon", name: "Paldea Evolved", code: "PAL", language: "en", releaseDate: "2023-06-09" },
  { id: "pkm-sv3", franchiseId: "pokemon", name: "Obsidian Flames", code: "OBF", language: "en", releaseDate: "2023-08-11" },
  { id: "pkm-sv3pt5", franchiseId: "pokemon", name: "151", code: "MEW", language: "en", releaseDate: "2023-09-22" },
  { id: "pkm-sv4pt5", franchiseId: "pokemon", name: "Paldean Fates", code: "PAF", language: "en", releaseDate: "2024-01-26" },
  { id: "pkm-sv8", franchiseId: "pokemon", name: "Surging Sparks", code: "SSP", language: "en", releaseDate: "2024-11-08" },
  { id: "pkm-sv8pt5", franchiseId: "pokemon", name: "Prismatic Evolutions", code: "PRE", language: "en", releaseDate: "2025-01-17" },
  { id: "pkm-sv2a", franchiseId: "pokemon", name: "Pokémon Card 151", code: "SV2a", language: "ja", releaseDate: "2023-06-16" },
  { id: "op-op01", franchiseId: "one-piece", name: "Romance Dawn", code: "OP01", language: "multi", releaseDate: "2022-12-02" },
  { id: "op-op05", franchiseId: "one-piece", name: "Awakening of the New Era", code: "OP05", language: "multi", releaseDate: "2023-12-08" },
  { id: "ygo-lob", franchiseId: "yugioh", name: "Legend of Blue Eyes White Dragon", code: "LOB", language: "en", releaseDate: "2002-03-08" },
  { id: "mtg-dmu", franchiseId: "mtg", name: "Dominaria United", code: "DMU", language: "en", releaseDate: "2022-09-09" },
  { id: "mtg-ltr", franchiseId: "mtg", name: "The Lord of the Rings: Tales of Middle-earth", code: "LTR", language: "en", releaseDate: "2023-06-23" },
];

const ptcgImage = (setPath: string, number: string) =>
  `https://images.pokemontcg.io/${setPath}/${number}.png`;

type SeedCard = Card & {
  /** Illustrative NM reference value in MYR used by the sample price generator. */
  sampleBaseMyr: number;
  /** Illustrative popularity 0..1: drives how many sample listings/sales exist. */
  sampleLiquidity: number;
  /** Illustrative: no Malaysian listings or sales, only an international reference. */
  sampleIntlOnly?: boolean;
  variants: Omit<CardVariant, "cardId">[];
};

const en = (edition = "standard", finish: CardVariant["finish"] = "holo") => ({
  id: "",
  language: "en" as const,
  edition,
  finish,
  label: "",
});

function card(
  base: Omit<SeedCard, "variants" | "externalIds"> & {
    externalIds?: Record<string, string>;
    variants?: Omit<CardVariant, "cardId">[];
  },
): SeedCard {
  const variants = (base.variants ?? [en()]).map((v) => ({
    ...v,
    id: v.id || `${base.id}:${v.language}:${v.edition}:${v.finish}`,
    label: v.label || defaultVariantLabel(v),
  }));
  return { externalIds: {}, ...base, variants };
}

function defaultVariantLabel(v: Omit<CardVariant, "cardId" | "id" | "label">): string {
  const lang = v.language === "ja" ? "Japanese" : v.language === "en" ? "English" : v.language;
  const parts = [lang];
  if (v.edition === "1st-edition") parts.push("1st Edition");
  else if (v.edition === "unlimited") parts.push("Unlimited");
  if (v.finish === "foil") parts.push("Foil");
  if (v.finish === "parallel") parts.push("Parallel");
  if (v.finish === "reverse-holo") parts.push("Reverse Holo");
  return parts.join(" · ");
}

export const SEED_CARDS: SeedCard[] = [
  // Pokémon (EN)
  card({ id: "pkm-base1-4", franchiseId: "pokemon", setId: "pkm-base1", name: "Charizard", number: "4/102", rarity: "Rare Holo", imageUrl: ptcgImage("base1", "4"), externalIds: { pokemontcg: "base1-4" }, sampleBaseMyr: 1850, sampleLiquidity: 0.35,
    variants: [en("unlimited"), en("1st-edition")] }),
  card({ id: "pkm-swsh7-215", franchiseId: "pokemon", setId: "pkm-swsh7", name: "Umbreon VMAX (Alternate Art)", number: "215/203", rarity: "Rare Secret", imageUrl: ptcgImage("swsh7", "215"), externalIds: { pokemontcg: "swsh7-215" }, sampleBaseMyr: 6200, sampleLiquidity: 0.55 }),
  card({ id: "pkm-swsh7-218", franchiseId: "pokemon", setId: "pkm-swsh7", name: "Rayquaza VMAX (Alternate Art)", number: "218/203", rarity: "Rare Secret", imageUrl: ptcgImage("swsh7", "218"), externalIds: { pokemontcg: "swsh7-218" }, sampleBaseMyr: 2400, sampleLiquidity: 0.45 }),
  card({ id: "pkm-sv2-269", franchiseId: "pokemon", setId: "pkm-sv2", name: "Iono", number: "269/193", rarity: "Special Illustration Rare", imageUrl: ptcgImage("sv2", "269"), externalIds: { pokemontcg: "sv2-269" }, sampleBaseMyr: 340, sampleLiquidity: 0.7 }),
  card({ id: "pkm-sv3-223", franchiseId: "pokemon", setId: "pkm-sv3", name: "Charizard ex", number: "223/197", rarity: "Special Illustration Rare", imageUrl: ptcgImage("sv3", "223"), externalIds: { pokemontcg: "sv3-223" }, sampleBaseMyr: 420, sampleLiquidity: 0.75 }),
  card({ id: "pkm-sv3pt5-6", franchiseId: "pokemon", setId: "pkm-sv3pt5", name: "Charizard ex", number: "006/165", rarity: "Double Rare", imageUrl: ptcgImage("sv3pt5", "6"), externalIds: { pokemontcg: "sv3pt5-6" }, sampleBaseMyr: 45, sampleLiquidity: 0.9 }),
  card({ id: "pkm-sv3pt5-25", franchiseId: "pokemon", setId: "pkm-sv3pt5", name: "Pikachu", number: "025/165", rarity: "Common", imageUrl: ptcgImage("sv3pt5", "25"), externalIds: { pokemontcg: "sv3pt5-25" }, sampleBaseMyr: 3, sampleLiquidity: 0.6,
    variants: [en("standard", "normal"), en("standard", "reverse-holo")] }),
  card({ id: "pkm-sv3pt5-199", franchiseId: "pokemon", setId: "pkm-sv3pt5", name: "Charizard ex", number: "199/165", rarity: "Special Illustration Rare", imageUrl: ptcgImage("sv3pt5", "199"), externalIds: { pokemontcg: "sv3pt5-199" }, sampleBaseMyr: 980, sampleLiquidity: 0.85 }),
  card({ id: "pkm-sv3pt5-205", franchiseId: "pokemon", setId: "pkm-sv3pt5", name: "Mew ex", number: "205/165", rarity: "Hyper Rare", imageUrl: ptcgImage("sv3pt5", "205"), externalIds: { pokemontcg: "sv3pt5-205" }, sampleBaseMyr: 210, sampleLiquidity: 0.5 }),
  card({ id: "pkm-sv4pt5-234", franchiseId: "pokemon", setId: "pkm-sv4pt5", name: "Charizard ex", number: "234/091", rarity: "Special Illustration Rare", imageUrl: ptcgImage("sv4pt5", "234"), externalIds: { pokemontcg: "sv4pt5-234" }, sampleBaseMyr: 560, sampleLiquidity: 0.65 }),
  card({ id: "pkm-sv8-238", franchiseId: "pokemon", setId: "pkm-sv8", name: "Pikachu ex", number: "238/191", rarity: "Special Illustration Rare", imageUrl: ptcgImage("sv8", "238"), externalIds: { pokemontcg: "sv8-238" }, sampleBaseMyr: 1150, sampleLiquidity: 0.8 }),
  card({ id: "pkm-sv8pt5-161", franchiseId: "pokemon", setId: "pkm-sv8pt5", name: "Umbreon ex", number: "161/131", rarity: "Special Illustration Rare", imageUrl: ptcgImage("sv8pt5", "161"), externalIds: { pokemontcg: "sv8pt5-161" }, sampleBaseMyr: 4800, sampleLiquidity: 0.9 }),
  // Pokémon (JP) — a separate printing with its own set and numbering.
  card({ id: "pkm-sv2a-201", franchiseId: "pokemon", setId: "pkm-sv2a", name: "Charizard ex", number: "201/165", rarity: "SAR", imageUrl: null, sampleBaseMyr: 620, sampleLiquidity: 0.7,
    variants: [{ id: "", language: "ja", edition: "standard", finish: "holo", label: "" }] }),
  // One Piece — EN and JP share numbering, so language is a variant.
  card({ id: "op-op01-120", franchiseId: "one-piece", setId: "op-op01", name: "Shanks", number: "OP01-120", rarity: "Secret Rare", imageUrl: null, sampleBaseMyr: 260, sampleLiquidity: 0.6,
    variants: [en("standard", "normal"), { id: "", language: "ja", edition: "standard", finish: "normal", label: "" }, { id: "", language: "ja", edition: "standard", finish: "parallel", label: "" }] }),
  card({ id: "op-op01-001", franchiseId: "one-piece", setId: "op-op01", name: "Roronoa Zoro", number: "OP01-001", rarity: "Leader", imageUrl: null, sampleBaseMyr: 18, sampleLiquidity: 0.7,
    variants: [en("standard", "normal"), { id: "", language: "ja", edition: "standard", finish: "normal", label: "" }] }),
  card({ id: "op-op05-119", franchiseId: "one-piece", setId: "op-op05", name: "Monkey.D.Luffy", number: "OP05-119", rarity: "Secret Rare", imageUrl: null, sampleBaseMyr: 520, sampleLiquidity: 0.75,
    variants: [en("standard", "normal"), { id: "", language: "ja", edition: "standard", finish: "normal", label: "" }] }),
  // Yu-Gi-Oh!
  card({ id: "ygo-lob-001", franchiseId: "yugioh", setId: "ygo-lob", name: "Blue-Eyes White Dragon", number: "LOB-EN001", rarity: "Ultra Rare", imageUrl: null, sampleBaseMyr: 380, sampleLiquidity: 0.3,
    variants: [en("unlimited"), en("1st-edition")] }),
  card({ id: "ygo-lob-005", franchiseId: "yugioh", setId: "ygo-lob", name: "Dark Magician", number: "LOB-EN005", rarity: "Ultra Rare", imageUrl: null, sampleBaseMyr: 240, sampleLiquidity: 0.3,
    variants: [en("unlimited"), en("1st-edition")] }),
  // Magic: The Gathering
  card({ id: "mtg-dmu-107", franchiseId: "mtg", setId: "mtg-dmu", name: "Sheoldred, the Apocalypse", number: "107", rarity: "Mythic Rare", imageUrl: null, sampleBaseMyr: 290, sampleLiquidity: 0.5, sampleIntlOnly: true,
    variants: [en("standard", "normal"), en("standard", "foil")] }),
  card({ id: "mtg-ltr-246", franchiseId: "mtg", setId: "mtg-ltr", name: "The One Ring", number: "246", rarity: "Mythic Rare", imageUrl: null, sampleBaseMyr: 330, sampleLiquidity: 0.45,
    variants: [en("standard", "normal"), en("standard", "foil")] }),
];

/** Relative value multipliers for variants (illustrative only). */
export function sampleVariantMultiplier(v: Pick<CardVariant, "edition" | "finish" | "language">): number {
  let m = 1;
  if (v.edition === "1st-edition") m *= 3.2;
  if (v.finish === "foil") m *= 1.6;
  if (v.finish === "parallel") m *= 2.8;
  if (v.finish === "reverse-holo") m *= 1.8;
  return m;
}
