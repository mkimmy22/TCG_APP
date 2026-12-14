"use client";

import type { ConditionCode } from "@/types/catalog";
import { addCollectionEntry, type CardRef } from "@/lib/user-data/mutations";
import { ctx, update, useUserData } from "@/lib/user-data/store";
import { CollectionEntryForm } from "./collection-entry-form";

export function AddToCollectionForm({
  cardRef,
  defaultCondition,
  onDone,
  onCancel,
}: {
  cardRef: CardRef;
  defaultCondition: ConditionCode;
  onDone: (quantity: number) => void;
  onCancel: () => void;
}) {
  const data = useUserData();
  return (
    <CollectionEntryForm
      defaultCondition={defaultCondition}
      folders={data?.folders ?? []}
      submitLabel="Add to collection"
      onCancel={onCancel}
      onSubmit={(value, folderId) => {
        update((s) => addCollectionEntry(s, ctx(), cardRef, value, false, folderId));
        onDone(value.quantity);
      }}
    />
  );
}
