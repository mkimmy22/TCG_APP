import type { Metadata } from "next";
import Link from "next/link";
import { PurchasePostComposer } from "@/components/posts/purchase-post";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Create WTB post" };

export default async function PurchasePostPage({ params }: PageProps<"/lists/[id]/post">) {
  const { id } = await params;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/lists" className="-ml-1 inline-flex w-fit items-center gap-1 rounded-lg py-2 pr-2 text-sm text-muted hover:text-fg">
          <ChevronLeftIcon size={16} /> My Lists
        </Link>
        <PageHeader
          title="Create WTB post"
          description="Pick a layout, check the preview, then copy the text and share or download the image."
        />
      </div>
      <PurchasePostComposer listId={id} />
    </div>
  );
}
