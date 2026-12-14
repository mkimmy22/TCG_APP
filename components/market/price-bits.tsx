import type { EstimateBasis, MarketSummary } from "@/types/market";
import { formatMyr, formatPct } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { ArrowDownIcon, ArrowUpIcon } from "@/components/ui/icons";

/** Percentage change with arrow + sign so it never relies on colour alone. */
export function ChangeIndicator({ pct, className = "" }: { pct: number | null; className?: string }) {
  if (pct === null) return <span className={`text-muted ${className}`}>—</span>;
  const flat = Math.abs(pct) < 0.05;
  const up = pct > 0;
  const tone = flat ? "text-muted" : up ? "text-gain" : "text-loss";
  return (
    <span className={`relative inline-flex items-center gap-0.5 tabular-nums ${tone} ${className}`}>
      {!flat && (up ? <ArrowUpIcon size={12} strokeWidth={2.5} /> : <ArrowDownIcon size={12} strokeWidth={2.5} />)}
      {formatPct(pct)}
      <span className="sr-only">{flat ? "unchanged" : up ? "up" : "down"} over 30 days</span>
    </span>
  );
}

const BASIS_SHORT: Record<EstimateBasis, string> = {
  "my-sold": "MY sold",
  "my-asking": "MY asking",
  "intl-reference": "Intl ref",
  none: "No data",
};

export function BasisBadge({ basis }: { basis: EstimateBasis }) {
  const tone = basis === "my-sold" ? "neutral" : basis === "none" ? "neutral" : "info";
  const title =
    basis === "intl-reference"
      ? "Converted from an international reference price. Not a Malaysian market price."
      : basis === "my-asking"
        ? "Based on Malaysian asking prices only (no recent sales)."
        : undefined;
  return (
    <Badge tone={tone} title={title}>
      {BASIS_SHORT[basis]}
    </Badge>
  );
}

export function SampleBadge() {
  return (
    <Badge tone="warn" title="Illustrative sample data. Not real market prices.">
      Sample
    </Badge>
  );
}

/** Compact price line for tiles and rows: "RM 980.00  ▲ 4.2%". */
export function PriceSummaryLine({ summary }: { summary: MarketSummary }) {
  if (summary.estimateMyr === null) return <p className="text-sm text-muted">No price data</p>;
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="font-semibold tabular-nums">{formatMyr(summary.estimateMyr, { compact: true })}</span>
      <ChangeIndicator pct={summary.changePct} className="text-xs" />
    </div>
  );
}
