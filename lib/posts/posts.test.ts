import { describe, expect, it } from "vitest";
import { franchiseSummary, paginate, postTotal, showsSampleMarket } from "./layout";
import { decodePostRequest, encodePostRequest, InvalidPostRequestError, type PostRequest } from "./payload";
import { generatePostText, priceLine } from "./text";
import { sortByPriority } from "./build";
import { parseInlinePhotos, validateInlinePhoto } from "./inline-photos";
import type { PostItem, PostOptions } from "./types";

function item(over: Partial<PostItem> = {}): PostItem {
  return {
    key: "k",
    cardName: "Charizard ex",
    setCode: "MEW",
    number: "199/165",
    language: "EN",
    variantExtra: "",
    condition: "NM",
    quantity: 1,
    priceMyr: 500,
    marketMyr: 520,
    marketBasis: "my-sold",
    marketIsSample: false,
    imageUrl: null,
    franchiseName: "Pokémon",
    franchiseColor: "#f5c518",
    ...over,
  };
}

const OPTS: PostOptions = { kind: "wtb", template: "grid", size: "square", priceMode: "own", title: "", contact: "" };
const NOW = new Date("2026-12-14T04:00:00Z");

describe("paginate", () => {
  const many = (n: number) => Array.from({ length: n }, (_, i) => item({ key: String(i) }));

  it("returns one empty page for no items", () => {
    expect(paginate([], "grid", "square")).toHaveLength(1);
  });

  it("splits grid pages by capacity", () => {
    const pages = paginate(many(9), "grid", "square");
    expect(pages.map((p) => p.items.length)).toEqual([4, 4, 1]);
    expect(pages.every((p) => p.layout === "grid")).toBe(true);
  });

  it("keeps every item exactly once for 20+ cards", () => {
    for (const t of ["grid", "list", "showcase"] as const) {
      for (const s of ["square", "portrait", "story"] as const) {
        const pages = paginate(many(23), t, s);
        const keys = pages.flatMap((p) => [...p.heroes, ...p.items].map((i) => i.key));
        expect(keys).toEqual(many(23).map((i) => i.key));
      }
    }
  });

  it("showcase puts up to 3 heroes first, overflow continues as list pages", () => {
    const pages = paginate(many(10), "showcase", "portrait");
    expect(pages[0]).toMatchObject({ layout: "showcase" });
    expect(pages[0].heroes).toHaveLength(3);
    expect(pages[0].items).toHaveLength(2);
    expect(pages.slice(1).every((p) => p.layout === "list")).toBe(true);
  });

  it("showcase with one card is a single hero page", () => {
    const pages = paginate(many(1), "showcase", "square");
    expect(pages).toHaveLength(1);
    expect(pages[0].heroes).toHaveLength(1);
  });
});

describe("postTotal", () => {
  it("multiplies by quantity and counts unpriced copies", () => {
    const t = postTotal([item({ quantity: 2 }), item({ priceMyr: null, quantity: 3 })], "own");
    expect(t).toMatchObject({ totalMyr: 1000, unpricedCount: 3, totalCards: 5 });
  });

  it("'both' falls back to market when no own price", () => {
    expect(postTotal([item({ priceMyr: null })], "both").totalMyr).toBe(520);
  });

  it("flags sample market data in market mode", () => {
    expect(postTotal([item({ marketIsSample: true })], "market").includesSample).toBe(true);
    expect(postTotal([item({ marketIsSample: true })], "own").includesSample).toBe(false);
  });

  it("has no total when prices are hidden", () => {
    expect(postTotal([item()], "none").totalMyr).toBeNull();
  });
});

describe("text", () => {
  it("labels intl references distinctly from Malaysian ones", () => {
    expect(priceLine(item({ marketBasis: "intl-reference" }), { kind: "wtb", priceMode: "market" })).toBe("Intl ref ~RM520");
    expect(priceLine(item(), { kind: "wtb", priceMode: "market" })).toBe("Mkt ref ~RM520");
  });

  it("uses 'Open to offers' for WTB items without a target", () => {
    expect(priceLine(item({ priceMyr: null }), { kind: "wtb", priceMode: "own" })).toBe("Open to offers");
  });

  it("WhatsApp uses *bold*, Facebook stays plain", () => {
    const wa = generatePostText([item()], OPTS, "whatsapp", NOW);
    const fb = generatePostText([item()], OPTS, "facebook", NOW);
    expect(wa).toContain("*WTB*");
    expect(wa).toContain("*Charizard ex*");
    expect(fb).not.toContain("*");
  });

  it("includes title, quantity, details, total and contact", () => {
    const text = generatePostText(
      [item({ quantity: 2, variantExtra: "1st Edition" })],
      { ...OPTS, title: "MEW chase", contact: "@kimmy" },
      "facebook",
      NOW,
    );
    expect(text).toContain("WTB · MEW chase");
    expect(text).toContain("Charizard ex ×2");
    expect(text).toContain("MEW 199/165 · EN · NM · 1st Edition");
    expect(text).toContain("Target RM500");
    expect(text).toContain("Est. budget: RM1,000 · 2 cards");
    expect(text).toContain("Contact: @kimmy");
    expect(text).toContain("14 Dec 2026");
  });

  it("discloses sample market refs only when shown", () => {
    const items = [item({ marketIsSample: true })];
    expect(generatePostText(items, { ...OPTS, priceMode: "market" }, "facebook", NOW)).toContain("illustrative sample data");
    expect(generatePostText(items, OPTS, "facebook", NOW)).not.toContain("sample");
    expect(showsSampleMarket(items, "both")).toBe(true);
  });

  it("summarises franchises once each", () => {
    expect(franchiseSummary([item(), item(), item({ franchiseName: "One Piece" })])).toBe("Pokémon · One Piece");
  });
});

