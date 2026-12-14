/**
 * Photo rules shared by the picker and (later) the upload API. Pure, so
 * they're unit-tested and can be re-checked server-side when photos move to
 * Supabase Storage.
 */

export const PHOTO_LIMITS = {
  /** Reject anything bigger before decoding (phones produce 3–12 MB). */
  maxInputBytes: 25 * 1024 * 1024,
  /** Long edge of the stored photo: enough to judge corners and surface. */
  fullEdge: 2048,
  fullQuality: 0.85,
  /** Long edge of list thumbnails. */
  thumbEdge: 480,
  thumbQuality: 0.8,
  /** Refuse tiny images that can't show condition. */
  minEdge: 400,
} as const;

/** Formats we try to decode. HEIC decodes in Safari only; others get a clear message. */
export const ACCEPT_ATTR = "image/jpeg,image/png,image/webp,image/heic,image/heif";

export function fitWithin(width: number, height: number, maxEdge: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Cheap checks before decoding. Returns an error message or null. */
export function checkPhotoFile(file: { name: string; type: string; size: number }): string | null {
  const looksLikeImage = file.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
  if (!looksLikeImage) return `“${file.name}” isn't a photo`;
  if (file.size === 0) return `“${file.name}” is empty`;
  if (file.size > PHOTO_LIMITS.maxInputBytes) return `“${file.name}” is over 25 MB`;
  return null;
}

export function checkDimensions(width: number, height: number): string | null {
  if (Math.max(width, height) < PHOTO_LIMITS.minEdge) return "Photo is too small to show the card's condition";
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
