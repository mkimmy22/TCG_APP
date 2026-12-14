import type {
  ActivityEvent,
  ActivityType,
  CollectionEntry,
  Preferences,
  PriceAlert,
  PurchaseListEntry,
  UserDataState,
} from "@/types/user-data";
import type { CollectionInput, PurchaseEntryInput } from "./validation";

/**
 * Pure state transitions for user data. The browser store and a future
 * server API both apply these, so behaviour is tested once.
 */

export const EMPTY_STATE: UserDataState = {
  version: 1,
  folders: [],
  collection: [],
  purchaseLists: [],
  purchaseListEntries: [],
  sellingLists: [],
  sellingListEntries: [],
  alerts: [],
  activity: [],
  preferences: { theme: "system", contactHandle: "" },
};

const MAX_ACTIVITY = 50;

export interface Ctx {
  now: string;
  newId: () => string;
}

export interface CardRef {
  cardId: string;
  variantId: string;
  franchiseId: string;
  cardName: string;
}

export function log(state: UserDataState, ctx: Ctx, type: ActivityType, cardId: string | null, message: string): ActivityEvent[] {
  return [{ id: ctx.newId(), type, at: ctx.now, cardId, message }, ...state.activity].slice(0, MAX_ACTIVITY);
}

/** Editable fields of an entry: the validated form input plus its folder. */
export type CollectionPatch = Partial<CollectionInput> & { folderId?: string | null };

export function addCollectionEntry(
  state: UserDataState,
  ctx: Ctx,
  ref: CardRef,
  input: CollectionInput,
  isDemo = false,
  folderId: string | null = null,
): UserDataState {
  const entry: CollectionEntry = {
    id: ctx.newId(),
    cardId: ref.cardId,
    variantId: ref.variantId,
    franchiseId: ref.franchiseId,
    ...input,
    folderId: folderId && state.folders.some((f) => f.id === folderId) ? folderId : null,
    createdAt: ctx.now,
    updatedAt: ctx.now,
    ...(isDemo ? { isDemo: true } : {}),
  };
  return {
    ...state,
    collection: [entry, ...state.collection],
    activity: isDemo ? state.activity : log(state, ctx, "collection.add", ref.cardId, `Added ${input.quantity}× ${ref.cardName} (${input.condition})`),
  };
}

export function updateCollectionEntry(state: UserDataState, ctx: Ctx, id: string, patch: CollectionPatch, cardName: string): UserDataState {
  const existing = state.collection.find((e) => e.id === id);
  if (!existing) return state;
  if (patch.folderId && !state.folders.some((f) => f.id === patch.folderId)) patch = { ...patch, folderId: null };
  return {
    ...state,
    collection: state.collection.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: ctx.now } : e)),
    activity: log(state, ctx, "collection.update", existing.cardId, `Updated ${cardName}`),
  };
}

export function removeCollectionEntry(state: UserDataState, ctx: Ctx, id: string, cardName: string): UserDataState {
  const existing = state.collection.find((e) => e.id === id);
  if (!existing) return state;
  return unlinkListings({
    ...state,
    collection: state.collection.filter((e) => e.id !== id),
    activity: log(state, ctx, "collection.remove", existing.cardId, `Removed ${cardName}`),
  });
}

/** Selling listings keep their card details but lose the link to deleted collection entries. */
function unlinkListings(state: UserDataState): UserDataState {
  const ids = new Set(state.collection.map((c) => c.id));
  if (!state.sellingListEntries.some((e) => e.collectionEntryId && !ids.has(e.collectionEntryId))) return state;
  return {
    ...state,
    sellingListEntries: state.sellingListEntries.map((e) =>
      e.collectionEntryId && !ids.has(e.collectionEntryId) ? { ...e, collectionEntryId: null } : e,
    ),
  };
}

// ─── Folders ──────────────────────────────────────────────────────────────

export const MAX_FOLDERS = 50;

/** Case-insensitive duplicate check so "Binder" and "binder" can't coexist. */
export function folderNameTaken(state: UserDataState, name: string, exceptId?: string): boolean {
  const n = name.trim().toLowerCase();
  return state.folders.some((f) => f.id !== exceptId && f.name.toLowerCase() === n);
}

export function createFolder(state: UserDataState, ctx: Ctx, name: string): { state: UserDataState; folderId: string | null } {
  const trimmed = name.trim();
  if (!trimmed || folderNameTaken(state, trimmed) || state.folders.length >= MAX_FOLDERS) return { state, folderId: null };
  const folderId = ctx.newId();
  return { folderId, state: { ...state, folders: [...state.folders, { id: folderId, name: trimmed, createdAt: ctx.now }] } };
}

export function renameFolder(state: UserDataState, id: string, name: string): UserDataState {
  const trimmed = name.trim();
  if (!trimmed || folderNameTaken(state, trimmed, id)) return state;
  return { ...state, folders: state.folders.map((f) => (f.id === id ? { ...f, name: trimmed } : f)) };
}

/** Deleting a folder keeps its cards; they move back to "Unfiled". */
export function deleteFolder(state: UserDataState, id: string): UserDataState {
  return {
    ...state,
    folders: state.folders.filter((f) => f.id !== id),
    collection: state.collection.map((e) => (e.folderId === id ? { ...e, folderId: null } : e)),
  };
}

