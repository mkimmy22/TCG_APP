"use client";

import { useState } from "react";
import type { ConditionCode } from "@/types/catalog";
import type { CollectionEntry, CollectionFolder } from "@/types/user-data";
import { CONDITIONS } from "@/lib/catalog/reference";
import { validateCollectionInput, type CollectionInput } from "@/lib/user-data/validation";
import { Field } from "@/components/ui/field";
import { buttonClass, inputClass, selectClass } from "@/components/ui/styles";

/**
 * Shared form for adding a card to the collection and editing an entry.
 * Validation lives in lib/user-data/validation.ts; this only wires fields.
 */
export function CollectionEntryForm({
  initial,
  defaultCondition = "NM",
  folders,
  submitLabel,
  onSubmit,
  onCancel,
  onDelete,
}: {
  initial?: CollectionEntry;
  defaultCondition?: ConditionCode;
  folders: CollectionFolder[];
  submitLabel: string;
  onSubmit: (value: CollectionInput, folderId: string | null) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const [errors, setErrors] = useState<Partial<Record<keyof CollectionInput, string>>>({});

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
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
    const folder = String(fd.get("folderId") ?? "");
    onSubmit(result.value, folder || null);
  }

  return (
    <form
      onSubmit={handleSubmit}
      onInput={(e) => {
        // Clear a field's error as soon as the user edits it.
        const name = (e.target as HTMLInputElement).name as keyof CollectionInput;
        if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
      }}
      noValidate
      className="flex flex-col gap-4"
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quantity" error={errors.quantity}>
          {(p) => (
            <input {...p} name="quantity" type="number" inputMode="numeric" min={1} defaultValue={initial?.quantity ?? 1} className={inputClass} />
          )}
        </Field>
        <Field label="Condition" error={errors.condition}>
          {(p) => (
            <select {...p} name="condition" defaultValue={initial?.condition ?? defaultCondition} className={selectClass}>
              {CONDITIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} · {c.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Price paid (RM, each)" optional error={errors.purchasePriceMyr}>
          {(p) => (
            <input
              {...p}
              name="purchasePriceMyr"
              inputMode="decimal"
              placeholder="0.00"
              defaultValue={initial?.purchasePriceMyr ?? ""}
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Purchase date" optional error={errors.purchaseDate}>
          {(p) => <input {...p} name="purchaseDate" type="date" defaultValue={initial?.purchaseDate ?? ""} className={inputClass} />}
        </Field>
      </div>
      <Field label="Folder" hint={folders.length === 0 ? "Create folders from the Collection page." : undefined}>
        {(p) => (
          <select {...p} name="folderId" defaultValue={initial?.folderId ?? ""} disabled={folders.length === 0} className={selectClass}>
            <option value="">Unfiled</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Notes" optional error={errors.notes}>
        {(p) => (
          <textarea {...p} name="notes" rows={2} maxLength={500} defaultValue={initial?.notes ?? ""} className={`${inputClass} h-auto py-2`} />
        )}
      </Field>
      <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
        <legend className="sr-only">Availability</legend>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="forSale" defaultChecked={initial?.forSale} className="size-5 accent-[var(--accent-solid)]" />{" "}
          Available for sale
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="forTrade" defaultChecked={initial?.forTrade} className="size-5 accent-[var(--accent-solid)]" />{" "}
          Open to trade
        </label>
      </fieldset>
      <p className="text-xs text-muted">Saved on this device. Accounts and cloud sync are coming later.</p>
      <div className="flex items-center gap-2">
        {onDelete && (
          <button type="button" onClick={onDelete} className={`${buttonClass("danger")} mr-auto`}>
            Remove
          </button>
        )}
        <button type="button" onClick={onCancel} className={`${buttonClass("ghost")} ${onDelete ? "" : "ml-auto"}`}>
          Cancel
        </button>
        <button type="submit" className={buttonClass("primary")}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
