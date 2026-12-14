"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatMyr, formatSignedMyr } from "@/lib/format";
import { removeCollectionEntry, updateCollectionEntry } from "@/lib/user-data/mutations";
import { ctx, update, useUserData } from "@/lib/user-data/store";
import { useValuations } from "@/lib/user-data/use-valuations";
import { collectionTotals, valuationKey } from "@/lib/user-data/valuation";
import type { MarketSummary } from "@/types/market";
import { CardImage } from "@/components/cards/card-image";
import { BasisBadge, SampleBadge } from "@/components/market/price-bits";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { CollectionIcon, SearchIcon, TrashIcon } from "@/components/ui/icons";
import { buttonClass, panelClass } from "@/components/ui/styles";

/**
 * Collection list (first version). Full analytics, folders and bulk editing
 * arrive with the Collection Manager milestone.
 */
export function CollectionView() {
  const data = useUserData();
  const [query, setQuery] = useState("");
  const items = useMemo(
    () => data?.collection.map((e) => ({ variantId: e.variantId, condition: e.condition })) ?? null,
    [data],
  );
  const valuations = useValuations(items);
  const ready = valuations.status === "ready" ? valuations.data : null;
  const byKey = useMemo(() => new Map(ready?.items.map((i) => [i.key, i]) ?? []), [ready]);
  const summaries = useMemo(() => {
    const m = new Map<string, MarketSummary>();
    ready?.items.forEach((i) => m.set(i.key, i.summary));
    return m;
  }, [ready]);

  if (data === null) return <div className="h-64 animate-pulse rounded-xl bg-surface-2" aria-busy="true" />;

  if (data.collection.length === 0) {
    return (
      <EmptyState
        icon={<CollectionIcon />}
        title="No cards yet"
        actions={
          <Link href="/explore" className={buttonClass("primary")}>
            <SearchIcon size={18} /> Find cards to add
          </Link>
        }
      >
        Open any card in Explore and choose “Add to collection”.
      </EmptyState>
    );
  }

  const totals = collectionTotals(data.collection, summaries);
  const q = query.trim().toLowerCase();
  const rows = data.collection.filter((e) => {
    if (!q) return true;
    const item = byKey.get(valuationKey(e.variantId, e.condition));
    return item ? `${item.card.name} ${item.card.number} ${item.card.setName}`.toLowerCase().includes(q) : true;
  });

  return (
    <div className="flex flex-col gap-4">
      <dl className={`${panelClass} grid grid-cols-2 gap-4 p-4 text-sm sm:grid-cols-4`}>
        <div>
          <dt className="flex items-center gap-1.5 text-muted">Value {totals.usesSampleData && <SampleBadge />}</dt>
          <dd className="text-lg font-semibold tabular-nums">{ready ? formatMyr(totals.valueMyr) : "…"}</dd>
        </div>
        <div>
          <dt className="text-muted">Invested</dt>
          <dd className="text-lg font-semibold tabular-nums">{formatMyr(totals.investedMyr)}</dd>
        </div>
        <div>
          <dt className="text-muted">Gain/loss</dt>
          <dd className={`text-lg font-semibold tabular-nums ${totals.unrealisedMyr >= 0 ? "text-gain" : "text-loss"}`}>
            {ready ? formatSignedMyr(totals.unrealisedMyr) : "…"}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Cards</dt>
          <dd className="text-lg font-semibold tabular-nums">
            {totals.totalCards} <span className="text-sm font-normal text-muted">({totals.uniqueCards} unique)</span>
          </dd>
        </div>
      </dl>

      <label className="sr-only" htmlFor="collection-filter">
        Filter collection
      </label>
      <input
        id="collection-filter"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Filter by name, number or set"
        className="h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-base placeholder:text-muted"
      />

      {valuations.status === "error" && (
        <p role="alert" className="text-sm text-loss">
          Couldn&apos;t load prices. <button type="button" onClick={valuations.retry} className="underline">Retry</button>
        </p>
      )}

      <ul className={`${panelClass} divide-y divide-line`}>
        {rows.map((e) => {
          const item = byKey.get(valuationKey(e.variantId, e.condition));
          const s = item?.summary;
          const value = s?.estimateMyr != null ? s.estimateMyr * e.quantity : null;
          const cost = e.purchasePriceMyr != null ? e.purchasePriceMyr * e.quantity : null;
          const name = item?.card.name ?? "Card";
          return (
            <li key={e.id} className="flex items-center gap-3 px-3 py-3">
              <Link href={`/cards/${e.cardId}?variant=${encodeURIComponent(e.variantId)}&condition=${e.condition}`} className="w-12 shrink-0">
                {item ? (
                  <CardImage src={item.card.imageUrl} name={item.card.name} number={item.card.number} franchiseColor={item.card.franchiseColor} sizes="48px" />
                ) : (
                  <div className="aspect-[63/88] animate-pulse rounded bg-surface-2" />
                )}
              </Link>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{name}</p>
                <p className="truncate text-xs text-muted">
                  {item ? `${item.card.setCode} ${item.card.number} · ${item.variantLabel} · ` : ""}
                  {e.condition}
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {e.forSale && <Badge tone="accent">For sale</Badge>}
                  {e.forTrade && <Badge>Trade</Badge>}
                  {e.isDemo && <Badge tone="info">Demo</Badge>}
                  {s && s.basis !== "my-sold" && <BasisBadge basis={s.basis} />}
                  {s?.isStale && <Badge tone="warn">Outdated</Badge>}
                </div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <p className="text-sm font-semibold tabular-nums">{value !== null ? formatMyr(value) : "—"}</p>
                {cost !== null && value !== null && (
                  <p className={`text-xs tabular-nums ${value - cost >= 0 ? "text-gain" : "text-loss"}`}>{formatSignedMyr(value - cost)}</p>
                )}
                <div className="flex items-center">
                  <button
                    type="button"
                    aria-label={`Decrease quantity of ${name}`}
                    disabled={e.quantity <= 1}
                    onClick={() => update((st) => updateCollectionEntry(st, ctx(), e.id, { quantity: e.quantity - 1 }, name))}
                    className="flex size-9 items-center justify-center rounded-md text-lg text-fg-2 hover:bg-surface-2 disabled:opacity-30"
                  >
                    −
                  </button>
                  <span className="w-7 text-center text-sm tabular-nums" aria-label="Quantity">
                    {e.quantity}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase quantity of ${name}`}
                    onClick={() => update((st) => updateCollectionEntry(st, ctx(), e.id, { quantity: e.quantity + 1 }, name))}
                    className="flex size-9 items-center justify-center rounded-md text-lg text-fg-2 hover:bg-surface-2"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() => {
                      if (window.confirm(`Remove ${name} from your collection?`)) update((st) => removeCollectionEntry(st, ctx(), e.id, name));
                    }}
                    className="ml-1 flex size-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-loss"
                  >
                    <TrashIcon size={16} />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
