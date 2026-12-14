/**
 * Card art for post images. Satori fetches <img> URLs itself and a single
 * failure aborts the whole render, so images are fetched up front with a
 * timeout and inlined as data URIs; failures fall back to a placeholder.
 *
 * Only URLs that came from our catalog are passed in (never user input).
 */

const TIMEOUT_MS = 4000;
const MAX_BYTES = 2_000_000;
const CACHE_LIMIT = 200;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/gif"]);

// Simple in-process cache; insertion order doubles as LRU order.
const cache = new Map<string, string | null>();

function remember(url: string, value: string | null): string | null {
  cache.delete(url);
  cache.set(url, value);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
  return value;
}

async function fetchDataUri(url: string): Promise<string | null> {
  if (!url.startsWith("https://")) return null;
  if (cache.has(url)) return remember(url, cache.get(url) ?? null);
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const type = res.headers.get("content-type")?.split(";")[0].trim() ?? "";
    if (!res.ok || !ALLOWED_TYPES.has(type)) return remember(url, null);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > MAX_BYTES) return remember(url, null);
    return remember(url, `data:${type};base64,${buf.toString("base64")}`);
  } catch {
    // Network error or timeout: don't cache, so a later export can retry.
    return null;
  }
}

/** Map of source URL → data URI (or null when unavailable). */
export async function loadImages(urls: (string | null)[]): Promise<Map<string, string | null>> {
  const unique = [...new Set(urls.filter((u): u is string => Boolean(u)))];
  const results = await Promise.all(unique.map(async (u) => [u, await fetchDataUri(u)] as const));
  return new Map(results);
}
