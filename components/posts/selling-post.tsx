"use client";

import { useMemo } from "react";
import type { SellingStatus } from "@/types/user-data";
import { useUserData } from "@/lib/user-data/store";
import { ListPostLoader } from "./list-post-loader";
import type { ComposerRow } from "./post-composer";

const ORDER: Record<Exclude<SellingStatus, "sold">, number> = { published: 0, reserved: 1, draft: 2 };

/** WTS post: published and reserved listings by default; drafts can be ticked in; sold ones never appear. */
export function SellingPostComposer({ listId }: { listId: string }) {
  const data = useUserData();
  const list = data?.sellingLists.find((l) => l.id === listId) ?? null;
  const rows: ComposerRow[] = useMemo(
    () =>
      (data?.sellingListEntries ?? [])
        .filter((e): e is typeof e & { status: Exclude<SellingStatus, "sold"> } => e.listId === listId && e.status !== "sold")
        .sort((a, b) => ORDER[a.status] - ORDER[b.status])
        .map((e) => ({
          id: e.id,
          variantId: e.variantId,
          condition: e.condition,
          quantity: e.quantity,
          priceMyr: e.askingPriceMyr,
          reserved: e.status === "reserved",
          negotiable: e.negotiable,
          description: e.description,
          photoIds: e.photoIds,
          tag: e.status === "draft" ? "Draft" : e.status === "reserved" ? "Reserved" : undefined,
          includedByDefault: e.status !== "draft",
        })),
    [data, listId],
  );
  return (
    <ListPostLoader
      kind="wts"
      ready={data !== null}
      list={list}
      rows={rows}
      defaultContact={data?.preferences.contactHandle ?? ""}
      empty={{ text: "Add cards from your collection to this selling list, set prices and publish them, then create a post.", href: "/lists?tab=wts", action: "Back to selling lists" }}
    />
  );
}
