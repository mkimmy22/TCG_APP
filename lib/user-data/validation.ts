import type { ConditionCode } from "@/types/catalog";
import type { Priority } from "@/types/user-data";
import { isCondition } from "@/lib/catalog/reference";

/**
 * Form validation for user-data inputs. Takes raw strings (as typed in the
 * form) and returns either a typed value or field-level error messages.
 */

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: Partial<Record<keyof T, string>> };

const MAX_QTY = 9999;
const MAX_PRICE = 10_000_000;

function parseQuantity(raw: string): number | string {
  const n = Number(raw);
  if (raw.trim() === "" || !Number.isInteger(n)) return "Enter a whole number";
  if (n < 1) return "Quantity must be at least 1";
  if (n > MAX_QTY) return `Quantity can't exceed ${MAX_QTY}`;
  return n;
}

/** Empty → null. Accepts "1,250.50" and "RM 12". */
function parseOptionalPrice(raw: string): number | null | string {
  const cleaned = raw.replace(/rm/i, "").replace(/,/g, "").trim();
  if (cleaned === "") return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return "Enter a valid amount";
  if (n < 0) return "Price can't be negative";
  if (n > MAX_PRICE) return "That amount looks too large";
  return Math.round(n * 100) / 100;
}

function parseOptionalDate(raw: string, today: Date): string | null | { error: string } {
  if (raw.trim() === "") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw))) return { error: "Enter a valid date" };
  if (raw > today.toISOString().slice(0, 10)) return { error: "Purchase date can't be in the future" };
  return raw;
}

export interface CollectionInput {
  quantity: number;
  condition: ConditionCode;
  purchasePriceMyr: number | null;
  purchaseDate: string | null;
  notes: string;
  forSale: boolean;
  forTrade: boolean;
}

export function validateCollectionInput(
  raw: {
    quantity: string;
    condition: string;
    purchasePriceMyr: string;
    purchaseDate: string;
    notes: string;
    forSale: boolean;
    forTrade: boolean;
  },
  today: Date = new Date(),
): ValidationResult<CollectionInput> {
  const errors: Partial<Record<keyof CollectionInput, string>> = {};
  const quantity = parseQuantity(raw.quantity);
  if (typeof quantity === "string") errors.quantity = quantity;
  if (!isCondition(raw.condition)) errors.condition = "Choose a condition";
  const price = parseOptionalPrice(raw.purchasePriceMyr);
  if (typeof price === "string") errors.purchasePriceMyr = price;
  const date = parseOptionalDate(raw.purchaseDate, today);
  if (date && typeof date === "object") errors.purchaseDate = date.error;
  if (raw.notes.length > 500) errors.notes = "Keep notes under 500 characters";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      quantity: quantity as number,
      condition: raw.condition as ConditionCode,
      purchasePriceMyr: price as number | null,
      purchaseDate: date as string | null,
      notes: raw.notes.trim(),
      forSale: raw.forSale,
      forTrade: raw.forTrade,
    },
  };
}

export interface PurchaseEntryInput {
  quantity: number;
  condition: ConditionCode;
  targetPriceMyr: number | null;
  priority: Priority;
}

export function validatePurchaseEntryInput(raw: {
  quantity: string;
  condition: string;
  targetPriceMyr: string;
  priority: string;
}): ValidationResult<PurchaseEntryInput> {
  const errors: Partial<Record<keyof PurchaseEntryInput, string>> = {};
  const quantity = parseQuantity(raw.quantity);
  if (typeof quantity === "string") errors.quantity = quantity;
  if (!isCondition(raw.condition)) errors.condition = "Choose a condition";
  const target = parseOptionalPrice(raw.targetPriceMyr);
  if (typeof target === "string") errors.targetPriceMyr = target;
  if (!["high", "medium", "low"].includes(raw.priority)) errors.priority = "Choose a priority";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      quantity: quantity as number,
      condition: raw.condition as ConditionCode,
      targetPriceMyr: target as number | null,
      priority: raw.priority as Priority,
    },
  };
}

export function validateFolderName(raw: string): string | null {
  const name = raw.trim();
  if (!name) return "Give the folder a name";
  if (name.length > 40) return "Keep the name under 40 characters";
  return null;
}

export function validateListName(raw: string): string | null {
  const name = raw.trim();
  if (!name) return "Give the list a name";
  if (name.length > 60) return "Keep the name under 60 characters";
  return null;
}

export function validateAlertTarget(raw: string): number | string {
  const p = parseOptionalPrice(raw);
  if (p === null) return "Enter a target price";
  if (typeof p === "string") return p;
  if (p <= 0) return "Target must be above RM0";
  return p;
}

export interface SellingEntryInput {
  quantity: number;
  askingPriceMyr: number | null;
  negotiable: boolean;
  description: string;
}

export const MAX_DESCRIPTION = 500;

/** `maxQuantity` = copies owned that aren't already listed elsewhere. */
export function validateSellingEntryInput(
  raw: { quantity: string; askingPriceMyr: string; negotiable: boolean; description: string },
  maxQuantity: number | null,
): ValidationResult<SellingEntryInput> {
  const errors: Partial<Record<keyof SellingEntryInput, string>> = {};
  const quantity = parseQuantity(raw.quantity);
  if (typeof quantity === "string") errors.quantity = quantity;
  else if (maxQuantity !== null && quantity > maxQuantity) {
    errors.quantity = `You have ${maxQuantity} cop${maxQuantity === 1 ? "y" : "ies"} available to list`;
  }
  const price = parseOptionalPrice(raw.askingPriceMyr);
  if (typeof price === "string") errors.askingPriceMyr = price;
  else if (price === 0) errors.askingPriceMyr = "Enter a price above RM0, or leave it blank for now";
  const description = raw.description.trim();
  if (description.length > MAX_DESCRIPTION) errors.description = `Keep it under ${MAX_DESCRIPTION} characters`;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { quantity: quantity as number, askingPriceMyr: price as number | null, negotiable: raw.negotiable, description },
  };
}

export function validateSoldInput(
  raw: { quantity: string; soldPriceMyr: string },
  maxQuantity: number,
): ValidationResult<{ quantity: number; soldPriceMyr: number | null }> {
  const errors: Partial<Record<"quantity" | "soldPriceMyr", string>> = {};
  const quantity = parseQuantity(raw.quantity);
  if (typeof quantity === "string") errors.quantity = quantity;
  else if (quantity > maxQuantity) errors.quantity = `Only ${maxQuantity} listed`;
  const price = parseOptionalPrice(raw.soldPriceMyr);
  if (typeof price === "string") errors.soldPriceMyr = price;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { quantity: quantity as number, soldPriceMyr: price as number | null } };
}
