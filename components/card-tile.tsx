import Image from "next/image";
import type { Card } from "@/types/card";

export function CardTile({ card }: { card: Card }) {
  const number = card.set.printedTotal
    ? `${card.number}/${card.set.printedTotal}`
    : card.number;

  return (
    <article className="flex flex-col gap-2">
      <div className="relative aspect-[5/7] overflow-hidden rounded-lg bg-surface">
        {card.imageUrl ? (
          <Image
            src={card.imageUrl}
            alt={`${card.name} (${card.set.name} ${number})`}
            fill
            sizes="(min-width: 1024px) 200px, (min-width: 640px) 30vw, 45vw"
            className="object-contain"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted">
            No image
          </div>
        )}
      </div>
      <div className="min-w-0">
        <h3 className="truncate font-medium" title={card.name}>
          {card.name}
        </h3>
        <p className="truncate text-sm text-muted" title={card.set.name}>
          {card.set.name}
        </p>
        <p className="flex items-center gap-2 text-xs text-muted">
          <span className="font-mono">
            {card.set.code ? `${card.set.code} ` : ""}
            {number}
          </span>
          <span className="rounded border border-border px-1 font-semibold uppercase">
            {card.language}
          </span>
        </p>
        {card.rarity && <p className="truncate text-xs text-muted">{card.rarity}</p>}
      </div>
    </article>
  );
}
