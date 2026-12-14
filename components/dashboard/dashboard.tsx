"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { MarketSummary, PricePoint } from "@/types/market";
import type { DemoEntry } from "@/lib/data/seed/demo-collection";
import { formatMyr, formatNumber, formatPct, formatSignedMyr, timeAgo } from "@/lib/format";
import { addCollectionEntry } from "@/lib/user-data/mutations";
import { ctx, update, useUserData } from "@/lib/user-data/store";
import { useValuations } from "@/lib/user-data/use-valuations";
import { collectionTotals, holdingsValueSeries, valuationKey } from "@/lib/user-data/valuation";
import { CardImage } from "@/components/cards/card-image";
import { PriceChart } from "@/components/market/price-chart";
import { ChangeIndicator, SampleBadge } from "@/components/market/price-bits";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { CollectionIcon, ListIcon, PlusIcon, SearchIcon } from "@/components/ui/icons";
import { SectionHeader } from "@/components/ui/page-header";
import { buttonClass, panelClass } from "@/components/ui/styles";

interface FranchiseChip {
  id: string;
  name: string;
  color: string;
}

export function Dashboard({
  franchises,
  demoEntries,
  market,
}: {
  franchises: FranchiseChip[];
  demoEntries: DemoEntry[];
  /** Server-rendered market section (movers). */
  market: React.ReactNode;
}) {
  const data = useUserData();
  const [franchise, setFranchise] = useState<string | null>(null);

  const allEntries = useMemo(() => data?.collection ?? null, [data]);
  const valuationItems = useMemo(
    () => allEntries?.map((e) => ({ variantId: e.variantId, condition: e.condition })) ?? null,
    [allEntries],
  );
  const valuations = useValuations(valuationItems, 180);

  const entries = useMemo(
    () => (allEntries ?? []).filter((e) => !franchise || e.franchiseId === franchise),
    [allEntries, franchise],
  );

  const ready = valuations.status === "ready" ? valuations.data : null;
  const summaries = useMemo(() => {
    const m = new Map<string, MarketSummary>();
    ready?.items.forEach((i) => m.set(i.key, i.summary));
    return m;
  }, [ready]);
  const cards = useMemo(() => new Map(ready?.items.map((i) => [i.key, i]) ?? []), [ready]);
  const seriesMap = useMemo(() => new Map<string, PricePoint[]>(Object.entries(ready?.series ?? {})), [ready]);

  const totals = useMemo(() => collectionTotals(entries, summaries), [entries, summaries]);
  const history = useMemo(() => holdingsValueSeries(entries, seriesMap), [entries, seriesMap]);
  const change30 = useMemo(() => {
    if (history.length < 31) return null;
    const now = history[history.length - 1].valueMyr;
    const then = history[history.length - 31].valueMyr;
    return then > 0 ? { abs: now - then, pct: ((now - then) / then) * 100 } : null;
  }, [history]);

  const ownedFranchises = franchises.filter((f) => allEntries?.some((e) => e.franchiseId === f.id));

  if (data === null) return <DashboardSkeleton />;

  const header = (
    <div className="flex flex-col gap-1">
      <p className="text-sm text-muted">Your collection</p>
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
    </div>
  );

  if (data.collection.length === 0) {
    return (
      <div className="flex flex-col gap-8">
        {header}
        <EmptyState
          icon={<CollectionIcon />}
          title="Start tracking your collection"
          actions={
            <>
              <Link href="/explore" className={buttonClass("primary")}>
                <SearchIcon size={18} /> Find cards
              </Link>
              <button
                type="button"
                className={buttonClass("secondary")}
                onClick={() =>
                  update((s) =>
                    demoEntries.reduce(
                      (acc, d) =>
                        addCollectionEntry(acc, ctx(), d.ref, {
                          quantity: d.quantity,
                          condition: d.condition,
                          purchasePriceMyr: d.purchasePriceMyr,
                          purchaseDate: d.purchaseDate,
                          notes: "",
                          forSale: false,
                          forTrade: false,
                        }, true),
                      s,
                    ),
                  )
                }
              >
                Load demo collection
              </button>
            </>
          }
        >
          Add cards from Explore to see your estimated value, cost basis and gains in RM. Or load a demo collection to
          look around — you can remove it any time in Profile.
        </EmptyState>
        <QuickActions />
        {market}
      </div>
    );
  }

  const hasDemo = data.collection.some((e) => e.isDemo);
  const recent = [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const plTone = totals.unrealisedMyr > 0 ? "text-gain" : totals.unrealisedMyr < 0 ? "text-loss" : "text-fg";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        {header}
        {hasDemo && (
          <Badge tone="info" title="Demo entries can be removed in Profile">
            Includes demo cards
          </Badge>
        )}
      </div>

      {ownedFranchises.length > 1 && (
        <div role="group" aria-label="Filter by game" className="scrollbar-none relative -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {[{ id: null, name: "All games", color: "" }, ...ownedFranchises].map((f) => (
            <button
              key={f.id ?? "all"}
              type="button"
              aria-pressed={franchise === f.id}
              onClick={() => setFranchise(f.id)}
              className="flex h-10 shrink-0 items-center gap-2 rounded-full border border-line-strong px-3.5 text-sm font-medium text-fg-2 aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:text-canvas"
            >
              {f.color && <span className="size-2 rounded-full" style={{ background: f.color }} aria-hidden="true" />}
              {f.name}
            </button>
          ))}
        </div>
      )}

      {/* Portfolio hero */}
      <section aria-label="Collection value" className={`${panelClass} grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]`}>
        <div className="flex flex-col gap-5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm text-muted">Estimated value</h2>
              {totals.usesSampleData && <SampleBadge />}
            </div>
            {valuations.status === "loading" ? (
              <div className="mt-2 h-10 w-48 animate-pulse rounded-lg bg-surface-2" />
            ) : valuations.status === "error" ? (
              <p className="mt-2 text-sm text-loss">
                Couldn&apos;t load prices.{" "}
                <button type="button" onClick={valuations.retry} className="underline">
                  Retry
                </button>
              </p>
            ) : (
              <>
                <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{formatMyr(totals.valueMyr)}</p>
                {change30 && (
                  <p className="mt-1 flex items-center gap-2 text-sm">
                    <ChangeIndicator pct={change30.pct} className="font-medium" />
                    <span className="text-muted">{formatSignedMyr(change30.abs)} · 30 days</span>
                  </p>
                )}
              </>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-muted">Invested</dt>
              <dd className="text-lg font-semibold tabular-nums">{formatMyr(totals.investedMyr)}</dd>
            </div>
            <div>
              <dt className="text-muted">Unrealised gain/loss</dt>
              <dd className={`text-lg font-semibold tabular-nums ${plTone}`}>
                {formatSignedMyr(totals.unrealisedMyr)}
                {totals.unrealisedPct !== null && (
                  <span className="ml-1.5 text-sm font-medium">({formatPct(totals.unrealisedPct)})</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Total cards</dt>
              <dd className="text-lg font-semibold tabular-nums">{formatNumber(totals.totalCards)}</dd>
            </div>
            <div>
              <dt className="text-muted">Unique cards</dt>
              <dd className="text-lg font-semibold tabular-nums">{formatNumber(totals.uniqueCards)}</dd>
            </div>
          </dl>
          {(totals.unvaluedCards > 0 || totals.uncostedCards > 0 || totals.staleCards > 0) && ready && (
            <ul className="flex flex-col gap-1 text-xs text-muted">
              {totals.unvaluedCards > 0 && <li>{totals.unvaluedCards} card(s) have no price data and aren&apos;t counted in value.</li>}
              {totals.uncostedCards > 0 && <li>{totals.uncostedCards} card(s) have no purchase price and aren&apos;t counted in gain/loss.</li>}
              {totals.staleCards > 0 && <li>{totals.staleCards} card(s) are valued on outdated price data.</li>}
            </ul>
          )}
        </div>
        <div className="min-w-0">
          {ready && <PriceChart points={history} label="Value of current holdings over time (estimates)" defaultDays={90} />}
          <Link href={`/collection?view=analytics${franchise ? `&game=${franchise}` : ""}`} className="mt-3 inline-flex h-10 items-center text-sm font-medium text-accent hover:underline">
            Collection analytics →
          </Link>
        </div>
      </section>

      <QuickActions />

      {market}

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="flex flex-col gap-3" aria-label="Recently added">
          <SectionHeader
            title="Recently added"
            action={
              <Link href="/collection" className="text-sm font-medium text-accent hover:underline">
                View all
              </Link>
            }
          />
          <ul className={`${panelClass} divide-y divide-line`}>
            {recent.map((e) => {
              const item = cards.get(valuationKey(e.variantId, e.condition));
              const s = item?.summary;
              return (
                <li key={e.id}>
                  <Link href={`/cards/${e.cardId}?variant=${encodeURIComponent(e.variantId)}&condition=${e.condition}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-surface-2/60">
                    {item ? (
                      <CardImage src={item.card.imageUrl} name={item.card.name} number={item.card.number} franchiseColor={item.card.franchiseColor} sizes="40px" className="w-10 shrink-0" />
                    ) : (
                      <div className="aspect-[63/88] w-10 shrink-0 animate-pulse rounded bg-surface-2" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{item?.card.name ?? "…"}</p>
                      <p className="truncate text-xs text-muted">
                        {item ? `${item.card.setCode} ${item.card.number} · ` : ""}
                        {e.condition} · ×{e.quantity}
                      </p>
                    </div>
                    <div className="text-right text-sm">
                      <p className="font-semibold tabular-nums">{s?.estimateMyr != null ? formatMyr(s.estimateMyr * e.quantity) : "—"}</p>
                      <p className="text-xs text-muted">{timeAgo(e.createdAt)}</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="flex flex-col gap-3" aria-label="Recent activity">
          <SectionHeader title="Recent activity" />
          {data.activity.length === 0 ? (
            <p className="text-sm text-muted">No activity yet.</p>
          ) : (
            <ol className="flex flex-col gap-3 border-l border-line pl-4">
              {data.activity.slice(0, 6).map((a) => (
                <li key={a.id} className="relative text-sm">
                  <span className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-line-strong" aria-hidden="true" />
                  <p>{a.message}</p>
                  <p className="text-xs text-muted">{timeAgo(a.at)}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}

function QuickActions() {
  const actions = [
    { href: "/explore", label: "Add cards", icon: PlusIcon },
    { href: "/explore?sort=change-desc", label: "Check prices", icon: SearchIcon },
    { href: "/lists", label: "Purchase lists", icon: ListIcon },
  ];
  return (
    <nav aria-label="Quick actions" className="grid grid-cols-3 gap-2">
      {actions.map(({ href, label, icon: Icon }) => (
        <Link
          key={label}
          href={href}
          className="flex min-h-11 flex-col items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-2 py-3 text-center text-xs font-medium text-fg-2 hover:border-line-strong hover:text-fg sm:flex-row sm:text-sm"
        >
          <Icon size={18} className="text-accent" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true" aria-label="Loading dashboard">
      <div className="h-14 w-40 animate-pulse rounded-lg bg-surface-2" />
      <div className="h-64 animate-pulse rounded-xl bg-surface-2" />
      <div className="h-16 animate-pulse rounded-xl bg-surface-2" />
    </div>
  );
}
