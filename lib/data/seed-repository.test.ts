import { describe, expect, it } from "vitest";
import { parseExploreParams, exploreHref } from "@/lib/explore/params";
import { samplePriceRecords } from "./seed/prices";
import { seedCatalog, seedMarket } from "./seed-repository";

const search = (raw: Record<string, string>) => seedCatalog.searchCards(parseExploreParams(raw));

describe("seed catalog search", () => {
  it("matches names without accents and by card number", async () => {
    expect((await search({ q: "charizard 199" })).items.map((l) => l.card.id)).toEqual(["pkm-sv3pt5-199"]);
    expect((await search({ q: "OP01-120" })).items[0].card.name).toBe("Shanks");
    expect((await search({ q: "pokemon" })).total).toBeGreaterThan(5);
  });

  it("filters by franchise and language and picks the matching variant", async () => {
    const r = await search({ franchise: "one-piece", lang: "ja" });
    expect(r.items.length).toBeGreaterThan(0);
    expect(r.items.every((l) => l.card.franchiseId === "one-piece" && l.variant.language === "ja")).toBe(true);
  });

  it("sorts by price descending with unpriced cards last", async () => {
    const prices = (await search({ sort: "price-desc" })).items.map((l) => l.summary.estimateMyr ?? -1);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });
});

describe("sample price data", () => {
  it("is always flagged as sample and from a sample source", () => {
    const records = samplePriceRecords();
    expect(records.length).toBeGreaterThan(100);
    expect(records.every((r) => r.isSample && r.sourceId.startsWith("sample-"))).toBe(true);
  });

  it("is deterministic", async () => {
    const a = await seedMarket.getSummary("pkm-sv3pt5-199:en:standard:holo", "NM");
    const b = await seedMarket.getSummary("pkm-sv3pt5-199:en:standard:holo", "NM");
    expect(a).toEqual(b);
    expect(a.estimateMyr).not.toBeNull();
  });
});

describe("explore params", () => {
  it("rejects invalid values and drops defaults from URLs", () => {
    const p = parseExploreParams({ condition: "MINT", sort: "bogus", page: "-2", lang: "xx" });
    expect(p).toMatchObject({ condition: "NM", sort: "relevance", page: 1, language: undefined });
    expect(exploreHref(p)).toBe("/explore");
    expect(exploreHref({ ...p, q: "pika", page: 2 })).toBe("/explore?q=pika&page=2");
  });
});
