import type { SellingListEntry, SellingStatus, UserDataState } from "@/types/user-data";
import { log, type Ctx } from "./mutations";
import type { SellingEntryInput } from "./validation";

/**
 * Pure state transitions for WTS selling lists. Photo blobs live outside
 * this state (IndexedDB); entries only hold photo ids, and the store deletes
 * blobs that are no longer referenced after each update.
 */

export const MAX_PHOTOS = 8;
const ACTIVE: SellingStatus[] = ["draft", "published", "reserved"];

export function createSellingList(state: UserDataState, ctx: Ctx, name: string): { state: UserDataState; listId: string } {
  const listId = ctx.newId();
  return {
    listId,
    state: { ...state, sellingLists: [...state.sellingLists, { id: listId, name: name.trim(), createdAt: ctx.now, updatedAt: ctx.now }] },
  };
}

export function renameSellingList(state: UserDataState, ctx: Ctx, listId: string, name: string): UserDataState {
  const trimmed = name.trim();
  if (!trimmed) return state;
  return { ...state, sellingLists: state.sellingLists.map((l) => (l.id === listId ? { ...l, name: trimmed, updatedAt: ctx.now } : l)) };
}

export function deleteSellingList(state: UserDataState, listId: string): UserDataState {
  return {
    ...state,
    sellingLists: state.sellingLists.filter((l) => l.id !== listId),
    sellingListEntries: state.sellingListEntries.filter((e) => e.listId !== listId),
  };
}

/**
 * Copies of a collection entry that can still be listed: owned quantity
 * minus copies already in active (unsold) listings, optionally ignoring one
 * listing (the one being edited).
 */
export function availableToList(state: UserDataState, collectionEntryId: string, exceptEntryId?: string): number {
  const owned = state.collection.find((c) => c.id === collectionEntryId)?.quantity ?? 0;
  const listed = state.sellingListEntries
    .filter((e) => e.collectionEntryId === collectionEntryId && e.id !== exceptEntryId && ACTIVE.includes(e.status))
    .reduce((n, e) => n + e.quantity, 0);
  return Math.max(0, owned - listed);
}

/** Add collection cards to a selling list as drafts, each with all available copies. */
export function addSellingEntries(
  state: UserDataState,
  ctx: Ctx,
  listId: string,
  collectionEntryIds: string[],
  cardNames: Record<string, string> = {},
): UserDataState {
  const list = state.sellingLists.find((l) => l.id === listId);
  if (!list) return state;
  let next = state;
  for (const cid of collectionEntryIds) {
    const source = next.collection.find((c) => c.id === cid);
    const qty = availableToList(next, cid);
    if (!source || qty < 1) continue;
    const entry: SellingListEntry = {
      id: ctx.newId(),
      listId,
      collectionEntryId: cid,
      cardId: source.cardId,
      variantId: source.variantId,
      franchiseId: source.franchiseId,
      condition: source.condition,
      quantity: qty,
      askingPriceMyr: null,
      negotiable: false,
      description: "",
      photoIds: [],
      status: "draft",
      publishedAt: null,
      soldAt: null,
      soldPriceMyr: null,
      createdAt: ctx.now,
      updatedAt: ctx.now,
    };
    next = {
      ...next,
      sellingListEntries: [...next.sellingListEntries, entry],
      activity: log(next, ctx, "wts.add", source.cardId, `Listed ${qty}× ${cardNames[cid] ?? "card"} in “${list.name}”`),
    };
  }
  if (next === state) return state;
  return { ...next, sellingLists: next.sellingLists.map((l) => (l.id === listId ? { ...l, updatedAt: ctx.now } : l)) };
}

function patchEntry(state: UserDataState, ctx: Ctx, id: string, fn: (e: SellingListEntry) => SellingListEntry): UserDataState {
  if (!state.sellingListEntries.some((e) => e.id === id)) return state;
  return {
    ...state,
    sellingListEntries: state.sellingListEntries.map((e) => (e.id === id ? { ...fn(e), updatedAt: ctx.now } : e)),
  };
}

/** A published listing that loses its price drops back to draft. */
export function updateSellingEntry(state: UserDataState, ctx: Ctx, id: string, input: SellingEntryInput): UserDataState {
  return patchEntry(state, ctx, id, (e) => {
    const next = { ...e, ...input };
    if (next.askingPriceMyr === null && next.status !== "sold") return { ...next, status: "draft" };
    return next;
  });
}

