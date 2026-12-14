import { formatDate } from "@/lib/format";
import { franchiseSummary, postTotal, showsSampleMarket } from "./layout";
import { KIND_LABEL, KIND_VERB, OWN_PRICE_LABEL, type PostItem, type PostOptions, type TextChannel } from "./types";

/**
 * Post text for Facebook groups and WhatsApp. WhatsApp supports *bold* and
 * _italic_; Facebook group posts are plain text, so they use plain markers.
 */

const postNumber = new Intl.NumberFormat("en-MY", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** "RM1,250" / "RM12.50": the compact style used in Malaysian buy/sell groups. */
export function postMoney(v: number): string {
  const n = Number.isInteger(v) ? postNumber.format(v) : v.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `RM${n}`;
}
const money = postMoney;

function marketRef(item: PostItem): string | null {
  if (item.marketMyr === null) return null;
  const label = item.marketBasis === "intl-reference" ? "intl ref" : "mkt ref";
  return `${label} ~${money(item.marketMyr)}`;
}

/** Price strings for one card: the user's own price and/or a market reference, per mode. */
export function priceParts(
  item: PostItem,
  opts: Pick<PostOptions, "kind" | "priceMode">,
): { own: string | null; market: string | null } {
  const own =
    item.priceMyr !== null
      ? // WTS posts read "RM450 nego"; WTB keeps "Target" so buyers aren't mistaken for sellers.
        `${opts.kind === "wtb" ? `${OWN_PRICE_LABEL.wtb} ` : ""}${money(item.priceMyr)}${item.negotiable ? " nego" : ""}`
      : null;
  const openOffer = opts.kind === "wtb" ? "Open to offers" : "Price on request";
  const m = marketRef(item);
  switch (opts.priceMode) {
    case "none":
      return { own: null, market: null };
    case "own":
      return { own: own ?? openOffer, market: null };
    case "market":
      return { own: null, market: m ? m.charAt(0).toUpperCase() + m.slice(1) : "No market ref" };
    case "both":
      return { own: own ?? openOffer, market: m };
  }
}

export function priceLine(item: PostItem, opts: Pick<PostOptions, "kind" | "priceMode">): string | null {
  const { own, market } = priceParts(item, opts);
  if (own && market) return `${own} (${market})`;
  return own ?? market;
}

export function generatePostText(
  items: PostItem[],
  opts: PostOptions,
  channel: TextChannel,
  now: Date = new Date(),
): string {
  const b = (s: string) => (channel === "whatsapp" ? `*${s}*` : s);
  const i = (s: string) => (channel === "whatsapp" ? `_${s}_` : s);
  const kind = KIND_LABEL[opts.kind];
  const lines: string[] = [];

  const title = opts.title.trim();
  lines.push(b(title ? `${kind} · ${title}` : kind));
  const games = franchiseSummary(items);
  lines.push(`${KIND_VERB[opts.kind]}${games ? ` (${games})` : ""}:`);
  lines.push("");

  items.forEach((item, idx) => {
    const qty = item.quantity > 1 ? ` ×${item.quantity}` : "";
    lines.push(`${idx + 1}. ${b(item.cardName)}${qty}${item.reserved ? " (Reserved)" : ""}`);
    const details = [`${item.setCode} ${item.number}`, item.language, item.condition];
    // Edition/finish matters for value, e.g. "1st Edition", "Parallel".
    if (item.variantExtra) details.push(item.variantExtra);
    lines.push(`   ${details.join(" · ")}`);
    const price = priceLine(item, opts);
    if (price) lines.push(`   ${price}`);
    const note = item.note?.split("\n")[0].trim();
    if (note) lines.push(`   ${note.length > 80 ? `${note.slice(0, 79)}…` : note}`);
  });

  if (items.length === 0) lines.push(i("(no cards yet)"));

  const total = postTotal(items, opts.priceMode);
  if (total.totalMyr !== null && items.length > 0) {
    lines.push("");
    const label = opts.kind === "wtb" ? "Est. budget" : "Total";
    const note = total.unpricedCount > 0 ? ` (+${total.unpricedCount} unpriced)` : "";
    lines.push(`${b(label)}: ${money(total.totalMyr)}${note} · ${total.totalCards} card${total.totalCards === 1 ? "" : "s"}`);
  }

  lines.push("");
  if (opts.contact.trim()) lines.push(`Contact: ${opts.contact.trim()}`);
  else lines.push(opts.kind === "wtb" ? "PM me if you have any of these." : "PM me if interested.");

  const notes = [`Prices in RM · ${formatDate(now.toISOString())}`];
  if (showsSampleMarket(items, opts.priceMode)) notes.push("market refs are illustrative sample data");
  lines.push(i(notes.join(" · ")));

  return lines.join("\n");
}