describe("payload", () => {
  const req: PostRequest = {
    options: { ...OPTS, title: "Ünïcode ✓", contact: "wa.me/60123" },
    items: [{ variantId: "pkm-sv3pt5-199:en:standard:holo", condition: "LP", quantity: 2, priceMyr: 450.5 }],
  };

  it("round-trips, including non-ASCII text", () => {
    const encoded = encodePostRequest(req);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodePostRequest(encoded)).toEqual(req);
  });

  it("round-trips WTS flags", () => {
    const wts: PostRequest = {
      options: { ...OPTS, kind: "wts" },
      items: [
        { variantId: "a", condition: "NM", quantity: 1, priceMyr: 10, reserved: true, negotiable: true },
        { variantId: "b", condition: "LP", quantity: 2, priceMyr: null, negotiable: true },
      ],
    };
    expect(decodePostRequest(encodePostRequest(wts))).toEqual(wts);
  });

  it("rejects malformed input", () => {
    const bad = (wire: unknown) => Buffer.from(JSON.stringify(wire)).toString("base64url");
    expect(() => decodePostRequest("!!!")).toThrow(InvalidPostRequestError);
    expect(() => decodePostRequest(bad({ k: "xyz" }))).toThrow(InvalidPostRequestError);
    expect(() =>
      decodePostRequest(bad({ k: "wtb", t: "grid", s: "square", p: "own", ti: "", c: "", i: [["v", "NM", 0, null]] })),
    ).toThrow(InvalidPostRequestError);
    expect(() =>
      decodePostRequest(bad({ k: "wtb", t: "grid", s: "square", p: "own", ti: "", c: "", i: [["v", "XX", 1, null]] })),
    ).toThrow(InvalidPostRequestError);
  });
});

describe("WTS text", () => {
  it("marks reserved and nego items and adds the seller note", () => {
    const text = generatePostText(
      [item({ reserved: true, negotiable: true, note: "Pack fresh, double sleeved\nMeet-up KL" })],
      { ...OPTS, kind: "wts" },
      "facebook",
      NOW,
    );
    expect(text).toContain("WTS");
    expect(text).toContain("Charizard ex (Reserved)");
    expect(text).toContain("   RM500 nego");
    expect(text).toContain("Pack fresh, double sleeved");
    expect(text).not.toContain("Meet-up KL");
    expect(text).toContain("Total: RM500");
  });
});

describe("inline photos", () => {
  const jpeg = (bytes: number) => `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(bytes)]).toString("base64")}`;

  it("accepts small JPEGs only, checking magic bytes", () => {
    expect(validateInlinePhoto(jpeg(2000))).not.toBeNull();
    expect(validateInlinePhoto(jpeg(400 * 1024))).toBeNull();
    const png = `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(2000)]).toString("base64")}`;
    expect(validateInlinePhoto(png)).toBeNull();
    expect(validateInlinePhoto("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull();
    expect(validateInlinePhoto("https://example.com/a.jpg")).toBeNull();
  });

  it("keys photos by item index and drops invalid ones", () => {
    const photos = parseInlinePhotos({ "0": jpeg(2000), "1": "nope", "7": jpeg(2000), x: jpeg(2000) }, 3);
    expect([...photos.keys()]).toEqual([0]);
    expect(parseInlinePhotos(["a"], 3).size).toBe(0);
  });
});

describe("sortByPriority", () => {
  it("is stable within a priority", () => {
    const sorted = sortByPriority([
      { id: "a", priority: "low" as const },
      { id: "b", priority: "high" as const },
      { id: "c", priority: "medium" as const },
      { id: "d", priority: "high" as const },
    ]);
    expect(sorted.map((x) => x.id)).toEqual(["b", "d", "c", "a"]);
  });
});
