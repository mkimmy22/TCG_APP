"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { UserDataState } from "@/types/user-data";
import type { ValuationItem } from "@/app/api/market/valuations/route";
import { normalizeSearch } from "@/lib/format";
import { addSellingEntries, availableToList } from "@/lib/user-data/selling";
import { ctx, update } from "@/lib/user-data/store";
import { valuationKey } from "@/lib/user-data/valuation";
import { CardImage } from "@/components/cards/card-image";
import { Badge } from "@/components/ui/badge";
import { buttonClass, inputClass } from "@/components/ui/styles";

/** Pick collection cards to add to a selling list. Cards marked "for sale" come first. */
export function AddFromCollection({
  data,
  listId,
  byKey,
  onDone,
}: {
  data: UserDataState;
  listId: string;
  byKey: Map<string, ValuationItem>;
  onDone: (added: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  const rows = useMemo(() => {
    const q = normalizeSearch(query);
    return data.collection
      .map((c) => ({ c, item: byKey.get(valuationKey(c.variantId, c.condition)), available: availableToList(data, c.id) }))
      .filter((r) => !q || normalizeSearch(`${r.item?.card.name ?? ""} ${r.item?.card.setName ?? ""} ${r.item?.card.setCode ?? ""}`).includes(q))
      .sort((a, b) => Number(b.c.forSale) - Number(a.c.forSale) || Number(b.available > 0) - Number(a.available > 0));
  }, [data, byKey, query]);

  if (data.collection.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 text-sm text-fg-2">
        <p>Your collection is empty. Selling lists are built from cards you own, so add them to your collection first.</p>
        <Link href="/explore" className={buttonClass("primary")}>
          Find cards
        </Link>
      </div>
    );
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor="sell-search" className="sr-only">
        Search your collection
      </label>
      <input
        id="sell-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search your collection"
        className={inputClass}
      />
      <ul className="-mx-1 max-h-[50vh] divide-y divide-line overflow-y-auto">
        {rows.map(({ c, item, available }) => (
          <li key={c.id}>
            <label className={`flex min-h-14 items-center gap-3 px-1 py-2 ${available > 0 ? "cursor-pointer" : "opacity-60"}`}>
              <input
                type="checkbox"
                checked={selected.has(c.id)}
                disabled={available === 0}
                onChange={() => toggle(c.id)}
                className="size-5 shrink-0 accent-accent-solid"
              />
              {item ? (
                <CardImage src={item.card.imageUrl} name={item.card.name} number={item.card.number} franchiseColor={item.card.franchiseColor} sizes="32px" className="w-8 shrink-0" />
              ) : (
                <span className="aspect-[63/88] w-8 shrink-0 rounded bg-surface-2" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{item?.card.name ?? "…"}</span>
                <span className="block truncate text-xs text-muted">
                  {item ? `${item.card.setCode} ${item.card.number} · ${item.variantLabel} · ` : ""}
                  {c.condition} · {available > 0 ? `${available} of ${c.quantity} available` : "all copies listed"}
                </span>
              </span>
              {c.forSale && <Badge tone="accent">For sale</Badge>}
            </label>
          </li>
        ))}
        {rows.length === 0 && <li className="px-1 py-6 text-center text-sm text-muted">No cards match “{query}”.</li>}
      </ul>
      <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
        <span className="text-sm text-muted">{selected.size} selected</span>
        <button
          type="button"
          disabled={selected.size === 0}
          onClick={() => {
            const names = Object.fromEntries(
              data.collection.map((c) => [c.id, byKey.get(valuationKey(c.variantId, c.condition))?.card.name ?? "card"]),
            );
            update((s) => addSellingEntries(s, ctx(), listId, [...selected], names));
            onDone(selected.size);
          }}
          className={buttonClass("primary")}
        >
          Add {selected.size > 0 ? selected.size : ""} to list
        </button>
      </div>
    </div>
  );
}
