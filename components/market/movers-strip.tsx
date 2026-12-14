import Link from "next/link";
import type { CardListing } from "@/lib/data/types";
import { formatMyr } from "@/lib/format";
import { CardImage } from "@/components/cards/card-image";
import { ChangeIndicator } from "./price-bits";

/** Horizontal strip of cards with the biggest 30-day estimate changes. */
export function MoversStrip({ listings }: { listings: CardListing[] }) {
  return (
    <ul className="scrollbar-none relative -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      {listings.map(({ card, variant, summary }) => (
        <li key={variant.id} className="w-[44%] shrink-0 snap-start sm:w-48">
          <Link
            href={`/cards/${card.id}?variant=${encodeURIComponent(variant.id)}`}
            className="flex h-full items-center gap-3 rounded-xl border border-line bg-surface p-2.5 hover:border-line-strong"
          >
            <CardImage
              src={card.imageUrl}
              name={card.name}
              number={card.number}
              franchiseColor={card.franchise.color}
              sizes="48px"
              className="w-12 shrink-0"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{card.name}</p>
              <p className="truncate font-mono text-[11px] text-muted">
                {card.set.code} {card.number}
              </p>
              {summary.estimateMyr !== null && (
                <p className="text-sm font-semibold tabular-nums">{formatMyr(summary.estimateMyr, { compact: true })}</p>
              )}
              <ChangeIndicator pct={summary.changePct} className="text-xs font-medium" />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
