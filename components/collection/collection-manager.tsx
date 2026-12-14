"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { PricePoint } from "@/types/market";
import type { CollectionEntry } from "@/types/user-data";
import { CONDITIONS, isCondition } from "@/lib/catalog/reference";
import { formatMyr, formatNumber, formatPct, formatSignedMyr } from "@/lib/format";
import {
  COLLECTION_SORTS,
  DEFAULT_FILTER,
  filterEntries,
  infoFor,
  sortEntries,
  type CollectionFilter,
  type CollectionSort,
  type InfoMap,
} from "@/lib/user-data/analytics";
import { removeCollectionEntry, updateCollectionEntry } from "@/lib/user-data/mutations";
import { ctx, update, useUserData } from "@/lib/user-data/store";
import { useValuations } from "@/lib/user-data/use-valuations";
import { collectionTotals, holdingsValueSeries } from "@/lib/user-data/valuation";
import { SampleBadge } from "@/components/market/price-bits";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { CollectionIcon, SearchIcon } from "@/components/ui/icons";
import { buttonClass, inputClass, panelClass, selectClass } from "@/components/ui/styles";
import { CollectionAnalytics } from "./collection-analytics";
import { CollectionEntryForm } from "./collection-entry-form";
import { EntryRow } from "./entry-row";
import { FolderManager } from "./folder-manager";

export type CollectionView = "cards" | "analytics";

interface FranchiseChip {
  id: string;
  name: string;
  color: string;
}

/** Keep game + view in the URL (shareable, back-button friendly) without a server round trip. */
function syncUrl(game: string | null, view: CollectionView) {
  const sp = new URLSearchParams();
  if (game) sp.set("game", game);
  if (view !== "cards") sp.set("view", view);
  const qs = sp.toString();
  window.history.replaceState(null, "", qs ? `/collection?${qs}` : "/collection");
}

