import Form from "next/form";
import type { CardSearchQuery } from "@/types/card";

const inputClass =
  "h-11 w-full rounded-lg border border-border bg-surface px-3 text-base placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30";

export function CardSearchForm({ query }: { query: CardSearchQuery }) {
  return (
    <Form action="/search" className="flex flex-col gap-3" role="search">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Card name</span>
        <input
          name="name"
          type="search"
          defaultValue={query.name}
          placeholder="e.g. Charizard"
          autoComplete="off"
          className={inputClass}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Set</span>
          <input
            name="set"
            defaultValue={query.set}
            placeholder="Name or code"
            autoComplete="off"
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Number</span>
          <input
            name="number"
            defaultValue={query.number}
            placeholder="e.g. 4 or 4/102"
            autoComplete="off"
            className={inputClass}
          />
        </label>
      </div>
      <button
        type="submit"
        className="h-11 rounded-lg bg-accent px-4 font-semibold text-black hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-accent/50"
      >
        Search
      </button>
    </Form>
  );
}
