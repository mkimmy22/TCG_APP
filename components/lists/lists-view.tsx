"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatMyr } from "@/lib/format";
import type { PurchaseList, PurchaseListEntry } from "@/types/user-data";
import type { ValuationItem } from "@/app/api/market/valuations/route";
import { sortByPriority } from "@/lib/posts/build";
import { createPurchaseList, deletePurchaseList, removePurchaseListEntry, renamePurchaseList } from "@/lib/user-data/mutations";
import { ctx, update, useUserData } from "@/lib/user-data/store";
import { useValuations } from "@/lib/user-data/use-valuations";
import { valuationKey } from "@/lib/user-data/valuation";
import { validateListName } from "@/lib/user-data/validation";
import { CardImage } from "@/components/cards/card-image";
import { SampleBadge } from "@/components/market/price-bits";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { EditIcon, ImageIcon, ListIcon, PlusIcon, TagIcon, TrashIcon } from "@/components/ui/icons";
import { EditListEntryForm } from "./edit-list-entry-form";
import { buttonClass, inputClass, panelClass } from "@/components/ui/styles";

type Tab = "wtb" | "wts";

export function ListsView() {
  const [tab, setTab] = useState<Tab>("wtb");
  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="List type" className="grid grid-cols-2 rounded-xl bg-surface-2 p-1 sm:w-80">
        {(
          [
            ["wtb", "Purchase lists (WTB)"],
            ["wts", "Selling lists (WTS)"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className="h-10 rounded-lg text-sm font-medium text-muted aria-selected:bg-surface aria-selected:text-fg aria-selected:shadow-raised"
          >
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel">{tab === "wtb" ? <PurchaseLists /> : <SellingLists />}</div>
    </div>
  );
}

function SellingLists() {
  return (
    <EmptyState
      icon={<TagIcon />}
      title="Selling lists are coming next"
      actions={
        <Link href="/collection" className={buttonClass("secondary")}>
          Go to collection
        </Link>
      }
    >
      WTS lists will be built from cards in your collection, with your own photos, asking prices and a shareable post
      generator. Mark cards as “Available for sale” now so they&apos;re ready.
    </EmptyState>
  );
}

function PurchaseLists() {
  const data = useUserData();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const items = useMemo(
    () => data?.purchaseListEntries.map((e) => ({ variantId: e.variantId, condition: e.condition })) ?? null,
    [data],
  );
  const valuations = useValuations(items);
  const byKey = useMemo(
    () => new Map(valuations.status === "ready" ? valuations.data.items.map((i) => [i.key, i]) : []),
    [valuations],
  );

  if (data === null) return <div className="h-48 animate-pulse rounded-xl bg-surface-2" aria-busy="true" />;

  function onCreate(e: React.FormEvent) {
    e.preventDefault();
    const err = validateListName(name);
    setError(err);
    if (err) return;
    update((s) => createPurchaseList(s, ctx(), name).state);
    setName("");
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={onCreate} noValidate className="flex flex-col gap-1.5">
        <label htmlFor="new-list" className="text-sm font-medium">
          New purchase list
        </label>
        <div className="flex gap-2">
          <input
            id="new-list"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. One Piece Master Set"
            maxLength={60}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "new-list-error" : undefined}
            className={inputClass}
          />
          <button type="submit" className={buttonClass("primary")}>
            <PlusIcon size={18} /> Create
          </button>
        </div>
        {error && (
          <p id="new-list-error" className="text-sm text-loss">
            {error}
          </p>
        )}
      </form>

      {data.purchaseLists.length === 0 ? (
        <EmptyState icon={<ListIcon />} title="No purchase lists yet">
          Create a list above, or tap “Want to buy” on any card. Then turn the list into a WTB post for Facebook groups,
          WhatsApp or Instagram.
        </EmptyState>
      ) : (
        data.purchaseLists.map((list) => (
          <PurchaseListCard
            key={list.id}
            list={list}
            entries={sortByPriority(data.purchaseListEntries.filter((e) => e.listId === list.id))}
            byKey={byKey}
          />
        ))
      )}
    </div>
  );
}

function PurchaseListCard({
  list,
  entries,
  byKey,
}: {
  list: PurchaseList;
  entries: PurchaseListEntry[];
  byKey: Map<string, ValuationItem>;
}) {
  const [editing, setEditing] = useState<PurchaseListEntry | null>(null);
  const [renaming, setRenaming] = useState(false);

  let marketBudget = 0;
  let targetBudget = 0;
  let missing = 0;
  let sample = false;
  for (const e of entries) {
    const s = byKey.get(valuationKey(e.variantId, e.condition))?.summary;
    if (s?.isSample) sample = true;
    if (s?.estimateMyr != null) marketBudget += s.estimateMyr * e.quantity;
    else missing += e.quantity;
    targetBudget += (e.targetPriceMyr ?? s?.estimateMyr ?? 0) * e.quantity;
  }
  const editingItem = editing ? byKey.get(valuationKey(editing.variantId, editing.condition)) : undefined;

  return (
    <section className={`${panelClass} flex flex-col`} aria-label={list.name}>
      <header className="flex flex-wrap items-center gap-2 border-b border-line p-4">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">{list.name}</h2>
          <p className="text-xs text-muted">
            {entries.length} card{entries.length === 1 ? "" : "s"}
          </p>
        </div>
        <button
          type="button"
          aria-label={`Rename list ${list.name}`}
          onClick={() => setRenaming(true)}
          className="flex size-10 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
        >
          <EditIcon size={18} />
        </button>
        <button
          type="button"
          aria-label={`Delete list ${list.name}`}
          onClick={() => {
            if (window.confirm(`Delete “${list.name}” and its ${entries.length} card(s)?`)) update((s) => deletePurchaseList(s, list.id));
          }}
          className="flex size-10 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-loss"
        >
          <TrashIcon size={18} />
        </button>
        {entries.length > 0 && (
          <Link href={`/lists/${list.id}/post`} className={`${buttonClass("primary", "sm")} w-full sm:order-first sm:ml-auto sm:w-auto`}>
            <ImageIcon size={18} /> Create post
          </Link>
        )}
      </header>
      {entries.length === 0 ? (
        <p className="p-4 text-sm text-muted">
          Empty list. <Link href="/explore" className="text-accent underline">Find cards</Link>
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {entries.map((e) => {
            const item = byKey.get(valuationKey(e.variantId, e.condition));
            return (
              <li key={e.id} className="flex items-center gap-3 py-2.5 pl-4 pr-2">
                {item ? (
                  <CardImage src={item.card.imageUrl} name={item.card.name} number={item.card.number} franchiseColor={item.card.franchiseColor} sizes="40px" className="w-10 shrink-0" />
                ) : (
                  <div className="aspect-[63/88] w-10 shrink-0 animate-pulse rounded bg-surface-2" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {item ? (
                      <Link href={`/cards/${item.card.id}`} className="hover:underline">
                        {item.card.name}
                      </Link>
                    ) : (
                      "…"
                    )}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {item ? `${item.card.setCode} ${item.card.number} · ${item.variantLabel} · ` : ""}
                    {e.condition} · ×{e.quantity}
                  </p>
                  {e.priority === "high" && (
                    <span className="mt-0.5 inline-flex whitespace-nowrap">
                      <Badge tone="accent">High priority</Badge>
                    </span>
                  )}
                </div>
                <div className="text-right text-sm">
                  <p className="font-semibold tabular-nums">{e.targetPriceMyr !== null ? formatMyr(e.targetPriceMyr) : "—"}</p>
                  <p className="text-xs text-muted tabular-nums">
                    Mkt {item?.summary.estimateMyr != null ? formatMyr(item.summary.estimateMyr) : "—"}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Edit ${item?.card.name ?? "card"}`}
                  onClick={() => setEditing(e)}
                  className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
                >
                  <EditIcon size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {entries.length > 0 && (
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-4 text-sm">
          <span className="flex items-center gap-2 text-muted">
            Estimated budget {sample && <SampleBadge />}
          </span>
          <span className="text-right">
            <span className="block font-semibold tabular-nums">{formatMyr(targetBudget)} at target</span>
            <span className="text-xs text-muted tabular-nums">
              {formatMyr(marketBudget)} at market{missing > 0 ? ` · ${missing} unpriced` : ""}
            </span>
          </span>
        </footer>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={`Edit ${editingItem?.card.name ?? "card"}`}
        description={editingItem ? `${editingItem.card.setCode} ${editingItem.card.number} · ${editingItem.variantLabel}` : undefined}
      >
        {editing && (
          <EditListEntryForm
            key={editing.id}
            entry={editing}
            estimateMyr={editingItem?.summary.estimateMyr ?? null}
            onDone={() => setEditing(null)}
            onCancel={() => setEditing(null)}
            onRemove={() => {
              update((s) => removePurchaseListEntry(s, editing.id));
              setEditing(null);
            }}
          />
        )}
      </Dialog>
      <Dialog open={renaming} onClose={() => setRenaming(false)} title="Rename list">
        {renaming && <RenameListForm list={list} onDone={() => setRenaming(false)} />}
      </Dialog>
    </section>
  );
}

function RenameListForm({ list, onDone }: { list: PurchaseList; onDone: () => void }) {
  const [value, setValue] = useState(list.name);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const err = validateListName(value);
        setError(err);
        if (err) return;
        update((s) => renamePurchaseList(s, ctx(), list.id, value));
        onDone();
      }}
      className="flex flex-col gap-4"
    >
      <Field label="List name" error={error ?? undefined}>
        {(p) => <input {...p} value={value} onChange={(e) => setValue(e.target.value)} maxLength={60} autoFocus className={inputClass} />}
      </Field>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} className={buttonClass("ghost")}>
          Cancel
        </button>
        <button type="submit" className={buttonClass("primary")}>
          Save
        </button>
      </div>
    </form>
  );
}
