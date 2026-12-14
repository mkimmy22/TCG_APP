"use client";

import { useState } from "react";
import type { ConditionCode } from "@/types/catalog";
import { formatMyr } from "@/lib/format";
import { addPriceAlert, type CardRef } from "@/lib/user-data/mutations";
import { ctx, update } from "@/lib/user-data/store";
import { validateAlertTarget } from "@/lib/user-data/validation";
import { Field } from "@/components/ui/field";
import { buttonClass, inputClass, selectClass } from "@/components/ui/styles";

export function PriceAlertForm({
  cardRef,
  condition,
  estimateMyr,
  onDone,
  onCancel,
}: {
  cardRef: CardRef;
  condition: ConditionCode;
  estimateMyr: number | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState<string>();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const target = validateAlertTarget(String(fd.get("target") ?? ""));
    if (typeof target === "string") {
      setError(target);
      return;
    }
    const direction = fd.get("direction") === "above" ? "above" : "below";
    update((s) =>
      addPriceAlert(s, ctx(), { cardId: cardRef.cardId, cardName: cardRef.cardName, variantId: cardRef.variantId, condition, direction, targetMyr: target }, cardRef.cardName),
    );
    onDone();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Notify when estimate is">
          {(p) => (
            <select {...p} name="direction" defaultValue="below" className={selectClass}>
              <option value="below">At or below</option>
              <option value="above">At or above</option>
            </select>
          )}
        </Field>
        <Field
          label="Target (RM)"
          error={error}
          hint={estimateMyr !== null ? `Now: ${formatMyr(estimateMyr)} (${condition})` : undefined}
        >
          {(p) => <input {...p} name="target" inputMode="decimal" placeholder="0.00" className={inputClass} />}
        </Field>
      </div>
      <p className="text-xs text-muted">
        Alerts are saved on this device. Notifications will be delivered once accounts and real price feeds are live.
      </p>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={buttonClass("ghost")}>
          Cancel
        </button>
        <button type="submit" className={buttonClass("primary")}>
          Save alert
        </button>
      </div>
    </form>
  );
}
