"use client";

import { useSyncExternalStore } from "react";
import type { UserDataState } from "@/types/user-data";
import { deletePhotos } from "@/lib/photos/store";
import { EMPTY_STATE, parsePersisted, type Ctx } from "./mutations";
import { referencedPhotoIds } from "./selling";

/**
 * Browser-persisted user data (localStorage), exposed as an external store.
 * Until accounts exist this is the system of record for collections and lists.
 * Swapping to a server API means replacing `load`/`persist` only.
 */

const STORAGE_KEY = "tcg-my:user-data";
export const THEME_KEY = "tcg-my:theme";

let state: UserDataState | null = null;
const listeners = new Set<() => void>();

function load(): UserDataState {
  try {
    return parsePersisted(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return EMPTY_STATE;
  }
}

function persist(next: UserDataState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked (private mode): keep working in memory.
  }
}

function getSnapshot(): UserDataState {
  state ??= load();
  return state;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      state = parsePersisted(e.newValue);
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function ctx(): Ctx {
  return { now: new Date().toISOString(), newId: () => crypto.randomUUID() };
}

/** Apply a pure mutation and persist the result. */
export function update(fn: (s: UserDataState) => UserDataState) {
  const prev = getSnapshot();
  const next = fn(prev);
  if (next === prev) return;
  state = next;
  persist(next);
  listeners.forEach((l) => l());
  if (prev.sellingListEntries !== next.sellingListEntries) {
    // Photos no longer referenced by any listing are deleted from the device.
    const still = referencedPhotoIds(next);
    const orphans = [...referencedPhotoIds(prev)].filter((id) => !still.has(id));
    if (orphans.length > 0) void deletePhotos(orphans).catch(() => undefined);
  }
}

/** User data, or null during server render / before hydration. */
export function useUserData(): UserDataState | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}
