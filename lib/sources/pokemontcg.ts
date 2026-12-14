import type {
  SourceCard,
  SourceCardPage,
  SourceCardQuery,
} from "@/types/sources";

/**
 * pokemontcg.io v2 adapter (card data only; English cards).
 * Used by catalog import jobs, never by user requests directly.
 * Docs: https://docs.pokemontcg.io
 */

// Overridable so local dev/tests can point at a mock server.
const API_BASE =
  process.env.POKEMONTCG_API_BASE ?? "https://api.pokemontcg.io/v2";
export const PAGE_SIZE = 24;
/** Card data changes rarely; cache search responses for an hour. */
const REVALIDATE_SECONDS = 60 * 60;

// Subset of the pokemontcg.io card schema that we read.
interface PtcgSet {
  id: string;
  name: string;
  series?: string;
  printedTotal?: number;
  ptcgoCode?: string;
  releaseDate?: string;
}

interface PtcgCard {
  id: string;
  name: string;
  number: string;
  rarity?: string;
  set: PtcgSet;
  images?: { small?: string; large?: string };
}

export interface PtcgCardsResponse {
  data: PtcgCard[];
  page: number;
  pageSize: number;
  count: number;
  totalCount: number;
}

/** Strip characters that would break out of a quoted Lucene term. */
function sanitize(value: string): string {
  return value.replace(/["\\]/g, "").replace(/\s+/g, " ").trim();
}

/**
 * Build a pokemontcg.io `q` string. Name and set match as prefixes
 * ("char" finds "Charizard"); number matches exactly, ignoring any
 * "/total" suffix the user typed (e.g. "4/102" → "4").
 */
export function buildQuery(query: SourceCardQuery): string {
  const clauses: string[] = [];

  const name = sanitize(query.name ?? "");
  if (name) clauses.push(`name:"${name}*"`);

  const set = sanitize(query.set ?? "");
  if (set) {
    clauses.push(
      `(set.name:"${set}*" OR set.ptcgoCode:"${set}" OR set.id:"${set}")`,
    );
  }

  const number = sanitize(query.number ?? "").split("/")[0].trim();
  if (number) clauses.push(`number:"${number}"`);

  return clauses.join(" ");
}

export function parseCard(raw: PtcgCard): SourceCard {
  return {
    id: raw.id,
    franchiseId: "pokemon",
    name: raw.name,
    number: raw.number,
    rarity: raw.rarity ?? null,
    language: "en",
    set: {
      id: raw.set.id,
      name: raw.set.name,
      code: raw.set.ptcgoCode ?? null,
      series: raw.set.series ?? null,
      printedTotal: raw.set.printedTotal ?? null,
      releaseDate: raw.set.releaseDate ?? null,
    },
    imageUrl: raw.images?.small ?? null,
    imageUrlLarge: raw.images?.large ?? null,
    externalIds: { pokemontcg: raw.id },
  };
}

export function parseSearchResponse(raw: PtcgCardsResponse): SourceCardPage {
  return {
    cards: raw.data.map(parseCard),
    page: raw.page,
    pageSize: raw.pageSize,
    totalCount: raw.totalCount,
  };
}

export class PokemonTcgError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "PokemonTcgError";
  }
}

export async function searchCards(
  query: SourceCardQuery,
): Promise<SourceCardPage> {
  const q = buildQuery(query);
  const page = Math.max(1, Math.floor(query.page ?? 1));
  if (!q) return { cards: [], page, pageSize: PAGE_SIZE, totalCount: 0 };

  const params = new URLSearchParams({
    q,
    page: String(page),
    pageSize: String(PAGE_SIZE),
    orderBy: "-set.releaseDate,number",
    select: "id,name,number,rarity,set,images",
  });

  const headers: HeadersInit = {};
  // Optional: raises the rate limit. Works without a key.
  if (process.env.POKEMONTCG_API_KEY) {
    headers["X-Api-Key"] = process.env.POKEMONTCG_API_KEY;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/cards?${params}`, {
      headers,
      next: { revalidate: REVALIDATE_SECONDS },
    });
  } catch (err) {
    throw new PokemonTcgError(
      `Could not reach pokemontcg.io: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!res.ok) {
    throw new PokemonTcgError(
      `pokemontcg.io responded ${res.status} ${res.statusText}`,
      res.status,
    );
  }

  return parseSearchResponse((await res.json()) as PtcgCardsResponse);
}
