import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchIcon } from "@/components/ui/icons";
import { buttonClass } from "@/components/ui/styles";

export default function NotFound() {
  return (
    <EmptyState
      icon={<SearchIcon />}
      title="Page not found"
      actions={
        <Link href="/" className={buttonClass("primary")}>
          Go home
        </Link>
      }
    />
  );
}
