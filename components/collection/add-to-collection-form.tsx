"use client";

import { useState } from "react";
import type { ConditionCode } from "@/types/catalog";
import { CONDITIONS } from "@/lib/catalog/reference";
import { addCollectionEntry, type CardRef } from "@/lib/user-data/mutations";
import { ctx, update } from "@/lib/user-data/store";
import { validateCollectionInput, type CollectionInput } from "@/lib/user-data/validation";
import { Field } from "@/components/ui/field";
import { buttonClass, inputClass, selectClass } from "@/components/ui/styles";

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
  const [errors, setErrors] = useState<Partial<Record<keyof CollectionInput, string>>>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const result = validateCollectionInput({
      quantity: String(fd.get("quantity") ?? ""),
      condition: String(fd.get("condition") ?? ""),
      purchasePriceMyr: String(fd.get("purchasePriceMyr") ?? ""),
      purchaseDate: String(fd.get("purchaseDate") ?? ""),
      notes: String(fd.get("notes") ?? ""),
      forSale: fd.get("forSale") === "on",
      forTrade: fd.get("forTrade") === "on",
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    update((s) => addCollectionEntry(s, ctx(), cardRef, result.value));
    onDone(result.value.quantity);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quantity" error={errors.quantity}>
          {(p) => <input {...p} name="quantity" type="number" inputMode="numeric" min={1} defaultValue={1} className={inputClass} />}
        </Field>
        <Field label="Condition" error={errors.condition}>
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
        <Field label="Price paid (RM, each)" optional error={errors.purchasePriceMyr}>
          {(p) => <input {...p} name="purchasePriceMyr" inputMode="decimal" placeholder="0.00" className={inputClass} />}
        </Field>
        <Field label="Purchase date" optional error={errors.purchaseDate}>
          {(p) => <input {...p} name="purchaseDate" type="date" className={inputClass} />}
        </Field>
      </div>
      <Field label="Notes" optional error={errors.notes}>
        {(p) => <textarea {...p} name="notes" rows={2} maxLength={500} className={`${inputClass} h-auto py-2`} />}
      </Field>
      <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
        <legend className="sr-only">Availability</legend>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="forSale" className="size-5 accent-[var(--accent-solid)]" /> Available for sale
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="forTrade" className="size-5 accent-[var(--accent-solid)]" /> Open to trade
        </label>
      </fieldset>
      <p className="text-xs text-muted">Saved on this device. Accounts and cloud sync are coming later.</p>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={buttonClass("ghost")}>
          Cancel
        </button>
        <button type="submit" className={buttonClass("primary")}>
          Add to collection
        </button>
      </div>
    </form>
  );
}
