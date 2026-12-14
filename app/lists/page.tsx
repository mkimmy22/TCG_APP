import type { Metadata } from "next";
import { ListsView } from "@/components/lists/lists-view";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "My Lists" };

export default async function ListsPage({ searchParams }: PageProps<"/lists">) {
  const { tab } = await searchParams;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My Lists" description="Cards you want to buy and cards you're selling." />
      <ListsView initialTab={tab === "wts" ? "wts" : "wtb"} />
    </div>
  );
}
