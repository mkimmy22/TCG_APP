"use client";

import { useState } from "react";
import type { PurchaseListEntry } from "@/types/user-data";
import { CONDITIONS } from "@/lib/catalog/reference";
import { formatMyr } from "@/lib/format";
import { updatePurchaseListEntry } from "@/lib/user-data/mutations";
import { ctx, update } from "@/lib/user-data/store";
import { validatePurchaseEntryInput, type PurchaseEntryInput } from "@/lib/user-data/validation";
import { Field } from "@/components/ui/field";
import { TrashIcon } from "@/components/ui/icons";
import { buttonClass, inputClass, selectClass } from "@/components/ui/styles";

/** Edit quantity, condition, target and priority of a wanted card. */
export function EditListEntryForm({
  entry,
  estimateMyr,
  onDone,
  onCancel,
  onRemove,
}: {
  entry: PurchaseListEntry;
  estimateMyr: number | null;
  onDone: () => void;
  onCancel: () => void;
  onRemove: () => void;
}) {
  const [errors, setErrors] = useState<Partial<Record<keyof PurchaseEntryInput, string>>>({});

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const result = validatePurchaseEntryInput({
      quantity: String(fd.get("quantity") ?? ""),
      condition: String(fd.get("condition") ?? ""),
      targetPriceMyr: String(fd.get("targetPriceMyr") ?? ""),
      priority: String(fd.get("priority") ?? ""),
    });
    if (!result.ok) return setErrors(result.errors);
    update((s) => updatePurchaseListEntry(s, ctx(), entry.id, result.value));
    onDone();
  }

  const clear = (name: keyof PurchaseEntryInput) => setErrors((prev) => ({ ...prev, [name]: undefined }));

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quantity wanted" error={errors.quantity}>
          {(p) => (
            <input {...p} name="quantity" type="number" inputMode="numeric" min={1} defaultValue={entry.quantity} onInput={() => clear("quantity")} className={inputClass} />
          )}
        </Field>
        <Field label="Preferred condition" error={errors.condition}>
          {(p) => (
            <select {...p} name="condition" defaultValue={entry.condition} className={selectClass}>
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
          {(p) => (
            <input
              {...p}
              name="targetPriceMyr"
              inputMode="decimal"
              placeholder="0.00"
              defaultValue={entry.targetPriceMyr ?? ""}
              onInput={() => clear("targetPriceMyr")}
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Priority" error={errors.priority}>
          {(p) => (
            <select {...p} name="priority" defaultValue={entry.priority} className={selectClass}>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          )}
        </Field>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onRemove} className={`${buttonClass("danger")} mr-auto`}>
          <TrashIcon size={16} /> Remove from list
        </button>
        <button type="button" onClick={onCancel} className={buttonClass("ghost")}>
          Cancel
        </button>
        <button type="submit" className={buttonClass("primary")}>
          Save changes
        </button>
      </div>
    </form>
  );
}
