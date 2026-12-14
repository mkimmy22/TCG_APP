import type { CSSProperties, ReactNode } from "react";
import { formatDate } from "@/lib/format";
import { franchiseSummary, type PostPage, type PostTotal } from "@/lib/posts/layout";
import { postMoney, priceParts } from "@/lib/posts/text";
import { POST_THEME as T } from "@/lib/posts/theme";
import { KIND_LABEL, KIND_VERB, POST_SIZES, type PostItem, type PostOptions } from "@/lib/posts/types";

/**
 * Post image layouts for next/og (Satori). Satori supports flexbox only:
 * every element with more than one child must be display:flex, and sizes are
 * computed here rather than left to CSS grid.
 */

const CARD_RATIO = 88 / 63;
const PAD = 44;
const GAP = 20;
const HEADER_H = 104;
const FOOTER_H = 112;
const NOTE_H = 48;

export interface PostImageProps {
  options: PostOptions;
  page: PostPage;
  pageIndex: number;
  pageCount: number;
  /** All items in the post (for the franchise line). */
  allItems: PostItem[];
  total: PostTotal;
  showSampleNote: boolean;
  /** Source URL → inlined data URI (null = unavailable → placeholder). */
  images: Map<string, string | null>;
  /** Items per page to size against, so all pages of a post share one scale. */
  fitCount: number;
  generatedAt: Date;
}

// Emoji would make Satori fetch glyphs from a CDN at render time; drop them.
const PICTOGRAPHIC = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;
export function imageSafe(text: string): string {
  return text.replace(PICTOGRAPHIC, "").replace(/\s+/g, " ").trim();
}

const oneLine: CSSProperties = { display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };

export function PostImage(props: PostImageProps) {
  const { options, page, pageIndex, pageCount, total, showSampleNote } = props;
  const { width, height } = POST_SIZES[options.size];
  const bodyW = width - PAD * 2;
  const bodyH = height - PAD * 2 - HEADER_H - FOOTER_H - (showSampleNote ? NOTE_H : 0) - GAP * 2;

  let body: ReactNode;
  if (page.layout === "grid") body = <Grid {...props} items={page.items} w={bodyW} h={bodyH} />;
  else if (page.layout === "list") body = <List {...props} items={page.items} w={bodyW} h={bodyH} rows={props.fitCount} />;
  else body = <Showcase {...props} w={bodyW} h={bodyH} />;

  return (
    <div
      style={{
        width,
        height,
        display: "flex",
        flexDirection: "column",
        backgroundColor: T.canvas,
        color: T.fg,
        fontFamily: "Geist",
        padding: PAD,
        gap: GAP,
      }}
    >
      <Header options={options} items={props.allItems} pageIndex={pageIndex} pageCount={pageCount} />
      <div style={{ display: "flex", width: bodyW, height: bodyH }}>{body}</div>
      <Footer options={options} total={total} generatedAt={props.generatedAt} />
      {showSampleNote && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            height: NOTE_H,
            marginTop: -GAP / 2,
            padding: "0 20px",
            borderRadius: 12,
            backgroundColor: T.warnBg,
            color: T.warnFg,
            fontSize: 22,
          }}
        >
          Market refs are illustrative sample data, not real prices.
        </div>
      )}
    </div>
  );
}

function Header({ options, items, pageIndex, pageCount }: { options: PostOptions; items: PostItem[]; pageIndex: number; pageCount: number }) {
  const title = imageSafe(options.title);
  const games = franchiseSummary(items);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 28, height: HEADER_H }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: 96,
          padding: "0 26px",
          borderRadius: 18,
          backgroundColor: T.accent,
          color: T.onAccent,
          fontSize: 56,
          fontWeight: 700,
          letterSpacing: 1,
        }}
      >
        {KIND_LABEL[options.kind]}
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0, gap: 6 }}>
        <div style={{ ...oneLine, fontSize: 42, fontWeight: 700, lineHeight: 1.15 }}>{title || KIND_VERB[options.kind]}</div>
        {games && <div style={{ ...oneLine, fontSize: 28, color: T.muted }}>{games}</div>}
      </div>
      {pageCount > 1 && (
        <div style={{ display: "flex", fontSize: 28, color: T.muted, fontFamily: "Geist Mono" }}>
          {pageIndex + 1}/{pageCount}
        </div>
      )}
    </div>
  );
}

