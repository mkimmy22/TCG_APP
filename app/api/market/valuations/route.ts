import { NextResponse } from "next/server";
import { catalog, market } from "@/lib/data";
import { isCondition } from "@/lib/catalog/reference";
import { valuationKey } from "@/lib/user-data/valuation";
import { toCardSlim, type CardSlim, type ConditionCode, type LanguageCode } from "@/types/catalog";
import type { MarketSummary, PricePoint } from "@/types/market";

export interface ValuationItem {
  key: string;
  card: CardSlim;
  variantId: string;
  variantLabel: string;
  language: LanguageCode;
  summary: MarketSummary;
}

export interface ValuationsResponse {
  items: ValuationItem[];
  series: Record<string, PricePoint[]>;
}

const MAX_ITEMS = 500;
const MAX_HISTORY_DAYS = 180;

/**
 * POST { items: [{ variantId, condition }], historyDays?: number }
 * Market summaries (and optional daily history) for a set of owned or wanted
 * variants. POST because a collection can exceed URL length limits.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }

  const { items, historyDays = 0 } = (body ?? {}) as { items?: unknown; historyDays?: unknown };
  if (!Array.isArray(items) || items.length > MAX_ITEMS) {
    return NextResponse.json({ error: `items must be an array of at most ${MAX_ITEMS}` }, { status: 400 });
  }
  if (typeof historyDays !== "number" || historyDays < 0 || historyDays > MAX_HISTORY_DAYS) {
    return NextResponse.json({ error: `historyDays must be 0–${MAX_HISTORY_DAYS}` }, { status: 400 });
  }

  const keys = new Map<string, { variantId: string; condition: ConditionCode }>();
  for (const item of items) {
    const { variantId, condition } = (item ?? {}) as { variantId?: unknown; condition?: unknown };
    if (typeof variantId !== "string" || !isCondition(condition)) {
      return NextResponse.json({ error: "Each item needs a variantId and a valid condition" }, { status: 400 });
    }
    keys.set(valuationKey(variantId, condition), { variantId, condition });
  }

  const resolved = new Map(
    (await catalog.getVariants([...new Set([...keys.values()].map((k) => k.variantId))])).map((r) => [r.variant.id, r]),
  );

  const response: ValuationsResponse = { items: [], series: {} };
  for (const [key, k] of keys) {
    const hit = resolved.get(k.variantId);
    if (!hit) continue; // unknown variant (e.g. removed from catalog): omitted
    response.items.push({
      key,
      card: toCardSlim(hit.card),
      variantId: k.variantId,
      variantLabel: hit.variant.label,
      language: hit.variant.language,
      summary: await market.getSummary(k.variantId, k.condition),
    });
    if (historyDays > 0) {
      response.series[key] = (await market.getSeries(k.variantId, k.condition, historyDays)).points;
    }
  }

  return NextResponse.json(response);
}
