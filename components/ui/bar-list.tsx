/**
 * Labelled horizontal bars for a single measure across categories. One ink
 * colour (identity comes from the label, not the colour); values are always
 * printed, so the bars are decorative and hidden from screen readers.
 */
export interface BarRow {
  key: string;
  label: React.ReactNode;
  value: number;
  /** Text shown at the end of the row, e.g. "RM 1,200 · 4 cards". */
  display: React.ReactNode;
}

export function BarList({ rows, emptyText = "No data" }: { rows: BarRow[]; emptyText?: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="text-sm text-muted">{emptyText}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.key} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{r.label}</span>
            <span className="shrink-0 text-right text-fg-2 tabular-nums">{r.display}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
            <div
              className="h-full rounded-full bg-[var(--chart-line)]"
              style={{ width: `${max > 0 ? Math.max(2, (r.value / max) * 100) : 0}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
