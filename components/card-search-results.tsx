import Link from "next/link";
import { CardTile } from "@/components/card-tile";
import { PokemonTcgError, searchCards } from "@/lib/sources/pokemontcg";
import type { CardSearchQuery } from "@/types/card";

function pageHref(query: CardSearchQuery, page: number): string {
  const params = new URLSearchParams();
  if (query.name) params.set("name", query.name);
  if (query.set) params.set("set", query.set);
  if (query.number) params.set("number", query.number);
  if (page > 1) params.set("page", String(page));
  return `/search?${params}`;
}

export async function CardSearchResults({ query }: { query: CardSearchQuery }) {
  let result;
  try {
    result = await searchCards(query);
  } catch (err) {
    if (!(err instanceof PokemonTcgError)) throw err;
    console.error(err);
    return (
      <p role="alert" className="rounded-lg border border-border bg-surface p-4">
        Card search is unavailable right now. Please try again in a moment.
      </p>
    );
  }

  if (result.cards.length === 0) {
    return <p className="text-muted">No cards found. Try a shorter name or a different set.</p>;
  }

  const lastPage = Math.max(1, Math.ceil(result.totalCount / result.pageSize));
  const linkClass =
    "inline-flex h-11 items-center rounded-lg border border-border bg-surface px-4 font-medium hover:border-accent";

  return (
    <section aria-label="Search results" className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        {result.totalCount.toLocaleString()} card{result.totalCount === 1 ? "" : "s"}
      </p>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
        {result.cards.map((card) => (
          <li key={card.id}>
            <CardTile card={card} />
          </li>
        ))}
      </ul>
      {lastPage > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
          {result.page > 1 ? (
            <Link href={pageHref(query, result.page - 1)} className={linkClass}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted">
            Page {result.page} of {lastPage}
          </span>
          {result.page < lastPage ? (
            <Link href={pageHref(query, result.page + 1)} className={linkClass}>
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </section>
  );
}
