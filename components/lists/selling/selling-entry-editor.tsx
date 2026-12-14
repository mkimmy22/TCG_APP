"use client";

import { useRef, useState } from "react";
import type { SellingListEntry, SellingStatus } from "@/types/user-data";
import type { ValuationItem } from "@/app/api/market/valuations/route";
import { formatDate, formatMyr } from "@/lib/format";
import { deletePhotos } from "@/lib/photos/store";
import {
  listingWarnings,
  markSold,
  MAX_PHOTOS,
  publishBlockers,
  removeSellingEntry,
  setSellingEntryPhotos,
  setSellingStatus,
  updateSellingEntry,
} from "@/lib/user-data/selling";
import { ctx, update } from "@/lib/user-data/store";
import { MAX_DESCRIPTION, validateSellingEntryInput, validateSoldInput, type SellingEntryInput } from "@/lib/user-data/validation";
import { BasisBadge, SampleBadge } from "@/components/market/price-bits";
import { PhotoManager } from "@/components/photos/photo-manager";
import { Field } from "@/components/ui/field";
import { AlertIcon, TrashIcon } from "@/components/ui/icons";
import { buttonClass, inputClass } from "@/components/ui/styles";

type Errors = Partial<Record<keyof SellingEntryInput, string>>;

/**
 * Edit one listing. Photos picked here are saved to the device straight
 * away; if the dialog is cancelled, photos added in this session are deleted.
 */
export function SellingEntryEditor({
  entry,
  item,
  maxQuantity,
  onClose,
}: {
  entry: SellingListEntry;
  item: ValuationItem | undefined;
  /** Copies available for this listing, or null when it's no longer linked to the collection. */
  maxQuantity: number | null;
  onClose: () => void;
}) {
  const [photoIds, setPhotoIds] = useState(entry.photoIds);
  const [errors, setErrors] = useState<Errors>({});
  const [blockers, setBlockers] = useState<string[]>([]);
  const [mode, setMode] = useState<"edit" | "sold">("edit");
  const formRef = useRef<HTMLFormElement>(null);
  const original = useRef(new Set(entry.photoIds));
  const name = item?.card.name ?? "card";

  function discardNewPhotos(kept: string[]) {
    const keep = new Set(kept);
    const added = photoIds.filter((id) => !original.current.has(id) && !keep.has(id));
    // Photos removed in this session but saved earlier are cleaned up by the store on save.
    if (added.length > 0) void deletePhotos(added).catch(() => undefined);
  }

  function cancel() {
    discardNewPhotos([]);
    onClose();
  }

  /** Validate and save; returns false when the form has errors. */
  function save(nextStatus?: Exclude<SellingStatus, "sold">): boolean {
    const form = formRef.current;
    if (!form) return false;
    const fd = new FormData(form);
    const result = validateSellingEntryInput(
      {
        quantity: String(fd.get("quantity") ?? ""),
        askingPriceMyr: String(fd.get("askingPriceMyr") ?? ""),
        negotiable: fd.get("negotiable") === "on",
        description: String(fd.get("description") ?? ""),
      },
      maxQuantity,
    );
    if (!result.ok) {
      setErrors(result.errors);
      return false;
    }
    if (nextStatus === "published" || nextStatus === "reserved") {
      const issues = publishBlockers({ ...entry, ...result.value });
      if (issues.length > 0) {
        setBlockers(issues);
        return false;
      }
    }
    update((s) => {
      let next = updateSellingEntry(s, ctx(), entry.id, result.value);
      next = setSellingEntryPhotos(next, ctx(), entry.id, photoIds);
      if (nextStatus) next = setSellingStatus(next, ctx(), entry.id, nextStatus, name);
      return next;
    });
    discardNewPhotos(photoIds);
    onClose();
    return true;
  }

  const clear = (key: keyof SellingEntryInput) => setErrors((prev) => ({ ...prev, [key]: undefined }));
  const warnings = listingWarnings({ ...entry, photoIds });
  const estimate = item?.summary.estimateMyr ?? null;

  if (mode === "sold") {
    return (
      <SoldForm
        entry={entry}
        onBack={() => setMode("edit")}
        onDone={(sale) => {
          update((s) => {
            // Keep photo edits made before marking sold.
            const next = setSellingEntryPhotos(s, ctx(), entry.id, photoIds);
            return markSold(next, ctx(), entry.id, sale, name);
          });
          discardNewPhotos(photoIds);
          onClose();
        }}
      />
    );
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-5"
    >
      <PhotoManager photoIds={photoIds} onChange={setPhotoIds} max={MAX_PHOTOS} />

      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Asking price (RM, each)"
          error={errors.askingPriceMyr}
          hint={estimate !== null ? `Market estimate ${formatMyr(estimate)}` : "No market estimate yet"}
        >
          {(p) => (
            <input
              {...p}
              name="askingPriceMyr"
              inputMode="decimal"
              placeholder="0.00"
              defaultValue={entry.askingPriceMyr ?? ""}
              onInput={() => {
                clear("askingPriceMyr");
                setBlockers([]);
              }}
              className={inputClass}
            />
          )}
        </Field>
        <Field
          label="Quantity"
          error={errors.quantity}
          hint={maxQuantity !== null ? `${maxQuantity} available from your collection` : undefined}
        >
          {(p) => (
            <input
              {...p}
              name="quantity"
              type="number"
              inputMode="numeric"
              min={1}
              max={maxQuantity ?? undefined}
              defaultValue={entry.quantity}
              onInput={() => clear("quantity")}
              className={inputClass}
            />
          )}
        </Field>
      </div>
      {item && (item.summary.isSample || item.summary.basis !== "none") && (
        <p className="-mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
          Estimate basis: <BasisBadge basis={item.summary.basis} />
          {item.summary.isSample && <SampleBadge />}
        </p>
      )}

      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" name="negotiable" defaultChecked={entry.negotiable} className="size-5 accent-accent-solid" />
        Open to offers (nego)
      </label>

      <Field label="Description" optional error={errors.description} hint="Condition notes, flaws, sleeves/toploader, meet-up or postage">
        {(p) => (
          <textarea
            {...p}
            name="description"
            rows={3}
            maxLength={MAX_DESCRIPTION}
            defaultValue={entry.description}
            onInput={() => clear("description")}
            className={`${inputClass.replace("h-11", "")} min-h-24 py-2.5`}
          />
        )}
      </Field>

      {(blockers.length > 0 || warnings.length > 0) && (
        <ul className="flex flex-col gap-2 text-sm" role="status">
          {blockers.map((b) => (
            <li key={b} className="flex gap-2 text-loss">
              <AlertIcon size={18} className="shrink-0" /> {b} before publishing.
            </li>
          ))}
          {warnings.map((w) => (
            <li key={w} className="flex gap-2 rounded-lg bg-warn-bg p-2.5 text-warn-fg">
              <AlertIcon size={18} className="shrink-0" /> {w}
            </li>
          ))}
        </ul>
      )}

      <StatusActions entry={entry} onSave={save} onMarkSold={() => setMode("sold")} onCancel={cancel} />

      <button
        type="button"
        onClick={() => {
          if (!window.confirm(`Remove this listing for ${name}? Its photos will be deleted.`)) return;
          discardNewPhotos([]);
          update((s) => removeSellingEntry(s, entry.id));
          onClose();
        }}
        className={`${buttonClass("ghost", "sm")} self-start text-loss`}
      >
        <TrashIcon size={16} /> Remove listing
      </button>
      {entry.publishedAt && <p className="text-xs text-muted">Published {formatDate(entry.publishedAt)}</p>}
    </form>
  );
}

