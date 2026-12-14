"use client";

import { useMemo } from "react";
import { sortByPriority } from "@/lib/posts/build";
import { useUserData } from "@/lib/user-data/store";
import { ListPostLoader } from "./list-post-loader";
import type { ComposerRow } from "./post-composer";

export function PurchasePostComposer({ listId }: { listId: string }) {
  const data = useUserData();
  const list = data?.purchaseLists.find((l) => l.id === listId) ?? null;
  const rows: ComposerRow[] = useMemo(
    () =>
      sortByPriority(data?.purchaseListEntries.filter((e) => e.listId === listId) ?? []).map((e) => ({
        id: e.id,
        variantId: e.variantId,
        condition: e.condition,
        quantity: e.quantity,
        priceMyr: e.targetPriceMyr,
        priority: e.priority,
        tag: e.priority === "high" ? "High priority" : undefined,
        includedByDefault: true,
      })),
    [data, listId],
  );
  return (
    <ListPostLoader
      kind="wtb"
      ready={data !== null}
      list={list}
      rows={rows}
      defaultContact={data?.preferences.contactHandle ?? ""}
      empty={{ text: `Add cards to “${list?.name ?? "this list"}” with “Want to buy” on any card, then come back to create a post.`, href: "/explore", action: "Find cards" }}
    />
  );
}