function Footer({ options, total, generatedAt }: { options: PostOptions; total: PostTotal; generatedAt: Date }) {
  const contact = imageSafe(options.contact);
  const label = options.kind === "wtb" ? "Est. budget" : "Total";
  const cards = `${total.totalCards} card${total.totalCards === 1 ? "" : "s"}`;
  const totalCaption =
    total.totalMyr !== null
      ? `${label} · ${cards}${total.unpricedCount > 0 ? ` · ${total.unpricedCount} unpriced` : ""}`
      : "Cards";
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        height: FOOTER_H,
        paddingTop: 16,
        borderTop: `2px solid ${T.line}`,
        gap: 32,
      }}
    >
      {/* No fragments: Satori lays them out as siblings of the parent. */}
      <div style={{ display: "flex", flexDirection: "column", gap: 2, flexShrink: 0 }}>
        <div style={{ display: "flex", fontSize: 22, color: T.muted }}>{totalCaption}</div>
        <div style={{ display: "flex", fontSize: 44, fontWeight: 700 }}>
          {total.totalMyr !== null ? postMoney(total.totalMyr) : String(total.totalCards)}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, minWidth: 0, flex: 1 }}>
        <div style={{ ...oneLine, maxWidth: 620, fontSize: 32, fontWeight: 600 }}>{contact || "PM me"}</div>
        <div style={{ ...oneLine, fontSize: 20, color: T.muted }}>
          {`${formatDate(generatedAt.toISOString())} · Prices in RM · Kad.my`}
        </div>
      </div>
    </div>
  );
}

/** Card art with a "Reserved" banner when the WTS item is on hold. */
function CardArt(props: { item: PostItem; images: Map<string, string | null>; w: number }) {
  const { item, w } = props;
  if (!item.reserved || w < 90) return <CardArtImage {...props} />;
  return (
    <div style={{ display: "flex", position: "relative" }}>
      <CardArtImage {...props} />
      <div
        style={{
          display: "flex",
          position: "absolute",
          top: Math.round(w * 0.06),
          left: Math.round(w * 0.06),
          padding: `${Math.round(w * 0.015)}px ${Math.round(w * 0.04)}px`,
          borderRadius: 8,
          backgroundColor: T.warnBg,
          color: T.warnFg,
          fontSize: Math.max(16, Math.round(w * 0.075)),
          fontWeight: 700,
          letterSpacing: 1,
        }}
      >
        RESERVED
      </div>
    </div>
  );
}

function CardArtImage({ item, images, w }: { item: PostItem; images: Map<string, string | null>; w: number }) {
  const h = Math.round(w * CARD_RATIO);
  const src = item.imageUrl ? images.get(item.imageUrl) : null;
  const radius = Math.max(6, Math.round(w * 0.045));
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- rendered by Satori, not the browser
    return <img src={src} width={w} height={h} alt="" style={{ borderRadius: radius, objectFit: "cover" }} />;
  }
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: w,
        height: h,
        borderRadius: radius,
        backgroundColor: T.surface2,
        border: `2px solid ${T.line}`,
        borderTop: `${Math.max(6, Math.round(w * 0.04))}px solid ${item.franchiseColor}`,
        padding: Math.round(w * 0.08),
        overflow: "hidden",
      }}
    >
      {w >= 120 ? (
        <div style={{ display: "flex", fontSize: Math.round(w * 0.11), fontWeight: 600, color: T.fg2, lineHeight: 1.2 }}>{item.cardName}</div>
      ) : (
        <div style={{ display: "flex" }} />
      )}
      {w >= 100 ? (
        <div style={{ display: "flex", fontSize: Math.round(w * 0.08), color: T.muted, fontFamily: "Geist Mono" }}>{item.number}</div>
      ) : (
        <div style={{ display: "flex" }} />
      )}
    </div>
  );
}

