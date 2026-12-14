import type { ConditionCode } from "@/types/catalog";
import type { EstimateBasis } from "@/types/market";
import type { Priority } from "@/types/user-data";

/** WTB = want to buy, WTS = want to sell. */
export type PostKind = "wtb" | "wts";
export type PostTemplate = "grid" | "list" | "showcase";
export type PostSize = "square" | "portrait" | "story";
/** Which prices appear on the post. "own" = target price (WTB) or asking price (WTS). */
export type PriceMode = "own" | "market" | "both" | "none";
export type TextChannel = "facebook" | "whatsapp";

export const POST_SIZES: Record<PostSize, { width: number; height: number; label: string; hint: string }> = {
  square: { width: 1080, height: 1080, label: "Square", hint: "Instagram, Carousell" },
  portrait: { width: 1080, height: 1350, label: "Portrait", hint: "Instagram, Facebook" },
  story: { width: 1080, height: 1920, label: "Story", hint: "Stories, WhatsApp status" },
};

export const POST_TEMPLATES: Record<PostTemplate, { label: string; description: string }> = {
  grid: { label: "Grid", description: "Card art in a grid" },
  list: { label: "List", description: "Compact rows, fits more cards" },
  showcase: { label: "Showcase", description: "Up to 3 hero cards, rest listed" },
};

export const PRICE_MODES: Record<PriceMode, { label: string }> = {
  own: { label: "My prices" },
  market: { label: "Market ref" },
  both: { label: "Both" },
  none: { label: "No prices" },
};

export const OWN_PRICE_LABEL: Record<PostKind, string> = { wtb: "Target", wts: "Price" };
export const KIND_LABEL: Record<PostKind, string> = { wtb: "WTB", wts: "WTS" };
export const KIND_VERB: Record<PostKind, string> = { wtb: "Looking to buy", wts: "Selling" };

/** One card line on a post, fully resolved (names, prices) and ready to render. */
export interface PostItem {
  key: string;
  cardName: string;
  setCode: string;
  number: string;
  /** Short language tag, e.g. "EN", "JP". */
  language: string;
  /** Edition/finish beyond language, e.g. "1st Edition · Holo"; empty for standard. */
  variantExtra: string;
  condition: ConditionCode;
  quantity: number;
  /** Target price (WTB) or asking price (WTS), per copy. */
  priceMyr: number | null;
  /** Estimated market price per copy, if any. */
  marketMyr: number | null;
  marketBasis: EstimateBasis;
  marketIsSample: boolean;
  imageUrl: string | null;
  franchiseName: string;
  franchiseColor: string;
  priority?: Priority;
  /** WTS: on hold for a buyer. */
  reserved?: boolean;
  /** WTS: open to offers. */
  negotiable?: boolean;
  /** WTS: seller's note, first line shown in text posts. */
  note?: string;
}

export interface PostOptions {
  kind: PostKind;
  template: PostTemplate;
  size: PostSize;
  priceMode: PriceMode;
  title: string;
  contact: string;
}