export function CollectionManager({
  franchises,
  initialGame,
  initialView,
}: {
  franchises: FranchiseChip[];
  initialGame: string | null;
  initialView: CollectionView;
}) {
  const data = useUserData();
  const [view, setView] = useState<CollectionView>(initialView);
  const [filter, setFilter] = useState<CollectionFilter>({ ...DEFAULT_FILTER, franchiseId: initialGame });
  const [sort, setSort] = useState<CollectionSort>("recent");
  const [editing, setEditing] = useState<CollectionEntry | null>(null);
  const [foldersOpen, setFoldersOpen] = useState(false);

  const keys = useMemo(
    () => data?.collection.map((e) => ({ variantId: e.variantId, condition: e.condition })) ?? null,
    [data],
  );
  const valuations = useValuations(keys, 180);
  const ready = valuations.status === "ready" ? valuations.data : null;
  const info: InfoMap = useMemo(() => new Map(ready?.items.map((i) => [i.key, i]) ?? []), [ready]);
  const summaries = useMemo(() => new Map(ready?.items.map((i) => [i.key, i.summary]) ?? []), [ready]);
  const seriesMap = useMemo(() => new Map<string, PricePoint[]>(Object.entries(ready?.series ?? {})), [ready]);

  // Game filter scopes the summary and analytics; the other filters only scope the card list.
  const gameEntries = useMemo(
    () => (data?.collection ?? []).filter((e) => !filter.franchiseId || e.franchiseId === filter.franchiseId),
    [data, filter.franchiseId],
  );
  const totals = useMemo(() => collectionTotals(gameEntries, summaries), [gameEntries, summaries]);
  const history = useMemo(() => holdingsValueSeries(gameEntries, seriesMap), [gameEntries, seriesMap]);
  const visible = useMemo(
    () => (data ? sortEntries(filterEntries(data.collection, info, filter), info, sort) : []),
    [data, info, filter, sort],
  );
  const folderNames = useMemo(() => new Map(data?.folders.map((f) => [f.id, f.name]) ?? []), [data]);

  if (data === null) {
    return <div className="h-72 animate-pulse rounded-xl bg-surface-2" aria-busy="true" aria-label="Loading collection" />;
  }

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
        Open any card in Explore and choose “Add to collection”. You can record quantity, condition, what you paid and
        when, and sort cards into folders.
      </EmptyState>
    );
  }

  const owned = franchises.filter((f) => data.collection.some((e) => e.franchiseId === f.id));
  const setGame = (id: string | null) => {
    setFilter((f) => ({ ...f, franchiseId: id }));
    syncUrl(id, view);
  };
  const changeView = (v: CollectionView) => {
    setView(v);
    syncUrl(filter.franchiseId, v);
  };
  const filtersActive =
    filter.query !== "" || filter.folderId !== null || filter.condition !== null || filter.availability !== "all" || filter.duplicatesOnly;
  const editingName = editing ? (infoFor(info, editing)?.card.name ?? "Card") : "";
  const gainTone = totals.unrealisedMyr > 0 ? "text-gain" : totals.unrealisedMyr < 0 ? "text-loss" : "";

  return (
    <div className="flex flex-col gap-5">
      {/* Game scope */}
      {owned.length > 1 && (
        <div role="group" aria-label="Show collection for" className="scrollbar-none relative -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {[{ id: null, name: "All games", color: "" }, ...owned].map((f) => (
            <button
              key={f.id ?? "all"}
              type="button"
              aria-pressed={filter.franchiseId === f.id}
              onClick={() => setGame(f.id)}
              className="flex h-10 shrink-0 items-center gap-2 rounded-full border border-line-strong px-3.5 text-sm font-medium text-fg-2 aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:text-canvas"
            >
              {f.color && <span className="size-2 rounded-full" style={{ background: f.color }} aria-hidden="true" />}
              {f.name}
            </button>
          ))}
        </div>
      )}

      {/* Summary */}
      <dl className={`${panelClass} grid grid-cols-2 gap-4 p-4 text-sm sm:grid-cols-4`}>
        <div>
          <dt className="flex items-center gap-1.5 text-muted">Estimated value {totals.usesSampleData && <SampleBadge />}</dt>
          <dd className="text-lg font-semibold tabular-nums">{ready ? formatMyr(totals.valueMyr) : "…"}</dd>
        </div>
        <div>
          <dt className="text-muted">Invested</dt>
          <dd className="text-lg font-semibold tabular-nums">{formatMyr(totals.investedMyr)}</dd>
        </div>
        <div>
          <dt className="text-muted">Unrealised gain/loss</dt>
          <dd className={`text-lg font-semibold tabular-nums ${gainTone}`}>
            {ready ? formatSignedMyr(totals.unrealisedMyr) : "…"}
            {ready && totals.unrealisedPct !== null && <span className="ml-1 text-xs font-medium">({formatPct(totals.unrealisedPct)})</span>}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Cards</dt>
          <dd className="text-lg font-semibold tabular-nums">
            {formatNumber(totals.totalCards)} <span className="text-sm font-normal text-muted">({totals.uniqueCards} unique)</span>
          </dd>
        </div>
        {ready && (totals.unvaluedCards > 0 || totals.staleCards > 0) && (
          <p className="col-span-full -mt-1 text-xs text-muted">
            {totals.unvaluedCards > 0 && <>{totals.unvaluedCards} card(s) have no price data and aren&apos;t counted. </>}
            {totals.staleCards > 0 && <>{totals.staleCards} card(s) are valued on outdated price data.</>}
          </p>
        )}
      </dl>

      {valuations.status === "error" && (
        <p role="alert" className="text-sm text-loss">
          Couldn&apos;t load prices.{" "}
          <button type="button" onClick={valuations.retry} className="underline">
            Retry
          </button>
        </p>
      )}

      {/* View switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Collection view" className="grid grid-cols-2 rounded-xl bg-surface-2 p-1">
          {(
            [
              ["cards", "Cards"],
              ["analytics", "Analytics"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={view === id}
              onClick={() => changeView(id)}
              className="h-10 min-w-28 rounded-lg px-4 text-sm font-medium text-muted aria-selected:bg-surface aria-selected:text-fg aria-selected:shadow-raised"
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setFoldersOpen(true)} className={buttonClass("secondary", "sm")}>
          Folders{data.folders.length > 0 ? ` (${data.folders.length})` : ""}
        </button>
      </div>

      {view === "analytics" ? (
        ready ? (
          <CollectionAnalytics entries={gameEntries} info={info} totals={totals} history={history} folderNames={folderNames} onEdit={setEditing} />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-56 animate-pulse rounded-xl bg-surface-2" />
            ))}
          </div>
        )
      ) : (
        <div className="flex flex-col gap-3">
          {/* Toolbar */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            <div className="col-span-2">
              <label htmlFor="collection-q" className="sr-only">
                Search collection
              </label>
              <input
                id="collection-q"
                type="search"
                value={filter.query}
                onChange={(e) => setFilter((f) => ({ ...f, query: e.target.value }))}
                placeholder="Search name, number or set"
                className={`${inputClass} h-10 text-sm`}
              />
            </div>
            <label className="sr-only" htmlFor="collection-folder">Filter by folder</label>
            <select
              id="collection-folder"
              value={filter.folderId ?? ""}
              onChange={(e) => setFilter((f) => ({ ...f, folderId: e.target.value || null }))}
              className={`${selectClass} h-10 text-sm`}
            >
              <option value="">All folders</option>
              <option value="unfiled">Unfiled</option>
              {data.folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="collection-condition">Filter by condition</label>
            <select
              id="collection-condition"
              value={filter.condition ?? ""}
              onChange={(e) => setFilter((f) => ({ ...f, condition: isCondition(e.target.value) ? e.target.value : null }))}
              className={`${selectClass} h-10 text-sm`}
            >
              <option value="">Any condition</option>
              {CONDITIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} · {c.label}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="collection-availability">Show</label>
            <select
              id="collection-availability"
              value={filter.availability === "all" && filter.duplicatesOnly ? "duplicates" : filter.availability}
              onChange={(e) => {
                const v = e.target.value;
                setFilter((f) => ({
                  ...f,
                  duplicatesOnly: v === "duplicates",
                  availability: v === "for-sale" || v === "for-trade" ? v : "all",
                }));
              }}
              className={`${selectClass} h-10 text-sm`}
            >
              <option value="all">All cards</option>
              <option value="for-sale">For sale</option>
              <option value="for-trade">Open to trade</option>
              <option value="duplicates">Duplicates</option>
            </select>
            <label className="sr-only" htmlFor="collection-sort">Sort by</label>
            <select
              id="collection-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as CollectionSort)}
              className={`${selectClass} h-10 text-sm`}
            >
              {COLLECTION_SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <p className="flex items-center justify-between text-sm text-muted" aria-live="polite">
            <span>
              {visible.length} {visible.length === 1 ? "entry" : "entries"}
            </span>
            {filtersActive && (
              <button
                type="button"
                onClick={() => setFilter({ ...DEFAULT_FILTER, franchiseId: filter.franchiseId })}
                className="h-10 font-medium text-accent hover:underline"
              >
                Clear filters
              </button>
            )}
          </p>

          {visible.length === 0 ? (
            <EmptyState icon={<SearchIcon />} title="No cards match these filters" />
          ) : (
            <ul className={`${panelClass} divide-y divide-line overflow-hidden`}>
              {visible.map((e) => (
                <li key={e.id}>
                  <EntryRow entry={e} info={info} folderName={e.folderId ? folderNames.get(e.folderId) : null} onEdit={setEditing} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Edit card"
        description={editing ? `${editingName} · ${infoFor(info, editing)?.variantLabel ?? ""}` : undefined}
      >
        {editing && (
          <>
            <CollectionEntryForm
              key={editing.id}
              initial={editing}
              folders={data.folders}
              submitLabel="Save changes"
              onCancel={() => setEditing(null)}
              onSubmit={(value, folderId) => {
                update((s) => updateCollectionEntry(s, ctx(), editing.id, { ...value, folderId }, editingName));
                setEditing(null);
              }}
              onDelete={() => {
                if (window.confirm(`Remove ${editingName} (${editing.quantity}×) from your collection?`)) {
                  update((s) => removeCollectionEntry(s, ctx(), editing.id, editingName));
                  setEditing(null);
                }
              }}
            />
            <Link
              href={`/cards/${editing.cardId}?variant=${encodeURIComponent(editing.variantId)}&condition=${editing.condition}`}
              className="text-center text-sm font-medium text-accent hover:underline"
            >
              View market price & history
            </Link>
          </>
        )}
      </Dialog>

      <Dialog open={foldersOpen} onClose={() => setFoldersOpen(false)} title="Folders" description="Organise cards into binders, boxes or any grouping you like.">
        <FolderManager data={data} />
      </Dialog>
    </div>
  );
}