export function moveEntriesToFolder(state: UserDataState, ctx: Ctx, entryIds: string[], folderId: string | null): UserDataState {
  if (folderId && !state.folders.some((f) => f.id === folderId)) return state;
  const ids = new Set(entryIds);
  return {
    ...state,
    collection: state.collection.map((e) => (ids.has(e.id) ? { ...e, folderId, updatedAt: ctx.now } : e)),
  };
}

export function createPurchaseList(state: UserDataState, ctx: Ctx, name: string): { state: UserDataState; listId: string } {
  const listId = ctx.newId();
  return {
    listId,
    state: {
      ...state,
      purchaseLists: [...state.purchaseLists, { id: listId, name: name.trim(), createdAt: ctx.now, updatedAt: ctx.now }],
      activity: log(state, ctx, "list.create", null, `Created purchase list “${name.trim()}”`),
    },
  };
}

export function deletePurchaseList(state: UserDataState, listId: string): UserDataState {
  return {
    ...state,
    purchaseLists: state.purchaseLists.filter((l) => l.id !== listId),
    purchaseListEntries: state.purchaseListEntries.filter((e) => e.listId !== listId),
  };
}

/**
 * Adds a card to a list. The same variant + condition already on that list
 * is merged (quantities add up) rather than duplicated.
 */
export function addPurchaseListEntry(state: UserDataState, ctx: Ctx, listId: string, ref: CardRef, input: PurchaseEntryInput): UserDataState {
  const list = state.purchaseLists.find((l) => l.id === listId);
  if (!list) return state;
  const dup = state.purchaseListEntries.find(
    (e) => e.listId === listId && e.variantId === ref.variantId && e.condition === input.condition,
  );
  const entries: PurchaseListEntry[] = dup
    ? state.purchaseListEntries.map((e) =>
        e === dup ? { ...e, quantity: e.quantity + input.quantity, targetPriceMyr: input.targetPriceMyr ?? e.targetPriceMyr, priority: input.priority } : e,
      )
    : [
        ...state.purchaseListEntries,
        { id: ctx.newId(), listId, cardId: ref.cardId, variantId: ref.variantId, franchiseId: ref.franchiseId, createdAt: ctx.now, ...input },
      ];
  return {
    ...state,
    purchaseListEntries: entries,
    purchaseLists: state.purchaseLists.map((l) => (l.id === listId ? { ...l, updatedAt: ctx.now } : l)),
    activity: log(state, ctx, "list.add", ref.cardId, `Added ${input.quantity}× ${ref.cardName} to “${list.name}”`),
  };
}

export function renamePurchaseList(state: UserDataState, ctx: Ctx, listId: string, name: string): UserDataState {
  const trimmed = name.trim();
  if (!trimmed) return state;
  return {
    ...state,
    purchaseLists: state.purchaseLists.map((l) => (l.id === listId ? { ...l, name: trimmed, updatedAt: ctx.now } : l)),
  };
}

/**
 * Edit a wanted card. If the new condition matches another entry for the same
 * variant on the same list, the two are merged so the list stays unique.
 */
export function updatePurchaseListEntry(state: UserDataState, ctx: Ctx, entryId: string, input: PurchaseEntryInput): UserDataState {
  const entry = state.purchaseListEntries.find((e) => e.id === entryId);
  if (!entry) return state;
  const twin = state.purchaseListEntries.find(
    (e) => e.id !== entryId && e.listId === entry.listId && e.variantId === entry.variantId && e.condition === input.condition,
  );
  const entries = twin
    ? state.purchaseListEntries
        .filter((e) => e.id !== twin.id)
        .map((e) => (e.id === entryId ? { ...e, ...input, quantity: input.quantity + twin.quantity } : e))
    : state.purchaseListEntries.map((e) => (e.id === entryId ? { ...e, ...input } : e));
  return {
    ...state,
    purchaseListEntries: entries,
    purchaseLists: state.purchaseLists.map((l) => (l.id === entry.listId ? { ...l, updatedAt: ctx.now } : l)),
  };
}

export function removePurchaseListEntry(state: UserDataState, entryId: string): UserDataState {
  return { ...state, purchaseListEntries: state.purchaseListEntries.filter((e) => e.id !== entryId) };
}

export function addPriceAlert(state: UserDataState, ctx: Ctx, alert: Omit<PriceAlert, "id" | "createdAt">, cardName: string): UserDataState {
  return {
    ...state,
    alerts: [...state.alerts, { ...alert, id: ctx.newId(), createdAt: ctx.now }],
    activity: log(state, ctx, "alert.create", alert.cardId, `Alert: ${cardName} ${alert.direction} RM${alert.targetMyr}`),
  };
}

export function removePriceAlert(state: UserDataState, id: string): UserDataState {
  return { ...state, alerts: state.alerts.filter((a) => a.id !== id) };
}

export function setPreferences(state: UserDataState, patch: Partial<Preferences>): UserDataState {
  return { ...state, preferences: { ...state.preferences, ...patch } };
}

export function clearDemoData(state: UserDataState): UserDataState {
  return unlinkListings({ ...state, collection: state.collection.filter((e) => !e.isDemo) });
}

/** Defensive parse of persisted JSON; unknown or corrupt data falls back to empty. */
export function parsePersisted(raw: string | null): UserDataState {
  if (!raw) return EMPTY_STATE;
  try {
    const data = JSON.parse(raw) as Partial<UserDataState>;
    if (data.version !== 1) return EMPTY_STATE;
    return {
      ...EMPTY_STATE,
      ...data,
      preferences: { ...EMPTY_STATE.preferences, ...data.preferences },
    } as UserDataState;
  } catch {
    return EMPTY_STATE;
  }
}