function details(item: PostItem): string {
  return [`${item.setCode} ${item.number}`, item.language, item.condition, item.variantExtra].filter(Boolean).join(" · ");
}

function QtyBadge({ qty, size }: { qty: number; size: number }) {
  if (qty <= 1) return null;
  return (
    <div
      style={{
        display: "flex",
        padding: "2px 12px",
        borderRadius: 999,
        backgroundColor: T.canvas,
        border: `2px solid ${T.line}`,
        fontSize: size,
        fontWeight: 600,
        fontFamily: "Geist Mono",
      }}
    >
      ×{qty}
    </div>
  );
}

/** Pick the column count that gives the biggest card art for n items in w×h. */
export function fitGrid(n: number, w: number, h: number, textH: number, maxCols = 4) {
  let best = { cols: 1, imgW: 0 };
  for (let cols = 1; cols <= Math.max(1, Math.min(n, maxCols)); cols++) {
    const rows = Math.ceil(n / cols);
    const cellW = (w - GAP * (cols - 1)) / cols;
    const imgH = (h - GAP * (rows - 1)) / rows - textH;
    const imgW = Math.floor(Math.min(cellW, imgH / CARD_RATIO, 460));
    if (imgW > best.imgW) best = { cols, imgW };
  }
  return { ...best, cellW: Math.floor((w - GAP * (best.cols - 1)) / best.cols) };
}

function gridTextHeight(options: PostOptions): number {
  const name = 36;
  const detail = 30;
  const own = options.priceMode === "own" || options.priceMode === "both" ? 36 : 0;
  const market = options.priceMode === "market" || options.priceMode === "both" ? 30 : 0;
  return 12 + name + detail + own + market;
}

function Grid({ items, w, h, options, images, fitCount }: PostImageProps & { items: PostItem[]; w: number; h: number }) {
  const { cols, imgW, cellW } = fitGrid(Math.max(1, fitCount), w, h, gridTextHeight(options));
  const rows: PostItem[][] = [];
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  const scale = Math.min(1, Math.max(0.75, cellW / 280));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: GAP, width: w, justifyContent: "center" }}>
      {rows.map((row, r) => (
        <div key={r} style={{ display: "flex", gap: GAP, justifyContent: "center" }}>
          {row.map((item) => {
            const price = priceParts(item, options);
            return (
              <div key={item.key} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: cellW }}>
                <div style={{ display: "flex", position: "relative" }}>
                  <CardArt item={item} images={images} w={imgW} />
                  {item.quantity > 1 && (
                    <div style={{ display: "flex", position: "absolute", bottom: 10, right: 10 }}>
                      <QtyBadge qty={item.quantity} size={Math.round(26 * scale)} />
                    </div>
                  )}
                </div>
                <div style={{ ...oneLine, width: cellW, marginTop: 12, textAlign: "center", fontSize: Math.round(28 * scale), fontWeight: 600, lineHeight: 1.3 }}>
                  {item.cardName}
                </div>
                <div style={{ ...oneLine, width: cellW, textAlign: "center", fontSize: Math.round(22 * scale), color: T.muted, lineHeight: 1.4 }}>
                  {details(item)}
                </div>
                {price.own && (
                  <div style={{ ...oneLine, width: cellW, textAlign: "center", fontSize: Math.round(28 * scale), fontWeight: 700, color: T.accent, lineHeight: 1.3 }}>
                    {price.own}
                  </div>
                )}
                {price.market && (
                  <div style={{ ...oneLine, width: cellW, textAlign: "center", fontSize: Math.round(22 * scale), color: T.fg2, lineHeight: 1.4 }}>
                    {price.market}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function ListRow({ item, options, images, rowH, w }: { item: PostItem; options: PostOptions; images: Map<string, string | null>; rowH: number; w: number }) {
  const price = priceParts(item, options);
  const thumbW = Math.floor((rowH - 16) / CARD_RATIO);
  const s = Math.min(1, rowH / 150);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 24,
        width: w,
        height: rowH,
        padding: "0 20px 0 8px",
        borderRadius: 16,
        backgroundColor: T.surface,
      }}
    >
      <CardArt item={item} images={images} w={thumbW} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0, gap: 2 }}>
        <div style={{ ...oneLine, fontSize: Math.round(34 * s), fontWeight: 600 }}>{item.cardName}</div>
        <div style={{ ...oneLine, fontSize: Math.round(24 * s), color: T.muted }}>{details(item)}</div>
      </div>
      {item.reserved && (
        <div
          style={{
            display: "flex",
            padding: "4px 12px",
            borderRadius: 999,
            backgroundColor: T.warnBg,
            color: T.warnFg,
            fontSize: Math.round(22 * s),
            fontWeight: 700,
          }}
        >
          Reserved
        </div>
      )}
      <QtyBadge qty={item.quantity} size={Math.round(26 * s)} />
      {(price.own || price.market) && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2, maxWidth: 360 }}>
          {price.own && <div style={{ ...oneLine, fontSize: Math.round(34 * s), fontWeight: 700, color: T.accent }}>{price.own}</div>}
          {price.market && <div style={{ ...oneLine, fontSize: Math.round(24 * s), color: T.fg2 }}>{price.market}</div>}
        </div>
      )}
    </div>
  );
}

