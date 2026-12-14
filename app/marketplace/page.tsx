import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { StoreIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { buttonClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Marketplace" };

export default function MarketplacePage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Marketplace" description="Buy and sell cards with collectors in Malaysia." />
      <EmptyState
        icon={<StoreIcon />}
        title="No listings yet"
        actions={
          <Link href="/explore" className={buttonClass("secondary")}>
            Check market prices
          </Link>
        }
      >
        The local marketplace opens once seller accounts are live. Listings will show seller asking prices separately
        from market reference prices, with seller profiles and ratings. We won&apos;t show placeholder listings as if they
        were real.
      </EmptyState>
    </div>
  );
}
