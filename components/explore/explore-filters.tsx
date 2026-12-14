"use client";

import Form from "next/form";
import { useRef, useState } from "react";
import type { CardSet, LanguageCode } from "@/types/catalog";
import type { CardSearchParams } from "@/lib/data/types";
import { SORT_OPTIONS } from "@/lib/data/types";
import { CONDITIONS, languageLabel } from "@/lib/catalog/reference";
import { SearchIcon } from "@/components/ui/icons";
import { buttonClass, inputClass, selectClass } from "@/components/ui/styles";

/**
 * Search + filters as one GET form so every state is a shareable URL and it
 * works without JavaScript. Selects auto-submit when JS is available.
 */
export function ExploreFilters({
  params,
  sets,
  rarities,
  languages,
}: {
  params: CardSearchParams;
  sets: CardSet[];
  rarities: string[];
  languages: LanguageCode[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const activeCount = [params.set, params.rarity, params.language, params.condition !== "NM", params.sort !== "relevance"].filter(Boolean).length;
  const [showFilters, setShowFilters] = useState(activeCount > 0);
  const submit = () => formRef.current?.requestSubmit();

  const select = (name: string, label: string, value: string | undefined, options: { value: string; label: string }[], allLabel?: string) => (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-medium text-muted">{label}</span>
      <select name={name} defaultValue={value ?? ""} onChange={submit} className={`${selectClass} h-10 text-sm`}>
        {allLabel && <option value="">{allLabel}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <Form ref={formRef} action="/explore" role="search" className="flex flex-col gap-3" key={JSON.stringify(params)}>
      {params.franchise && <input type="hidden" name="franchise" value={params.franchise} />}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <label htmlFor="explore-q" className="sr-only">
            Search cards
          </label>
          <input
            id="explore-q"
            name="q"
            type="search"
            defaultValue={params.q}
            placeholder="Card name, number or set — e.g. Charizard 199"
            autoComplete="off"
            enterKeyHint="search"
            className={`${inputClass} pl-10`}
          />
        </div>
        <button type="submit" className={buttonClass("primary")}>
          Search
        </button>
      </div>
      <button
        type="button"
        aria-expanded={showFilters}
        aria-controls="explore-filter-grid"
        onClick={() => setShowFilters((v) => !v)}
        className={`${buttonClass("secondary", "sm")} self-start sm:hidden`}
      >
        Filters & sort{activeCount > 0 ? ` (${activeCount})` : ""}
      </button>
      <div id="explore-filter-grid" className={`${showFilters ? "grid" : "hidden"} grid-cols-2 gap-2 sm:grid sm:grid-cols-3 lg:grid-cols-5`}>
        {select("set", "Set", params.set, sets.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })), "All sets")}
        {select("rarity", "Rarity", params.rarity, rarities.map((r) => ({ value: r, label: r })), "All rarities")}
        {select("lang", "Language", params.language, languages.map((l) => ({ value: l, label: languageLabel(l) })), "Any language")}
        {select("condition", "Price for condition", params.condition, CONDITIONS.map((c) => ({ value: c.code, label: `${c.code} · ${c.label}` })))}
        {select("sort", "Sort by", params.sort, SORT_OPTIONS.map((o) => ({ value: o.value, label: o.label })))}
      </div>
    </Form>
  );
}
