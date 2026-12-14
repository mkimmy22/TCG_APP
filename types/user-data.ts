import type { ConditionCode, FranchiseId } from "./catalog";

/**
 * User-owned data. Stored in the browser for now (no accounts yet) but shaped
 * like the `collection_entries`, `purchase_lists`, … tables so it can move to
 * the database with a straight import once authentication lands.
 */

export interface CollectionFolder {
  id: string;
  name: string;
  createdAt: string;
}

export interface CollectionEntry {
  id: string;
  cardId: string;
  variantId: string;
  franchiseId: FranchiseId;
  quantity: number;
  condition: ConditionCode;
  /** Price paid per copy in MYR. */
  purchasePriceMyr: number | null;
  purchaseDate: string | null;
  folderId: string | null;
  forSale: boolean;
  forTrade: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
  /** Added by "Load demo collection"; cleared together. */
  isDemo?: boolean;
}

export type Priority = "high" | "medium" | "low";

export interface PurchaseList {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseListEntry {
  id: string;
  listId: string;
  cardId: string;
  variantId: string;
  franchiseId: FranchiseId;
  quantity: number;
  targetPriceMyr: number | null;
  condition: ConditionCode;
  priority: Priority;
  createdAt: string;
}

/** Mirrors the `listing_status` enum ("withdrawn" is a draft locally). */
export type SellingStatus = "draft" | "published" | "reserved" | "sold";

export interface SellingList {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * A card offered for sale. Created from a collection entry (copied card
 * fields so it survives edits to the collection) and shaped like
 * `marketplace_listings`. Photos live in IndexedDB and are referenced by id;
 * array order is display order and the first photo is the cover.
 */
export interface SellingListEntry {
  id: string;
  listId: string;
  collectionEntryId: string | null;
  cardId: string;
  variantId: string;
  franchiseId: FranchiseId;
  condition: ConditionCode;
  quantity: number;
  /** Per copy. Required before publishing. */
  askingPriceMyr: number | null;
  negotiable: boolean;
  description: string;
  photoIds: string[];
  status: SellingStatus;
  publishedAt: string | null;
  soldAt: string | null;
  /** Actual sale price per copy, recorded when marked sold. */
  soldPriceMyr: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PriceAlert {
  id: string;
  cardId: string;
  cardName: string;
  variantId: string;
  condition: ConditionCode;
  direction: "below" | "above";
  targetMyr: number;
  createdAt: string;
}

export type ActivityType =
  | "collection.add"
  | "collection.update"
  | "collection.remove"
  | "list.create"
  | "list.add"
  | "list.remove"
  | "alert.create"
  | "wts.add"
  | "wts.publish"
  | "wts.sold";

export interface ActivityEvent {
  id: string;
  type: ActivityType;
  at: string;
  cardId: string | null;
  message: string;
}

export interface Preferences {
  theme: "system" | "light" | "dark";
  contactHandle: string;
}

export interface UserDataState {
  version: 1;
  folders: CollectionFolder[];
  collection: CollectionEntry[];
  purchaseLists: PurchaseList[];
  purchaseListEntries: PurchaseListEntry[];
  sellingLists: SellingList[];
  sellingListEntries: SellingListEntry[];
  alerts: PriceAlert[];
  activity: ActivityEvent[];
  preferences: Preferences;
}
