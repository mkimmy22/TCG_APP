/**
 * Seller photos sent with a post-image request. Guest photos live only on
 * the seller's device, so the browser sends small JPEG thumbnails as data
 * URIs. The server accepts nothing else: JPEG only (checked by magic bytes,
 * not just the declared type), size-capped, count-capped.
 */

export const MAX_INLINE_PHOTOS = 16;
/** Thumbnails are ~30–80 KB; leave headroom but refuse full-size photos. */
export const MAX_INLINE_PHOTO_BYTES = 300 * 1024;
export const MAX_POST_BODY_BYTES = 6 * 1024 * 1024;

const PREFIX = "data:image/jpeg;base64,";

/** Returns the data URI if it's an acceptable JPEG, else null. */
export function validateInlinePhoto(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith(PREFIX)) return null;
  const b64 = value.slice(PREFIX.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null;
  const bytes = Math.floor((b64.length * 3) / 4);
  if (bytes < 100 || bytes > MAX_INLINE_PHOTO_BYTES) return null;
  const head = atob(b64.slice(0, 8));
  if (head.charCodeAt(0) !== 0xff || head.charCodeAt(1) !== 0xd8 || head.charCodeAt(2) !== 0xff) return null;
  return value;
}

/**
 * Parse `{ [requestItemIndex]: dataUri }`. Invalid photos are dropped (the
 * card falls back to catalog art) rather than failing the whole render.
 */
export function parseInlinePhotos(value: unknown, itemCount: number): Map<number, string> {
  const out = new Map<number, string>();
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (out.size >= MAX_INLINE_PHOTOS) break;
    const index = Number(k);
    if (!Number.isInteger(index) || index < 0 || index >= itemCount) continue;
    const ok = validateInlinePhoto(v);
    if (ok) out.set(index, ok);
  }
  return out;
}
