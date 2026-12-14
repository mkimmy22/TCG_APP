import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchIcon } from "@/components/ui/icons";
import { buttonClass } from "@/components/ui/styles";

export default function CardNotFound() {
  return (
    <EmptyState
      icon={<SearchIcon />}
      title="Card not found"
      actions={
        <Link href="/explore" className={buttonClass("primary")}>
          Back to Explore
        </Link>
      }
    >
      This card may have been removed from the catalog, or the link is incorrect.
    </EmptyState>
  );
}
