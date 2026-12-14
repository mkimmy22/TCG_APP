"use client";

import { useEffect, useMemo, useState } from "react";
import type { ConditionCode } from "@/types/catalog";
import type { ValuationsResponse } from "@/app/api/market/valuations/route";
import { valuationKey } from "./valuation";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: ValuationsResponse };

/** Fetch market summaries (and optional history) for the given variants. */
export function useValuations(
  items: { variantId: string; condition: ConditionCode }[] | null,
  historyDays = 0,
): State & { retry: () => void } {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  // Stable request key so re-renders with the same items don't refetch.
  const requestKey = useMemo(() => {
    if (!items) return null;
    const unique = [...new Map(items.map((i) => [valuationKey(i.variantId, i.condition), i])).values()];
    unique.sort((a, b) => valuationKey(a.variantId, a.condition).localeCompare(valuationKey(b.variantId, b.condition)));
    return JSON.stringify({ items: unique, historyDays });
  }, [items, historyDays]);

  useEffect(() => {
    if (requestKey === null) return;
    const controller = new AbortController();
    fetch("/api/market/valuations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: requestKey,
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        setState({ status: "ready", data: (await res.json()) as ValuationsResponse });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", message: err instanceof Error ? err.message : "Unknown error" });
      });
    return () => controller.abort();
  }, [requestKey, attempt]);

  return { ...state, retry: () => { setState({ status: "loading" }); setAttempt((a) => a + 1); } };
}
