import { Suspense } from "react";
import { CardSearchForm } from "@/components/card-search-form";
import { CardSearchResults } from "@/components/card-search-results";
import type { CardSearchQuery } from "@/types/card";

export const metadata = { title: "Search cards · TCG Price & WTB" };

function first(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return v?.trim() || undefined;
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  const query: CardSearchQuery = {
    name: first(params.name),
    set: first(params.set),
    number: first(params.number),
    page: Number(first(params.page)) || 1,
  };
  const hasQuery = Boolean(query.name || query.set || query.number);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pokémon card search</h1>
        <p className="text-sm text-muted">English cards via pokemontcg.io</p>
      </div>
      <CardSearchForm query={query} />
      {hasQuery && (
        <Suspense
          key={JSON.stringify(query)}
          fallback={<p className="text-muted">Searching…</p>}
        >
          <CardSearchResults query={query} />
        </Suspense>
      )}
    </div>
  );
}