export function setSellingEntryPhotos(state: UserDataState, ctx: Ctx, id: string, photoIds: string[]): UserDataState {
  return patchEntry(state, ctx, id, (e) => ({ ...e, photoIds: [...new Set(photoIds)].slice(0, MAX_PHOTOS) }));
}

/** Reasons a listing can't be published; empty means it can. */
export function publishBlockers(entry: SellingListEntry): string[] {
  const issues: string[] = [];
  if (entry.status === "sold") issues.push("Already sold");
  if (entry.askingPriceMyr === null) issues.push("Set an asking price");
  return issues;
}

/** Best-practice nudges that don't block publishing. */
export function listingWarnings(entry: SellingListEntry): string[] {
  const warnings: string[] = [];
  if (entry.photoIds.length === 0) warnings.push("No photos: buyers in groups usually ask for front and back photos first.");
  else if (entry.photoIds.length === 1) warnings.push("Add a back photo; buyers check centring and edges on both sides.");
  return warnings;
}

export function setSellingStatus(
  state: UserDataState,
  ctx: Ctx,
  id: string,
  status: Exclude<SellingStatus, "sold">,
  cardName = "card",
): UserDataState {
  const entry = state.sellingListEntries.find((e) => e.id === id);
  if (!entry || entry.status === "sold" || entry.status === status) return state;
  if (status !== "draft" && publishBlockers(entry).length > 0) return state;
  const next = patchEntry(state, ctx, id, (e) => ({
    ...e,
    status,
    publishedAt: status === "published" && !e.publishedAt ? ctx.now : status === "draft" ? null : e.publishedAt,
  }));
  if (status !== "published" || entry.status !== "draft") return next;
  return { ...next, activity: log(next, ctx, "wts.publish", entry.cardId, `Published ${cardName} for sale`) };
}

/**
 * Record a sale of `quantity` copies. A partial sale splits the listing:
 * the sold copies become their own sold entry (keeping the photos for the
 * record) and the remainder stays as it was. Optionally removes the sold
 * copies from the collection.
 */
export function markSold(
  state: UserDataState,
  ctx: Ctx,
  id: string,
  sale: { quantity: number; soldPriceMyr: number | null; removeFromCollection: boolean },
  cardName = "card",
): UserDataState {
  const entry = state.sellingListEntries.find((e) => e.id === id);
  if (!entry || entry.status === "sold" || sale.quantity < 1 || sale.quantity > entry.quantity) return state;
  const sold: SellingListEntry = {
    ...entry,
    quantity: sale.quantity,
    status: "sold",
    soldAt: ctx.now,
    soldPriceMyr: sale.soldPriceMyr ?? entry.askingPriceMyr,
    updatedAt: ctx.now,
  };
  const partial = sale.quantity < entry.quantity;
  const entries = partial
    ? state.sellingListEntries.flatMap((e) =>
        e.id === id ? [{ ...e, quantity: e.quantity - sale.quantity, updatedAt: ctx.now }, { ...sold, id: ctx.newId() }] : [e],
      )
    : state.sellingListEntries.map((e) => (e.id === id ? sold : e));

  let collection = state.collection;
  if (sale.removeFromCollection && entry.collectionEntryId) {
    collection = collection
      .map((c) => (c.id === entry.collectionEntryId ? { ...c, quantity: c.quantity - sale.quantity, updatedAt: ctx.now } : c))
      .filter((c) => c.quantity > 0);
  }
  return {
    ...state,
    sellingListEntries: entries,
    // A collection entry that no longer exists can't be linked any more.
    ...(collection !== state.collection && {
      collection,
      sellingListEntries: entries.map((e) =>
        e.collectionEntryId && !collection.some((c) => c.id === e.collectionEntryId) ? { ...e, collectionEntryId: null } : e,
      ),
    }),
    activity: log(state, ctx, "wts.sold", entry.cardId, `Sold ${sale.quantity}× ${cardName}`),
  };
}

export function removeSellingEntry(state: UserDataState, id: string): UserDataState {
  return { ...state, sellingListEntries: state.sellingListEntries.filter((e) => e.id !== id) };
}

/** Every photo id referenced by the state (for cleaning up unreferenced blobs). */
export function referencedPhotoIds(state: UserDataState): Set<string> {
  return new Set(state.sellingListEntries.flatMap((e) => e.photoIds));
}
