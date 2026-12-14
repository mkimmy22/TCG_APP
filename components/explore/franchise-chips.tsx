import Link from "next/link";
import type { Franchise } from "@/types/catalog";

export function FranchiseChips({
  franchises,
  active,
  hrefFor,
}: {
  franchises: Franchise[];
  active: string | undefined;
  hrefFor: (franchiseId: string | undefined) => string;
}) {
  const chip = (id: string | undefined, label: string, color?: string) => {
    const isActive = active === id;
    return (
      <li key={id ?? "all"} className="shrink-0">
        <Link
          href={hrefFor(id)}
          aria-current={isActive ? "true" : undefined}
          className={`flex h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors ${
            isActive ? "border-fg bg-fg text-canvas" : "border-line-strong text-fg-2 hover:border-fg-2 hover:text-fg"
          }`}
        >
          {color && <span className="size-2 rounded-full" style={{ background: color }} aria-hidden="true" />}
          {label}
        </Link>
      </li>
    );
  };

  return (
    <nav aria-label="Filter by game">
      <ul className="scrollbar-none relative -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {chip(undefined, "All games")}
        {franchises.map((f) => chip(f.id, f.shortName, f.color))}
      </ul>
    </nav>
  );
}
