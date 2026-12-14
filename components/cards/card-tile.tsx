import Link from "next/link";
import type { CardListing } from "@/lib/data/types";
import { languageShort } from "@/lib/catalog/reference";
import { BasisBadge, PriceSummaryLine } from "@/components/market/price-bits";
import { CardImage } from "./card-image";

export function CardTile({ listing, priority }: { listing: CardListing; priority?: boolean }) {
  const { card, variant, summary } = listing;
  const href = `/cards/${card.id}?variant=${encodeURIComponent(variant.id)}&condition=${summary.condition}`;
  return (
    <Link href={href} className="group flex flex-col gap-2 rounded-xl p-1 -m-1 hover:bg-surface-2/60">
      <CardImage
        src={card.imageUrl}
        name={card.name}
        number={card.number}
        franchiseColor={card.franchise.color}
        sizes="(min-width: 1024px) 200px, (min-width: 640px) 30vw, 45vw"
        priority={priority}
        className="shadow-raised transition-transform duration-200 group-hover:-translate-y-0.5"
      />
      <div className="flex min-w-0 flex-col gap-1 px-0.5">
        <h3 className="truncate text-sm font-medium" title={card.name}>
          {card.name}
        </h3>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <span className="truncate font-mono">
            {card.set.code} · {card.number}
          </span>
          <span className="shrink-0 rounded border border-line-strong px-1 text-[10px] font-semibold">
            {languageShort(variant.language)}
          </span>
        </p>
        <PriceSummaryLine summary={summary} />
        {summary.basis !== "my-sold" && summary.basis !== "none" && (
          <div>
            <BasisBadge basis={summary.basis} />
          </div>
        )}
      </div>
    </Link>
  );
}
