import type { ProcessedPhoto } from "./process";

/**
 * Listing photos stored on this device (IndexedDB). localStorage can't hold
 * binary data and is capped at ~5 MB, so photos live here and user data only
 * keeps their ids. When accounts arrive these are uploaded to Supabase
 * Storage during the guest-data migration.
 */

const DB_NAME = "tcg-my-photos";
const STORE = "photos";

export interface StoredPhoto {
  id: string;
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
  bytes: number;
  createdAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("Photo storage isn't available in this browser"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Couldn't open photo storage"));
  }).catch((err: unknown) => {
    dbPromise = null;
    throw err;
  });
  return dbPromise as Promise<IDBDatabase>;
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return db().then(
    (d) =>
      new Promise((resolve, reject) => {
        const tx = d.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req ? req.result : undefined);
        tx.onerror = () => reject(tx.error ?? new Error("Photo storage error"));
        tx.onabort = () => reject(tx.error ?? new Error("Photo storage is full"));
      }),
  );
}

let persistAsked = false;

export async function savePhoto(photo: ProcessedPhoto): Promise<string> {
  const id = crypto.randomUUID();
  const record: StoredPhoto = { id, ...photo, bytes: photo.full.size + photo.thumb.size, createdAt: Date.now() };
  await run("readwrite", (s) => s.put(record));
  if (!persistAsked) {
    // Ask the browser not to evict photos under storage pressure (best effort).
    persistAsked = true;
    void navigator.storage?.persist?.().catch(() => false);
  }
  return id;
}

export async function getPhoto(id: string): Promise<StoredPhoto | null> {
  return ((await run<StoredPhoto>("readonly", (s) => s.get(id))) as StoredPhoto | undefined) ?? null;
}

export async function deletePhotos(ids: Iterable<string>): Promise<void> {
  const list = [...ids];
  if (list.length === 0) return;
  list.forEach(revokeUrls);
  await run("readwrite", (s) => {
    list.forEach((id) => s.delete(id));
  });
}

export async function listPhotos(): Promise<Pick<StoredPhoto, "id" | "bytes" | "createdAt">[]> {
  const all = ((await run<StoredPhoto[]>("readonly", (s) => s.getAll())) as StoredPhoto[] | undefined) ?? [];
  return all.map(({ id, bytes, createdAt }) => ({ id, bytes, createdAt }));
}

/** Delete photos nothing references, after a grace period (covers open edit dialogs). */
export async function collectGarbage(referenced: Set<string>, graceMs = 24 * 60 * 60 * 1000): Promise<number> {
  const cutoff = Date.now() - graceMs;
  const orphans = (await listPhotos()).filter((p) => !referenced.has(p.id) && p.createdAt < cutoff).map((p) => p.id);
  await deletePhotos(orphans);
  return orphans.length;
}

// Object URLs are cached per photo so lists don't flicker; revoked on delete.
const urls = new Map<string, string>();

function revokeUrls(id: string) {
  for (const kind of ["thumb", "full"]) {
    const key = `${id}:${kind}`;
    const url = urls.get(key);
    if (url) URL.revokeObjectURL(url);
    urls.delete(key);
  }
}

export async function photoUrl(id: string, kind: "thumb" | "full"): Promise<string | null> {
  const key = `${id}:${kind}`;
  const cached = urls.get(key);
  if (cached) return cached;
  const photo = await getPhoto(id);
  if (!photo) return null;
  const url = URL.createObjectURL(kind === "thumb" ? photo.thumb : photo.full);
  urls.set(key, url);
  return url;
}

export function cachedPhotoUrl(id: string, kind: "thumb" | "full"): string | null {
  return urls.get(`${id}:${kind}`) ?? null;
}
