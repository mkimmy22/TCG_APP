import { describe, expect, it } from "vitest";
import fixture from "./__fixtures__/pokemontcg-search-charizard.json";
import {
  buildQuery,
  parseSearchResponse,
  type PtcgCardsResponse,
} from "./pokemontcg";

describe("buildQuery", () => {
  it("returns an empty string when no fields are set", () => {
    expect(buildQuery({})).toBe("");
    expect(buildQuery({ name: "  ", set: "", number: " " })).toBe("");
  });

  it("prefix-matches the name", () => {
    expect(buildQuery({ name: "char" })).toBe('name:"char*"');
  });

  it("matches set by name prefix, code, or id", () => {
    expect(buildQuery({ set: "MEW" })).toBe(
      '(set.name:"MEW*" OR set.ptcgoCode:"MEW" OR set.id:"MEW")',
    );
  });

  it("drops the /total suffix from card numbers", () => {
    expect(buildQuery({ number: "4/102" })).toBe('number:"4"');
  });

  it("combines fields with AND semantics", () => {
    expect(buildQuery({ name: "Charizard", number: "4" })).toBe(
      'name:"Charizard*" number:"4"',
    );
  });

  it("strips quotes and backslashes so input cannot break the query", () => {
    expect(buildQuery({ name: 'Mr. "Mime\\' })).toBe('name:"Mr. Mime*"');
  });
});

describe("parseSearchResponse", () => {
  const result = parseSearchResponse(fixture as PtcgCardsResponse);

  it("keeps paging metadata", () => {
    expect(result).toMatchObject({ page: 1, pageSize: 24, totalCount: 3 });
    expect(result.cards).toHaveLength(3);
  });

  it("normalizes a card", () => {
    expect(result.cards[0]).toEqual({
      id: "sv3pt5-6",
      franchiseId: "pokemon",
      name: "Charizard ex",
      number: "6",
      rarity: "Double Rare",
      language: "en",
      set: {
        id: "sv3pt5",
        name: "151",
        code: "MEW",
        series: "Scarlet & Violet",
        printedTotal: 165,
        releaseDate: "2023/09/22",
      },
      imageUrl: "https://images.pokemontcg.io/sv3pt5/6.png",
      imageUrlLarge: "https://images.pokemontcg.io/sv3pt5/6_hires.png",
      externalIds: { pokemontcg: "sv3pt5-6" },
    });
  });

  it("fills missing optional fields with null", () => {
    const charmander = result.cards[2];
    expect(charmander.rarity).toBeNull();
    expect(charmander.set.code).toBeNull();
  });
});
