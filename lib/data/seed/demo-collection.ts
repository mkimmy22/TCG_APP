import type { ConditionCode } from "@/types/catalog";
import type { CardRef } from "@/lib/user-data/mutations";
import { SEED_CARDS } from "./catalog";

/**
 * Optional demo collection a new user can load to see the dashboard working.
 * Purchase prices and dates are illustrative. Entries are flagged `isDemo`
 * and can be removed in one step.
 */
const DEMO: { cardId: string; variantIndex: number; condition: ConditionCode; quantity: number; paid: number | null; date: string | null }[] = [
  { cardId: "pkm-sv3pt5-199", variantIndex: 0, condition: "NM", quantity: 1, paid: 820, date: "2026-07-12" },
  { cardId: "pkm-sv3pt5-6", variantIndex: 0, condition: "NM", quantity: 3, paid: 38, date: "2026-06-02" },
  { cardId: "pkm-sv8pt5-161", variantIndex: 0, condition: "NM", quantity: 1, paid: 4100, date: "2026-09-20" },
  { cardId: "pkm-sv2-269", variantIndex: 0, condition: "LP", quantity: 2, paid: 250, date: "2026-05-18" },
  { cardId: "pkm-sv3pt5-25", variantIndex: 1, condition: "NM", quantity: 4, paid: null, date: null },
  { cardId: "op-op01-120", variantIndex: 1, condition: "NM", quantity: 1, paid: 230, date: "2026-08-03" },
  { cardId: "op-op05-119", variantIndex: 0, condition: "NM", quantity: 1, paid: 600, date: "2026-10-11" },
  { cardId: "ygo-lob-001", variantIndex: 0, condition: "LP", quantity: 1, paid: 260, date: "2026-04-21" },
];

export interface DemoEntry {
  ref: CardRef;
  condition: ConditionCode;
  quantity: number;
  purchasePriceMyr: number | null;
  purchaseDate: string | null;
}

export function demoCollection(): DemoEntry[] {
  return DEMO.flatMap((d) => {
    const card = SEED_CARDS.find((c) => c.id === d.cardId);
    const variant = card?.variants[d.variantIndex];
    if (!card || !variant) return [];
    return [{
      ref: { cardId: card.id, variantId: variant.id, franchiseId: card.franchiseId, cardName: card.name },
      condition: d.condition,
      quantity: d.quantity,
      purchasePriceMyr: d.paid,
      purchaseDate: d.date,
    }];
  });
}
