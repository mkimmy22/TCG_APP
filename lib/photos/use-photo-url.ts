"use client";

import { useEffect, useState } from "react";
import { cachedPhotoUrl, photoUrl } from "./store";

/** Object URL for a stored photo; undefined while loading, null if missing. */
export function usePhotoUrl(id: string | null, kind: "thumb" | "full" = "thumb"): string | null | undefined {
  const [loaded, setLoaded] = useState<{ key: string; url: string | null } | null>(null);
  const key = id ? `${id}:${kind}` : null;
  useEffect(() => {
    if (!id || cachedPhotoUrl(id, kind)) return;
    let cancelled = false;
    photoUrl(id, kind)
      .catch(() => null)
      .then((url) => {
        if (!cancelled) setLoaded({ key: `${id}:${kind}`, url });
      });
    return () => {
      cancelled = true;
    };
  }, [id, kind]);
  if (!id) return null;
  const cached = cachedPhotoUrl(id, kind);
  if (cached) return cached;
  return loaded?.key === key ? loaded.url : undefined;
}