function List({ items, w, h, rows, options, images }: PostImageProps & { items: PostItem[]; w: number; h: number; rows: number }) {
  const gap = 14;
  const n = Math.max(1, rows);
  const rowH = Math.floor(Math.min(190, (h - gap * (n - 1)) / n));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap }}>
      {items.map((item) => (
        <ListRow key={item.key} item={item} options={options} images={images} rowH={rowH} w={w} />
      ))}
    </div>
  );
}

function Showcase(props: PostImageProps & { w: number; h: number }) {
  const { page, options, images, w, h } = props;
  const listGap = 14;
  const rowH = 132;
  const listH = page.items.length > 0 ? page.items.length * rowH + (page.items.length - 1) * listGap + GAP : 0;
  const heroH = h - listH;
  const { cols, imgW, cellW } = fitGrid(page.heroes.length, w, heroH, gridTextHeight(options) + 16, 3);
  const heroRows: PostItem[][] = [];
  for (let i = 0; i < page.heroes.length; i += cols) heroRows.push(page.heroes.slice(i, i + cols));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: GAP, width: w }}>
      <div style={{ display: "flex", flexDirection: "column", gap: GAP, height: heroH, justifyContent: "center" }}>
        {heroRows.map((row, r) => (
          <div key={r} style={{ display: "flex", gap: GAP, justifyContent: "center" }}>
            {row.map((item) => {
              const price = priceParts(item, options);
              return (
                <div key={item.key} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: cellW }}>
                  <CardArt item={item} images={images} w={imgW} />
                  <div style={{ ...oneLine, width: cellW, marginTop: 16, textAlign: "center", fontSize: 34, fontWeight: 700 }}>{item.cardName}</div>
                  <div style={{ ...oneLine, width: cellW, textAlign: "center", fontSize: 24, color: T.muted, lineHeight: 1.4 }}>
                    {`${details(item)}${item.quantity > 1 ? ` · ×${item.quantity}` : ""}`}
                  </div>
                  {price.own && (
                    <div style={{ ...oneLine, width: cellW, textAlign: "center", fontSize: 36, fontWeight: 700, color: T.accent }}>{price.own}</div>
                  )}
                  {price.market && <div style={{ ...oneLine, width: cellW, textAlign: "center", fontSize: 24, color: T.fg2 }}>{price.market}</div>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {page.items.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: listGap }}>
          {page.items.map((item) => (
            <ListRow key={item.key} item={item} options={options} images={images} rowH={rowH} w={w} />
          ))}
        </div>
      )}
    </div>
  );
}
