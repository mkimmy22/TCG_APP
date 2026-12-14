"use client";

import { useState } from "react";
import type { ConditionCode } from "@/types/catalog";
import { CONDITIONS } from "@/lib/catalog/reference";
import { formatMyr } from "@/lib/format";
import { addPurchaseListEntry, createPurchaseList, type CardRef } from "@/lib/user-data/mutations";
import { ctx, update, useUserData } from "@/lib/user-data/store";
import { validateListName, validatePurchaseEntryInput, type PurchaseEntryInput } from "@/lib/user-data/validation";
import { Field } from "@/components/ui/field";
import { buttonClass, inputClass, selectClass } from "@/components/ui/styles";

const NEW_LIST = "__new__";

export function AddToListForm({
  cardRef,
  defaultCondition,
  estimateMyr,
  onDone,
  onCancel,
}: {
  cardRef: CardRef;
  defaultCondition: ConditionCode;
  estimateMyr: number | null;
  onDone: (listName: string) => void;
  onCancel: () => void;
}) {
  const data = useUserData();
  const lists = data?.purchaseLists ?? [];
  const [listId, setListId] = useState<string>(lists[0]?.id ?? NEW_LIST);
  const [errors, setErrors] = useState<Partial<Record<keyof PurchaseEntryInput | "listName", string>>>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const result = validatePurchaseEntryInput({
      quantity: String(fd.get("quantity") ?? ""),
      condition: String(fd.get("condition") ?? ""),
      targetPriceMyr: String(fd.get("targetPriceMyr") ?? ""),
      priority: String(fd.get("priority") ?? ""),
    });
    const listName = String(fd.get("listName") ?? "");
    const nameError = listId === NEW_LIST ? validateListName(listName) : null;
    if (!result.ok || nameError) {
      setErrors({ ...(result.ok ? {} : result.errors), ...(nameError ? { listName: nameError } : {}) });
      return;
    }

    let name = lists.find((l) => l.id === listId)?.name ?? listName.trim();
    update((s) => {
      let targetId = listId;
      let next = s;
      if (listId === NEW_LIST) {
        const created = createPurchaseList(s, ctx(), listName);
        next = created.state;
        targetId = created.listId;
        name = listName.trim();
      }
      return addPurchaseListEntry(next, ctx(), targetId, cardRef, result.value);
    });
    onDone(name);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field label="Purchase list">
        {(p) => (
          <select {...p} value={listId} onChange={(e) => setListId(e.target.value)} className={selectClass}>
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
            <option value={NEW_LIST}>+ New list…</option>
          </select>
        )}
      </Field>
      {listId === NEW_LIST && (
        <Field label="New list name" error={errors.listName}>
          {(p) => <input {...p} name="listName" placeholder="e.g. Pokémon Wishlist" maxLength={60} className={inputClass} autoFocus />}
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quantity wanted" error={errors.quantity}>
          {(p) => <input {...p} name="quantity" type="number" inputMode="numeric" min={1} defaultValue={1} className={inputClass} />}
        </Field>
        <Field label="Preferred condition" error={errors.condition}>
          {(p) => (
            <select {...p} name="condition" defaultValue={defaultCondition} className={selectClass}>
              {CONDITIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} · {c.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          label="Target price (RM, each)"
          optional
          error={errors.targetPriceMyr}
          hint={estimateMyr !== null ? `Market estimate: ${formatMyr(estimateMyr)}` : undefined}
        >
          {(p) => <input {...p} name="targetPriceMyr" inputMode="decimal" placeholder="0.00" className={inputClass} />}
        </Field>
        <Field label="Priority" error={errors.priority}>
          {(p) => (
            <select {...p} name="priority" defaultValue="medium" className={selectClass}>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          )}
        </Field>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={buttonClass("ghost")}>
          Cancel
        </button>
        <button type="submit" className={buttonClass("primary")}>
          Add to list
        </button>
      </div>
    </form>
  );
}
