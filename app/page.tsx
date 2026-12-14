import { catalog, market } from "@/lib/data";
import { demoCollection } from "@/lib/data/seed/demo-collection";
import { Dashboard } from "@/components/dashboard/dashboard";
import { MoversStrip } from "@/components/market/movers-strip";
import { SectionHeader } from "@/components/ui/page-header";
import Link from "next/link";

export default async function HomePage() {
  const [franchises, movers] = await Promise.all([catalog.listFranchises(), market.getMovers(8)]);

  return (
    <Dashboard
      franchises={franchises.map((f) => ({ id: f.id, name: f.shortName, color: f.color }))}
      demoEntries={demoCollection()}
      market={
        movers.length > 0 && (
          <section className="flex flex-col gap-3" aria-label="Market movers">
            <SectionHeader
              title="Market movers · 30 days"
              action={
                <Link href="/explore?sort=change-desc" className="text-sm font-medium text-accent hover:underline">
                  See all
                </Link>
              }
            />
            <MoversStrip listings={movers} />
          </section>
        )
      }
    />
  );
}
