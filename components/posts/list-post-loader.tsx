"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { PostKind } from "@/lib/posts/types";
import { useValuations } from "@/lib/user-data/use-valuations";
import { EmptyState } from "@/components/ui/empty-state";
import { AlertIcon, ListIcon } from "@/components/ui/icons";
import { buttonClass } from "@/components/ui/styles";
import { ComposerSkeleton, PostComposer, type ComposerRow } from "./post-composer";

/** Shared loading, not-found and error states around the composer. */
export function ListPostLoader({
  kind,
  ready,
  list,
  rows,
  defaultContact,
  empty,
}: {
  kind: PostKind;
  /** False until browser storage has been read. */
  ready: boolean;
  list: { name: string } | null;
  rows: ComposerRow[];
  defaultContact: string;
  empty: { text: string; href: string; action: string };
}) {
  const keys = useMemo(() => (ready && list ? rows.map((r) => ({ variantId: r.variantId, condition: r.condition })) : null), [ready, list, rows]);
  const valuations = useValuations(keys);
  const backHref = kind === "wts" ? "/lists?tab=wts" : "/lists";

  if (!ready) return <ComposerSkeleton />;
  if (!list) {
    return (
      <EmptyState
        icon={<ListIcon />}
        title="List not found"
        actions={
          <Link href={backHref} className={buttonClass("secondary")}>
            Back to My Lists
          </Link>
        }
      >
        This list may have been deleted, or it was created in another browser. Lists are stored on this device until
        accounts arrive.
      </EmptyState>
    );
  }
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<ListIcon />}
        title="Nothing to post yet"
        actions={
          <Link href={empty.href} className={buttonClass("primary")}>
            {empty.action}
          </Link>
        }
      >
        {empty.text}
      </EmptyState>
    );
  }
  if (valuations.status === "loading") return <ComposerSkeleton />;
  if (valuations.status === "error") {
    return (
      <EmptyState
        icon={<AlertIcon />}
        title="Couldn't load card details"
        actions={
          <button type="button" onClick={valuations.retry} className={buttonClass("primary")}>
            Try again
          </button>
        }
      >
        {valuations.message}
      </EmptyState>
    );
  }
  const byKey = new Map(valuations.data.items.map((i) => [i.key, i]));
  return <PostComposer kind={kind} listName={list.name} rows={rows} byKey={byKey} defaultContact={defaultContact} />;
}
