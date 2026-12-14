"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { SellingList, SellingListEntry, SellingStatus, UserDataState } from "@/types/user-data";
import type { ValuationItem } from "@/app/api/market/valuations/route";
import { formatDate, formatMyr } from "@/lib/format";
import { formatBytes } from "@/lib/photos/rules";
import { collectGarbage, listPhotos } from "@/lib/photos/store";
import { usePhotoUrl } from "@/lib/photos/use-photo-url";
import { availableToList, createSellingList, deleteSellingList, referencedPhotoIds, removeSellingEntry, renameSellingList } from "@/lib/user-data/selling";
import { ctx, update, useUserData } from "@/lib/user-data/store";
import { useValuations } from "@/lib/user-data/use-valuations";
import { valuationKey } from "@/lib/user-data/valuation";
import { validateListName } from "@/lib/user-data/validation";
import { CardImage } from "@/components/cards/card-image";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { CameraIcon, EditIcon, ImageIcon, PlusIcon, TagIcon, TrashIcon } from "@/components/ui/icons";
import { buttonClass, inputClass, panelClass } from "@/components/ui/styles";
import { AddFromCollection } from "./add-from-collection";
import { SellingEntryEditor } from "./selling-entry-editor";

const STATUS: Record<SellingStatus, { label: string; tone: "neutral" | "gain" | "warn" | "info" }> = {
  draft: { label: "Draft", tone: "neutral" },
  published: { label: "Published", tone: "gain" },
  reserved: { label: "Reserved", tone: "warn" },
  sold: { label: "Sold", tone: "info" },
};
const ORDER: Record<SellingStatus, number> = { published: 0, reserved: 1, draft: 2, sold: 3 };

export function SellingLists() {
  const data = useUserData();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Card details for listings and for the "add from collection" picker.
  const keys = useMemo(
    () =>
      data
        ? [...data.sellingListEntries, ...data.collection].map((e) => ({ variantId: e.variantId, condition: e.condition }))
        : null,
    [data],
  );
  const valuations = useValuations(keys);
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
    update((s) => createSellingList(s, ctx(), name).state);
    setName("");
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={onCreate} noValidate className="flex flex-col gap-1.5">
        <label htmlFor="new-selling-list" className="text-sm font-medium">
          New selling list
        </label>
        <div className="flex gap-2">
          <input
            id="new-selling-list"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. December clear-out"
            maxLength={60}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "new-selling-list-error" : undefined}
            className={inputClass}
          />
          <button type="submit" className={buttonClass("primary")}>
            <PlusIcon size={18} /> Create
          </button>
        </div>
        {error && (
          <p id="new-selling-list-error" className="text-sm text-loss">
            {error}
          </p>
        )}
      </form>

      {data.sellingLists.length === 0 ? (
        <EmptyState
          icon={<TagIcon />}
          title="No selling lists yet"
          actions={
            data.collection.length === 0 ? (
              <Link href="/collection" className={buttonClass("secondary")}>
                Go to collection
              </Link>
            ) : undefined
          }
        >
          Create a list above, then add cards from your collection with your own photos and asking prices.
        </EmptyState>
      ) : (
        data.sellingLists.map((list) => (
          <SellingListCard
            key={list.id}
            data={data}
            list={list}
            entries={data.sellingListEntries
              .filter((e) => e.listId === list.id)
              .sort((a, b) => ORDER[a.status] - ORDER[b.status])}
            byKey={byKey}
          />
        ))
      )}

      <PhotoStorageInfo data={data} />
    </div>
  );
}