function StatusActions({
  entry,
  onSave,
  onMarkSold,
  onCancel,
}: {
  entry: SellingListEntry;
  onSave: (status?: Exclude<SellingStatus, "sold">) => boolean;
  onMarkSold: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-4">
      {entry.status === "draft" ? (
        <p className="text-xs text-muted">
          Publishing marks it as available and includes it in your WTS posts. The public marketplace opens with accounts.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {entry.status === "published" && (
            <button type="button" onClick={() => onSave("reserved")} className={buttonClass("secondary", "sm")}>
              Mark reserved
            </button>
          )}
          {entry.status === "reserved" && (
            <button type="button" onClick={() => onSave("published")} className={buttonClass("secondary", "sm")}>
              Available again
            </button>
          )}
          <button type="button" onClick={onMarkSold} className={buttonClass("secondary", "sm")}>
            Mark sold
          </button>
          <button type="button" onClick={() => onSave("draft")} className={buttonClass("ghost", "sm")}>
            Unpublish
          </button>
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} className={buttonClass("ghost")}>
          Cancel
        </button>
        {entry.status === "draft" ? (
          <>
            <button type="submit" className={buttonClass("secondary")}>
              Save draft
            </button>
            <button type="button" onClick={() => onSave("published")} className={buttonClass("primary")}>
              Publish
            </button>
          </>
        ) : (
          <button type="submit" className={buttonClass("primary")}>
            Save
          </button>
        )}
      </div>
    </div>
  );
}

function SoldForm({
  entry,
  onBack,
  onDone,
}: {
  entry: SellingListEntry;
  onBack: () => void;
  onDone: (sale: { quantity: number; soldPriceMyr: number | null; removeFromCollection: boolean }) => void;
}) {
  const [errors, setErrors] = useState<Partial<Record<"quantity" | "soldPriceMyr", string>>>({});
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const result = validateSoldInput(
          { quantity: String(fd.get("quantity") ?? ""), soldPriceMyr: String(fd.get("soldPriceMyr") ?? "") },
          entry.quantity,
        );
        if (!result.ok) return setErrors(result.errors);
        onDone({ ...result.value, removeFromCollection: fd.get("removeFromCollection") === "on" });
      }}
      className="flex flex-col gap-4"
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Copies sold" error={errors.quantity}>
          {(p) => <input {...p} name="quantity" type="number" inputMode="numeric" min={1} max={entry.quantity} defaultValue={entry.quantity} className={inputClass} />}
        </Field>
        <Field label="Sold for (RM, each)" optional error={errors.soldPriceMyr} hint="Defaults to your asking price">
          {(p) => <input {...p} name="soldPriceMyr" inputMode="decimal" placeholder={entry.askingPriceMyr?.toFixed(2) ?? "0.00"} className={inputClass} />}
        </Field>
      </div>
      {entry.collectionEntryId && (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" name="removeFromCollection" defaultChecked className="size-5 accent-accent-solid" />
          Remove sold copies from my collection
        </label>
      )}
      <p className="text-xs text-muted">
        Sale prices stay private on this device. They aren&apos;t used as market data.
      </p>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onBack} className={buttonClass("ghost")}>
          Back
        </button>
        <button type="submit" className={buttonClass("primary")}>
          Confirm sale
        </button>
      </div>
    </form>
  );
}
