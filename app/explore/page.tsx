import type { Metadata } from "next";
import Link from "next/link";
import { catalog, market } from "@/lib/data";
import { exploreHref, hasActiveFilters, parseExploreParams } from "@/lib/explore/params";
import { CardTile } from "@/components/cards/card-tile";
import { ExploreFilters } from "@/components/explore/explore-filters";
import { FranchiseChips } from "@/components/explore/franchise-chips";
import { MoversStrip } from "@/components/market/movers-strip";
import { SampleDataNotice } from "@/components/market/sample-notice";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchIcon } from "@/components/ui/icons";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { buttonClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Explore cards & prices" };

export default async function ExplorePage({ searchParams }: PageProps<"/explore">) {
  const params = parseExploreParams(await searchParams);
  const [franchises, activeFranchise] = await Promise.all([
    catalog.listFranchises(),
    params.franchise ? catalog.getFranchise(params.franchise) : null,
  ]);
  const [facets, result, movers] = await Promise.all([
    catalog.getFacets(activeFranchise?.id),
    catalog.searchCards(params),
    market.getMovers(8, activeFranchise?.id),
  ]);
  const filtered = hasActiveFilters(params);
  const lastPage = Math.max(1, Math.ceil(result.total / result.pageSize));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Explore"
        description="Search cards across games and compare Malaysian market prices in RM."
      />
      <SampleDataNotice compact />
      <FranchiseChips
        franchises={franchises}
        active={params.franchise}
        hrefFor={(id) => exploreHref({ q: params.q, franchise: id })}
      />
      <ExploreFilters params={params} sets={facets.sets} rarities={facets.rarities} languages={facets.languages} />

      {!filtered && movers.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="Trending cards">
          <SectionHeader title="Trending · 30-day movers" />
          <MoversStrip listings={movers} />
        </section>
      )}

      <section className="flex flex-col gap-4" aria-label="Results">
        {activeFranchise && !activeFranchise.catalogAvailable ? (
          <EmptyState icon={<SearchIcon />} title={`${activeFranchise.name} is coming soon`}>
            This game is registered but its card catalog hasn&apos;t been imported yet. Cards will appear here once a
            permitted data source is connected.
          </EmptyState>
        ) : result.total === 0 ? (
          <EmptyState
            icon={<SearchIcon />}
            title="No cards match"
            actions={
              <Link href={exploreHref({ franchise: params.franchise })} className={buttonClass("secondary")}>
                Clear filters
              </Link>
            }
          >
            Try a shorter name, a card number like “199” or “OP01-120”, or remove a filter.
          </EmptyState>
        ) : (
          <>
            <p className="text-sm text-muted" aria-live="polite">
              {result.total} card{result.total === 1 ? "" : "s"} · prices for {params.condition} condition
            </p>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {result.items.map((listing, i) => (
                <li key={listing.card.id}>
                  <CardTile listing={listing} priority={i < 4} />
                </li>
              ))}
            </ul>
            {lastPage > 1 && (
              <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
                {params.page > 1 ? (
                  <Link href={exploreHref({ ...params, page: params.page - 1 })} className={buttonClass("secondary")}>
                    Previous
                  </Link>
                ) : (
                  <span />
                )}
                <span className="text-sm text-muted">
                  Page {params.page} of {lastPage}
                </span>
                {params.page < lastPage ? (
                  <Link href={exploreHref({ ...params, page: params.page + 1 })} className={buttonClass("secondary")}>
                    Next
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}