function SellingListCard({
  data,
  list,
  entries,
  byKey,
}: {
  data: UserDataState;
  list: SellingList;
  entries: SellingListEntry[];
  byKey: Map<string, ValuationItem>;
}) {
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = entries.find((e) => e.id === editingId) ?? null;
  const editingItem = editing ? byKey.get(valuationKey(editing.variantId, editing.condition)) : undefined;

  const active = entries.filter((e) => e.status !== "sold");
  const sold = entries.filter((e) => e.status === "sold");
  const postable = active.filter((e) => e.status !== "draft").length;
  const askingTotal = active.reduce((n, e) => n + (e.askingPriceMyr ?? 0) * e.quantity, 0);
  const unpriced = active.filter((e) => e.askingPriceMyr === null).length;
  const soldTotal = sold.reduce((n, e) => n + (e.soldPriceMyr ?? 0) * e.quantity, 0);

  return (
    <section className={`${panelClass} flex flex-col`} aria-label={list.name}>
      <header className="flex flex-wrap items-center gap-2 border-b border-line p-4">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">{list.name}</h2>
          <p className="text-xs text-muted">
            {active.length} listing{active.length === 1 ? "" : "s"}
            {sold.length > 0 ? ` · ${sold.length} sold` : ""}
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
            if (window.confirm(`Delete “${list.name}”, its ${entries.length} listing(s) and their photos?`)) {
              update((s) => deleteSellingList(s, list.id));
            }
          }}
          className="flex size-10 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-loss"
        >
          <TrashIcon size={18} />
        </button>
        <div className="flex w-full gap-2 sm:order-first sm:ml-auto sm:w-auto">
          <button
            type="button"
            onClick={() => setAdding(true)}
            className={`${buttonClass(postable > 0 ? "secondary" : "primary", "sm")} flex-1 sm:flex-none`}
          >
            <PlusIcon size={18} /> Add from collection
          </button>
          {postable > 0 && (
            <Link href={`/lists/sell/${list.id}/post`} className={`${buttonClass("primary", "sm")} flex-1 sm:flex-none`}>
              <ImageIcon size={18} /> Create post
            </Link>
          )}
        </div>
      </header>

      {active.length === 0 && sold.length === 0 ? (
        <p className="p-4 text-sm text-muted">No cards yet. Add cards you own, then set prices and photos.</p>
      ) : (
        <ul className="divide-y divide-line">
          {active.map((e) => (
            <ListingRow key={e.id} entry={e} item={byKey.get(valuationKey(e.variantId, e.condition))} onOpen={() => setEditingId(e.id)} />
          ))}
        </ul>
      )}

      {sold.length > 0 && (
        <details className="border-t border-line">
          <summary className="flex min-h-12 cursor-pointer items-center justify-between px-4 text-sm">
            <span className="font-medium">Sold ({sold.length})</span>
            <span className="tabular-nums text-muted">{formatMyr(soldTotal)} received</span>
          </summary>
          <ul className="divide-y divide-line border-t border-line">
            {sold.map((e) => {
              const item = byKey.get(valuationKey(e.variantId, e.condition));
              return (
                <li key={e.id} className="flex items-center gap-3 py-2 pl-4 pr-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{item?.card.name ?? "…"}</span>
                    <span className="block text-xs text-muted">
                      ×{e.quantity} · {e.soldAt ? formatDate(e.soldAt) : ""}
                    </span>
                  </span>
                  <span className="tabular-nums">{e.soldPriceMyr !== null ? formatMyr(e.soldPriceMyr) : "—"}</span>
                  <button
                    type="button"
                    aria-label={`Delete sale record for ${item?.card.name ?? "card"}`}
                    onClick={() => update((s) => removeSellingEntry(s, e.id))}
                    className="flex size-10 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-loss"
                  >
                    <TrashIcon size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {active.length > 0 && (
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-4 text-sm">
          <span className="text-muted">Asking total</span>
          <span className="text-right">
            <span className="block font-semibold tabular-nums">{formatMyr(askingTotal)}</span>
            {unpriced > 0 && <span className="text-xs text-muted">{unpriced} without a price</span>}
          </span>
        </footer>
      )}

      <Dialog open={adding} onClose={() => setAdding(false)} title="Add from collection" description={`Choose cards to sell in “${list.name}”.`}>
        {adding && <AddFromCollection data={data} listId={list.id} byKey={byKey} onDone={() => setAdding(false)} />}
      </Dialog>
      <Dialog
        open={editing !== null}
        onClose={() => setEditingId(null)}
        title={editingItem?.card.name ?? "Edit listing"}
        description={
          editing && editingItem ? `${editingItem.card.setCode} ${editingItem.card.number} · ${editingItem.variantLabel} · ${editing.condition}` : undefined
        }
      >
        {editing && (
          <SellingEntryEditor
            key={editing.id}
            entry={editing}
            item={editingItem}
            maxQuantity={editing.collectionEntryId ? availableToList(data, editing.collectionEntryId, editing.id) : null}
            onClose={() => setEditingId(null)}
          />
        )}
      </Dialog>
      <Dialog open={renaming} onClose={() => setRenaming(false)} title="Rename list">
        {renaming && <RenameForm list={list} onDone={() => setRenaming(false)} />}
      </Dialog>
    </section>
  );
}

function ListingRow({ entry, item, onOpen }: { entry: SellingListEntry; item: ValuationItem | undefined; onOpen: () => void }) {
  const cover = usePhotoUrl(entry.photoIds[0] ?? null, "thumb");
  const status = STATUS[entry.status];
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-2">
        <span className="relative w-12 shrink-0">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element -- local object URL from IndexedDB
            <img src={cover} alt="" className="aspect-[3/4] w-12 rounded object-cover" />
          ) : item ? (
            <CardImage src={item.card.imageUrl} name={item.card.name} number={item.card.number} franchiseColor={item.card.franchiseColor} sizes="48px" className="w-12" />
          ) : (
            <span className="block aspect-[63/88] w-12 animate-pulse rounded bg-surface-2" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{item?.card.name ?? "…"}</span>
          <span className="block truncate text-xs text-muted">
            {item ? `${item.card.setCode} ${item.card.number} · ` : ""}
            {entry.condition} · ×{entry.quantity}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            <Badge tone={status.tone}>{status.label}</Badge>
            <span className={`inline-flex items-center gap-1 text-xs ${entry.photoIds.length === 0 ? "text-warn-fg" : "text-muted"}`}>
              <CameraIcon size={14} /> {entry.photoIds.length === 0 ? "No photos" : entry.photoIds.length}
            </span>
          </span>
        </span>
        <span className="text-right text-sm">
          <span className="block font-semibold tabular-nums">{entry.askingPriceMyr !== null ? formatMyr(entry.askingPriceMyr) : "Set price"}</span>
          <span className="block text-xs text-muted">
            {entry.negotiable ? "Nego · " : ""}Mkt {item?.summary.estimateMyr != null ? formatMyr(item.summary.estimateMyr) : "—"}
            {item?.summary.isSample ? " (sample)" : ""}
          </span>
        </span>
      </button>
    </li>
  );
}

function RenameForm({ list, onDone }: { list: SellingList; onDone: () => void }) {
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
        update((s) => renameSellingList(s, ctx(), list.id, value));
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

/** How much device storage listing photos use, after cleaning up leftovers. */
function PhotoStorageInfo({ data }: { data: UserDataState }) {
  const [usage, setUsage] = useState<{ count: number; bytes: number } | null>(null);
  const refs = useMemo(() => [...referencedPhotoIds(data)].sort().join(","), [data]);
  useEffect(() => {
    let cancelled = false;
    const referenced = new Set(refs ? refs.split(",") : []);
    collectGarbage(referenced)
      .then(() => listPhotos())
      .then((all) => {
        if (cancelled) return;
        const used = all.filter((p) => referenced.has(p.id));
        setUsage({ count: used.length, bytes: used.reduce((n, p) => n + p.bytes, 0) });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [refs]);

  if (!usage || usage.count === 0) return null;
  return (
    <p className="text-xs text-muted">
      {usage.count} listing photo{usage.count === 1 ? "" : "s"} stored on this device ({formatBytes(usage.bytes)}). They aren&apos;t
      backed up until accounts are available.
    </p>
  );
}
