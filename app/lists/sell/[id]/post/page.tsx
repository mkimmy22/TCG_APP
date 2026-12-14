import type { Metadata } from "next";
import Link from "next/link";
import { SellingPostComposer } from "@/components/posts/selling-post";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Create WTS post" };

export default async function SellingPostPage({ params }: PageProps<"/lists/sell/[id]/post">) {
  const { id } = await params;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/lists?tab=wts" className="-ml-1 inline-flex w-fit items-center gap-1 rounded-lg py-2 pr-2 text-sm text-muted hover:text-fg">
          <ChevronLeftIcon size={16} /> My Lists
        </Link>
        <PageHeader
          title="Create WTS post"
          description="Published and reserved cards are included. Check the preview, then share or download it with the text."
        />
      </div>
      <SellingPostComposer listId={id} />
    </div>
  );
}
