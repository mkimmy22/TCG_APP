"use client";

import type { PricePoint } from "@/types/market";
import type { CollectionEntry } from "@/types/user-data";
import { formatMyr, formatNumber, formatPct, formatSignedMyr } from "@/lib/format";
import {
  distributionByRarity,
  findDuplicates,
  infoFor,
  mostValuable,
  valueByFranchise,
  type InfoMap,
} from "@/lib/user-data/analytics";
import type { CollectionTotals } from "@/lib/user-data/valuation";
import { CardImage } from "@/components/cards/card-image";
import { PriceChart } from "@/components/market/price-chart";
import { BarList } from "@/components/ui/bar-list";
import { panelClass } from "@/components/ui/styles";
import { EntryRow } from "./entry-row";

function Panel({ title, children, note }: { title: string; children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <section className={`${panelClass} flex flex-col gap-4 p-4 sm:p-5`} aria-label={title}>
      <div>
        <h2 className="font-semibold">{title}</h2>
        {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export function CollectionAnalytics({
  entries,
  info,
  totals,
  history,
  folderNames,
  onEdit,
}: {
  entries: CollectionEntry[];
  info: InfoMap;
  totals: CollectionTotals;
  history: PricePoint[];
  folderNames: Map<string, string>;
  onEdit: (e: CollectionEntry) => void;
}) {
  const franchises = valueByFranchise(entries, info);
  const rarities = distributionByRarity(entries, info);
  const top = mostValuable(entries, info, 5);
  const duplicates = findDuplicates(entries);
  const recent = [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const gainTone = totals.unrealisedMyr > 0 ? "text-gain" : totals.unrealisedMyr < 0 ? "text-loss" : "text-fg";
  const maxCompare = Math.max(totals.comparableCostMyr, totals.comparableValueMyr, 1);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Panel
        title="Investment vs estimated value"
        note={
          totals.uncostedCards > 0
            ? `Compares only cards with both a purchase price and an estimate. ${totals.uncostedCards} card(s) have no purchase price.`
            : "Compares cards that have both a purchase price and a market estimate."
        }
      >
        <dl className="flex flex-col gap-3">
          {[
            ["Cost", totals.comparableCostMyr],
            ["Estimated value", totals.comparableValueMyr],
          ].map(([label, v]) => (
            <div key={label as string} className="flex flex-col gap-1.5">
              <div className="flex justify-between text-sm">
                <dt>{label}</dt>
                <dd className="font-semibold tabular-nums">{formatMyr(v as number)}</dd>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                <div className="h-full rounded-full bg-[var(--chart-line)]" style={{ width: `${((v as number) / maxCompare) * 100}%` }} />
              </div>
            </div>
          ))}
        </dl>
        <p className="flex items-baseline justify-between border-t border-line pt-3 text-sm">
          <span className="text-muted">Unrealised gain/loss</span>
          <span className={`font-semibold tabular-nums ${gainTone}`}>
            {formatSignedMyr(totals.unrealisedMyr)}
            {totals.unrealisedPct !== null && <span className="ml-1.5 text-xs">({formatPct(totals.unrealisedPct)})</span>}
          </span>
        </p>
      </Panel>

      <Panel title="Collection value over time" note="Current holdings valued at each day's estimate. Not a record of past ownership.">
        <PriceChart points={history} label="Estimated value of current holdings" defaultDays={90} />
      </Panel>

      <Panel title="Value by game">
        <BarList
          rows={franchises.map((f) => ({
            key: f.franchiseId,
            label: (
              <span className="flex items-center gap-2">
                <span className="size-2 shrink-0 rounded-full" style={{ background: f.color }} aria-hidden="true" />
                {f.name}
              </span>
            ),
            value: f.valueMyr,
            display: (
              <>
                {formatMyr(f.valueMyr, { compact: true })}
                <span className="ml-1.5 text-xs text-muted">
                  {totals.valueMyr > 0 ? `${Math.round((f.valueMyr / totals.valueMyr) * 100)}% · ` : ""}
                  {formatNumber(f.cards)} cards
                </span>
              </>
            ),
          }))}
        />
      </Panel>

      <Panel title="Cards by rarity">
        <BarList
          rows={rarities.map((r) => ({
            key: r.rarity,
            label: r.rarity,
            value: r.cards,
            display: (
              <>
                {formatNumber(r.cards)}
                <span className="ml-1.5 text-xs text-muted">{formatMyr(r.valueMyr, { compact: true })}</span>
              </>
            ),
          }))}
        />
      </Panel>

      <Panel title="Most valuable">
        {top.length === 0 ? (
          <p className="text-sm text-muted">No priced cards yet.</p>
        ) : (
          <ul className="-mx-4 -mb-4 divide-y divide-line border-t border-line sm:-mx-5 sm:-mb-5">
            {top.map((e) => (
              <li key={e.id}>
                <EntryRow entry={e} info={info} folderName={e.folderId ? folderNames.get(e.folderId) : null} onEdit={onEdit} />
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Duplicates" note="Versions you own more than one copy of, across all entries.">
        {duplicates.length === 0 ? (
          <p className="text-sm text-muted">No duplicates.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {duplicates.slice(0, 8).map((g) => {
              const item = infoFor(info, g.entries[0]);
              return (
                <li key={g.variantId} className="flex items-center gap-3">
                  {item && (
                    <CardImage src={item.card.imageUrl} name={item.card.name} number={item.card.number} franchiseColor={item.card.franchiseColor} sizes="36px" className="w-9 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item?.card.name ?? "…"}</p>
                    <p className="truncate text-xs text-muted">
                      {item ? `${item.card.setCode} ${item.card.number} · ${item.variantLabel} · ` : ""}
                      {g.entries.map((e) => `${e.quantity}× ${e.condition}`).join(", ")}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">×{g.totalQuantity}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Panel title="Recently added">
        <ul className="-mx-4 -mb-4 divide-y divide-line border-t border-line sm:-mx-5 sm:-mb-5">
          {recent.map((e) => (
            <li key={e.id}>
              <EntryRow entry={e} info={info} folderName={e.folderId ? folderNames.get(e.folderId) : null} onEdit={onEdit} />
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
