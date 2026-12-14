import type { Metadata } from "next";
import { catalog } from "@/lib/data";
import { CollectionManager, type CollectionView } from "@/components/collection/collection-manager";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Collection" };

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export default async function CollectionPage({ searchParams }: PageProps<"/collection">) {
  const [sp, franchises] = await Promise.all([searchParams, catalog.listFranchises()]);
  const game = first(sp.game);
  const view: CollectionView = first(sp.view) === "analytics" ? "analytics" : "cards";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Collection" description="Cards you own, valued with the latest available market estimates." />
      <CollectionManager
        franchises={franchises.map((f) => ({ id: f.id, name: f.shortName, color: f.color }))}
        initialGame={franchises.some((f) => f.id === game) ? (game ?? null) : null}
        initialView={view}
      />
    </div>
  );
}
