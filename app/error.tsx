"use client";

import { useEffect } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { AlertIcon } from "@/components/ui/icons";
import { buttonClass } from "@/components/ui/styles";

export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <EmptyState
      icon={<AlertIcon />}
      title="Something went wrong"
      actions={
        <button type="button" onClick={() => retry()} className={buttonClass("primary")}>
          Try again
        </button>
      }
    >
      This page couldn&apos;t load. Your saved collection and lists are not affected.
    </EmptyState>
  );
}
