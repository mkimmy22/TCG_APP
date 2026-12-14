import type { ConditionCode } from "@/types/catalog";
import { isCondition } from "@/lib/catalog/reference";
import { POST_SIZES, POST_TEMPLATES, PRICE_MODES, type PostKind, type PostOptions, type PostSize, type PostTemplate, type PriceMode } from "./types";

/**
 * Compact, URL-safe description of a post image request. The browser sends
 * only ids and the user's own numbers; the server resolves card names,
 * images and market prices itself so labels can't be spoofed.
 */

export interface PostRequestItem {
  variantId: string;
  condition: ConditionCode;
  quantity: number;
  /** Target (WTB) or asking (WTS) price per copy. */
  priceMyr: number | null;
  reserved?: boolean;
  negotiable?: boolean;
}

const FLAG_RESERVED = 1;
const FLAG_NEGOTIABLE = 2;

export interface PostRequest {
  options: PostOptions;
  items: PostRequestItem[];
}

export const MAX_POST_ITEMS = 60;
const MAX_TEXT = 80;

type Wire = {
  k: PostKind;
  t: PostTemplate;
  s: PostSize;
  p: PriceMode;
  ti: string;
  c: string;
  /** [variantId, condition, qty, price, flags?] */
  i: ([string, ConditionCode, number, number | null] | [string, ConditionCode, number, number | null, number])[];
};

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): string {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)));
}

export function encodePostRequest(req: PostRequest): string {
  const wire: Wire = {
    k: req.options.kind,
    t: req.options.template,
    s: req.options.size,
    p: req.options.priceMode,
    ti: req.options.title.slice(0, MAX_TEXT),
    c: req.options.contact.slice(0, MAX_TEXT),
    i: req.items.slice(0, MAX_POST_ITEMS).map((it) => {
      const flags = (it.reserved ? FLAG_RESERVED : 0) | (it.negotiable ? FLAG_NEGOTIABLE : 0);
      return flags ? [it.variantId, it.condition, it.quantity, it.priceMyr, flags] : [it.variantId, it.condition, it.quantity, it.priceMyr];
    }),
  };
  return toBase64Url(JSON.stringify(wire));
}

export class InvalidPostRequestError extends Error {}

/** Decode and validate; throws InvalidPostRequestError on anything malformed. */
export function decodePostRequest(encoded: string): PostRequest {
  let wire: Partial<Wire>;
  try {
    wire = JSON.parse(fromBase64Url(encoded)) as Partial<Wire>;
  } catch {
    throw new InvalidPostRequestError("Payload is not valid");
  }
  const fail = (m: string): never => {
    throw new InvalidPostRequestError(m);
  };
  if (wire.k !== "wtb" && wire.k !== "wts") fail("Invalid kind");
  if (!wire.t || !(wire.t in POST_TEMPLATES)) fail("Invalid template");
  if (!wire.s || !(wire.s in POST_SIZES)) fail("Invalid size");
  if (!wire.p || !(wire.p in PRICE_MODES)) fail("Invalid price mode");
  if (typeof wire.ti !== "string" || typeof wire.c !== "string") fail("Invalid text");
  if (!Array.isArray(wire.i) || wire.i.length > MAX_POST_ITEMS) fail("Invalid items");

  const items = (wire.i ?? []).map((row): PostRequestItem => {
    if (!Array.isArray(row) || (row.length !== 4 && row.length !== 5)) return fail("Invalid item");
    const [variantId, condition, quantity, price] = row;
    const flags = row.length === 5 ? row[4] : 0;
    if (!Number.isInteger(flags) || flags < 0 || flags > 3) fail("Invalid flags");
    if (typeof variantId !== "string" || variantId.length > 200) fail("Invalid variant");
    if (!isCondition(condition)) fail("Invalid condition");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 9999) fail("Invalid quantity");
    if (price !== null && (typeof price !== "number" || !Number.isFinite(price) || price < 0)) fail("Invalid price");
    const item: PostRequestItem = { variantId, condition, quantity, priceMyr: price };
    if (flags & FLAG_RESERVED) item.reserved = true;
    if (flags & FLAG_NEGOTIABLE) item.negotiable = true;
    return item;
  });

  return {
    options: {
      kind: wire.k as PostKind,
      template: wire.t as PostTemplate,
      size: wire.s as PostSize,
      priceMode: wire.p as PriceMode,
      title: (wire.ti as string).slice(0, MAX_TEXT),
      contact: (wire.c as string).slice(0, MAX_TEXT),
    },
    items,
  };
}
