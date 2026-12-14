import type { Metadata } from "next";
import { CollectionView } from "@/components/collection/collection-view";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Collection" };

export default function CollectionPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Collection" description="Cards you own, valued with the latest available market estimates." />
      <CollectionView />
    </div>
  );
}
