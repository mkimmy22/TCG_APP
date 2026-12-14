"use client";

import type { CollectionEntry } from "@/types/user-data";
import { formatMyr, formatSignedMyr } from "@/lib/format";
import { entryGain, entryValue, infoFor, type InfoMap } from "@/lib/user-data/analytics";
import { CardImage } from "@/components/cards/card-image";
import { BasisBadge } from "@/components/market/price-bits";
import { Badge } from "@/components/ui/badge";
import { ChevronRightIcon } from "@/components/ui/icons";

/** One collection entry: art, identity, status badges, value and gain. Tap to edit. */
export function EntryRow({
  entry: e,
  info,
  folderName,
  onEdit,
}: {
  entry: CollectionEntry;
  info: InfoMap;
  folderName?: string | null;
  onEdit: (entry: CollectionEntry) => void;
}) {
  const item = infoFor(info, e);
  const s = item?.summary;
  const value = entryValue(e, info);
  const gain = entryGain(e, info);
  const name = item?.card.name ?? "Loading…";

  return (
    <button
      type="button"
      onClick={() => onEdit(e)}
      aria-label={`Edit ${name}, ${e.condition}, quantity ${e.quantity}`}
      className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-surface-2/60"
    >
      {item ? (
        <CardImage
          src={item.card.imageUrl}
          name={item.card.name}
          number={item.card.number}
          franchiseColor={item.card.franchiseColor}
          sizes="48px"
          className="w-12 shrink-0"
        />
      ) : (
        <div className="aspect-[63/88] w-12 shrink-0 animate-pulse rounded bg-surface-2" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="truncate text-xs text-muted">
          {item ? `${item.card.setCode} ${item.card.number} · ${item.variantLabel} · ` : ""}
          {e.condition} · ×{e.quantity}
        </p>
        <div className="mt-1 flex flex-wrap gap-1">
          {folderName && <Badge>{folderName}</Badge>}
          {e.forSale && <Badge tone="accent">For sale</Badge>}
          {e.forTrade && <Badge>Trade</Badge>}
          {e.isDemo && <Badge tone="info">Demo</Badge>}
          {s && s.basis !== "my-sold" && <BasisBadge basis={s.basis} />}
          {s?.isStale && <Badge tone="warn">Outdated</Badge>}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5">
        <p className="text-sm font-semibold tabular-nums">{value !== null ? formatMyr(value, { compact: true }) : "—"}</p>
        {gain !== null ? (
          <p className={`text-xs tabular-nums ${gain > 0 ? "text-gain" : gain < 0 ? "text-loss" : "text-muted"}`}>{formatSignedMyr(gain)}</p>
        ) : (
          <p className="text-xs text-muted">{e.purchasePriceMyr === null ? "No cost" : "No price"}</p>
        )}
      </div>
      <ChevronRightIcon size={18} className="shrink-0 text-muted" />
    </button>
  );
}
