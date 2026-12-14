import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { catalog, market } from "@/lib/data";
import { CONDITIONS, DEFAULT_CONDITION, isCondition, languageLabel } from "@/lib/catalog/reference";
import { BASIS_LABEL, SOLD_WINDOW_DAYS } from "@/lib/market/summary";
import { formatDate, formatMoney, formatMyr, timeAgo } from "@/lib/format";
import { toMyr } from "@/lib/currency/fx";
import { CardImage } from "@/components/cards/card-image";
import { CardActions } from "@/components/cards/card-actions";
import { PriceChart } from "@/components/market/price-chart";
import { BasisBadge, ChangeIndicator, SampleBadge } from "@/components/market/price-bits";
import { SampleDataNotice } from "@/components/market/sample-notice";
import { Badge } from "@/components/ui/badge";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { panelClass } from "@/components/ui/styles";

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export async function generateMetadata({ params }: PageProps<"/cards/[id]">): Promise<Metadata> {
  const card = await catalog.getCard((await params).id);
  return { title: card ? `${card.name} ${card.number} · ${card.set.name}` : "Card not found" };
}

const CONFIDENCE_LABEL = { high: "High confidence", medium: "Medium confidence", low: "Low confidence" } as const;

export default async function CardPage({ params, searchParams }: PageProps<"/cards/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const card = await catalog.getCard(id);
  if (!card) notFound();

  const variant = card.variants.find((v) => v.id === first(sp.variant)) ?? card.variants[0];
  const conditionParam = first(sp.condition);
  const condition = isCondition(conditionParam) ? conditionParam : DEFAULT_CONDITION;

  const [summary, series, records, sources] = await Promise.all([
    market.getSummary(variant.id, condition),
    market.getSeries(variant.id, condition, 180),
    market.getPriceRecords(variant.id),
    market.listSources(),
  ]);
  const sourceName = new Map(sources.map((s) => [s.id, s.name]));

  const askingListings = records
    .filter((r) => r.condition === condition && r.priceType === "asking" && r.region === "MY")
    .sort((a, b) => a.amount - b.amount);
  const intlRef = records
    .filter((r) => r.condition === condition && r.region === "INTL")
    .sort((a, b) => Date.parse(b.collectedAt) - Date.parse(a.collectedAt))[0];

  const hrefWith = (patch: { variant?: string; condition?: string }) => {
    const q = new URLSearchParams({ variant: patch.variant ?? variant.id, condition: patch.condition ?? condition });
    return `/cards/${card.id}?${q}`;
  };

  return (
    <div className="flex flex-col gap-6">
      <Link href="/explore" className="-ml-2 inline-flex h-10 w-fit items-center gap-1 rounded-lg px-2 text-sm text-muted hover:text-fg">
        <ChevronLeftIcon size={18} /> Explore
      </Link>

      <div className="grid gap-6 md:grid-cols-[minmax(0,320px)_1fr] lg:gap-10">
        {/* Card art */}
        <div className="mx-auto w-full max-w-[280px] md:sticky md:top-6 md:max-w-none md:self-start">
          <CardImage
            src={card.imageUrl}
            name={card.name}
            number={card.number}
            franchiseColor={card.franchise.color}
            sizes="(min-width: 768px) 320px, 280px"
            priority
            className="shadow-overlay"
          />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {/* Identity */}
          <header className="flex flex-col gap-2">
            <p className="flex items-center gap-2 text-sm text-muted">
              <span className="size-2 rounded-full" style={{ background: card.franchise.color }} aria-hidden="true" />
              {card.franchise.name}
            </p>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{card.name}</h1>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
              {[
                ["Set", `${card.set.name} (${card.set.code})`],
                ["Number", card.number],
                ["Rarity", card.rarity ?? "—"],
                ["Language", languageLabel(variant.language)],
                ["Edition / finish", variant.label],
                ["Released", card.set.releaseDate ? formatDate(card.set.releaseDate) : "—"],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="truncate font-medium" title={v}>
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
          </header>

          {/* Variant + condition pickers */}
          <div className="flex flex-col gap-3">
            {card.variants.length > 1 && (
              <nav aria-label="Version" className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted">Version</span>
                <div className="flex flex-wrap gap-2">
                  {card.variants.map((v) => (
                    <Link
                      key={v.id}
                      href={hrefWith({ variant: v.id })}
                      aria-current={v.id === variant.id ? "true" : undefined}
                      className="flex h-10 items-center rounded-lg border border-line-strong px-3 text-sm text-fg-2 aria-[current=true]:border-fg aria-[current=true]:bg-fg aria-[current=true]:text-canvas"
                      replace
                      scroll={false}
                    >
                      {v.label}
                    </Link>
                  ))}
                </div>
              </nav>
            )}
            <nav aria-label="Condition" className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted">Condition</span>
              <div className="flex flex-wrap gap-2">
                {CONDITIONS.map((c) => (
                  <Link
                    key={c.code}
                    href={hrefWith({ condition: c.code })}
                    title={c.label}
                    aria-current={c.code === condition ? "true" : undefined}
                    className="flex h-10 min-w-11 items-center justify-center rounded-lg border border-line-strong px-3 text-sm font-medium text-fg-2 aria-[current=true]:border-fg aria-[current=true]:bg-fg aria-[current=true]:text-canvas"
                    replace
                    scroll={false}
                  >
                    {c.code}
                  </Link>
                ))}
              </div>
            </nav>
          </div>

          {/* Market summary */}
          <section aria-labelledby="market-heading" className={`${panelClass} flex flex-col gap-5 p-4 sm:p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="market-heading" className="text-sm font-semibold">
                Estimated market price · {condition}
              </h2>
              <div className="flex gap-1.5">
                {summary.isSample && <SampleBadge />}
                {summary.isStale && <Badge tone="warn">Outdated</Badge>}
              </div>
            </div>

            {summary.estimateMyr === null ? (
              <p className="text-sm text-muted">
                No price data for this version in {condition} condition yet. We don&apos;t guess prices without data.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
                  <p className="text-4xl font-semibold tracking-tight tabular-nums">{formatMyr(summary.estimateMyr)}</p>
                  <ChangeIndicator pct={summary.changePct} className="pb-1.5 text-sm font-medium" />
                  <span className="pb-1.5 text-xs text-muted">30 days</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <BasisBadge basis={summary.basis} />
                  <span>{BASIS_LABEL[summary.basis]}</span>
                  {summary.confidence && <span>· {CONFIDENCE_LABEL[summary.confidence]}</span>}
                  {summary.asOf && (
                    <span>
                      · Updated {timeAgo(summary.asOf)} ({formatDate(summary.asOf)})
                    </span>
                  )}
                </div>
                {summary.basis === "intl-reference" && (
                  <p className="rounded-lg bg-info-bg px-3 py-2 text-xs text-info-fg">
                    No recent Malaysian sales or listings. This is an international reference converted to RM and may
                    differ from local prices.
                  </p>
                )}
              </>
            )}

            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">
              {[
                ["Lowest asking", summary.asking ? formatMyr(summary.asking.lowest) : "—"],
                ["Average asking", summary.asking ? formatMyr(summary.asking.average) : "—"],
                ["Highest asking", summary.asking ? formatMyr(summary.asking.highest) : "—"],
                ["Last sold", summary.lastSoldMyr !== null ? formatMyr(summary.lastSoldMyr) : "—"],
              ].map(([k, v]) => (
                <div key={k} className="bg-surface px-3 py-2.5">
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="font-semibold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="-mt-3 text-xs text-muted">
              Asking = what Malaysian sellers request ({summary.asking?.count ?? 0} listings). Sold = completed sales (
              {summary.soldCount} in the last {SOLD_WINDOW_DAYS} days).
            </p>

            {series.basis !== "none" && (
              <PriceChart
                points={series.points}
                label={
                  series.basis === "my-sold"
                    ? `Estimate history · ${SOLD_WINDOW_DAYS}-day median of Malaysian sold prices`
                    : "Estimate history · international reference converted to RM"
                }
              />
            )}
          </section>

          <CardActions
            cardRef={{ cardId: card.id, variantId: variant.id, franchiseId: card.franchiseId, cardName: card.name }}
            variantLabel={variant.label}
            condition={condition}
            estimateMyr={summary.estimateMyr}
          />

          {/* Listings */}
          <section aria-labelledby="listings-heading" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="listings-heading" className="text-base font-semibold">
                Malaysian listings · {condition}
              </h2>
              {summary.isSample && <SampleBadge />}
            </div>
            {askingListings.length === 0 ? (
              <p className="text-sm text-muted">No listings for this version and condition.</p>
            ) : (
              <ul className={`${panelClass} divide-y divide-line`}>
                {askingListings.slice(0, 8).map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{sourceName.get(r.sourceId) ?? r.sourceId}</p>
                      <p className="text-xs text-muted">
                        <Badge>Asking</Badge> <span className="ml-1">{r.condition} · seen {timeAgo(r.collectedAt)}</span>
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums">{formatMoney(r.amount, r.currency)}</span>
                  </li>
                ))}
              </ul>
            )}
            {intlRef && (
              <div className={`${panelClass} flex items-center justify-between gap-3 px-4 py-3 text-sm`}>
                <div className="min-w-0">
                  <p className="truncate font-medium">{sourceName.get(intlRef.sourceId) ?? intlRef.sourceId}</p>
                  <p className="text-xs text-muted">
                    <Badge tone="info">Intl ref</Badge>{" "}
                    <span className="ml-1">
                      {formatMoney(intlRef.amount, intlRef.currency)} · {formatDate(intlRef.collectedAt)}
                    </span>
                  </p>
                </div>
                <span className="text-right">
                  <span className="block font-semibold tabular-nums">≈ {formatMyr(toMyr(intlRef.amount, intlRef.currency))}</span>
                  <span className="text-xs text-muted">converted, not a MY price</span>
                </span>
              </div>
            )}
          </section>

          <SampleDataNotice />
        </div>
      </div>
    </div>
  );
}
