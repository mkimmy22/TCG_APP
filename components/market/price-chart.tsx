"use client";

import { useId, useMemo, useState } from "react";
import type { PricePoint } from "@/types/market";
import { formatDate, formatMyr } from "@/lib/format";

const RANGES = [
  { days: 30, label: "1M" },
  { days: 90, label: "3M" },
  { days: 180, label: "6M" },
] as const;

const W = 640;
const H = 220;
const PAD = { top: 12, right: 8, bottom: 24, left: 8 };

/**
 * Single-series price line with range toggle, crosshair tooltip and keyboard
 * support. Hand-rolled SVG: one series doesn't justify a chart dependency.
 */
export function PriceChart({
  points,
  label,
  defaultDays = 90,
}: {
  points: PricePoint[];
  /** What the line represents, e.g. "Malaysian sold prices (30-day median)". */
  label: string;
  defaultDays?: 30 | 90 | 180;
}) {
  const [days, setDays] = useState<number>(defaultDays);
  const [hover, setHover] = useState<number | null>(null);
  const titleId = useId();

  const visible = useMemo(() => points.slice(-days), [points, days]);

  const geo = useMemo(() => {
    if (visible.length < 2) return null;
    const values = visible.map((p) => p.valueMyr);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || max * 0.1 || 1;
    const lo = min - span * 0.12;
    const hi = max + span * 0.12;
    const x = (i: number) => PAD.left + (i / (visible.length - 1)) * (W - PAD.left - PAD.right);
    const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);
    const line = visible.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.valueMyr).toFixed(1)}`).join("");
    const area = `${line}L${x(visible.length - 1).toFixed(1)},${H - PAD.bottom}L${x(0).toFixed(1)},${H - PAD.bottom}Z`;
    return { x, y, line, area, min, max };
  }, [visible]);

  const first = visible[0];
  const last = visible[visible.length - 1];
  const active = hover !== null ? visible[hover] : null;

  function pick(clientX: number, rect: DOMRect) {
    const rel = ((clientX - rect.left) / rect.width) * W;
    const i = Math.round(((rel - PAD.left) / (W - PAD.left - PAD.right)) * (visible.length - 1));
    setHover(Math.max(0, Math.min(visible.length - 1, i)));
  }

  return (
    <figure className="flex flex-col gap-3" aria-labelledby={titleId}>
      <div className="flex items-start justify-between gap-3">
        <figcaption id={titleId} className="text-xs text-muted">
          {label}
        </figcaption>
        <div role="group" aria-label="Time range" className="flex shrink-0 rounded-lg bg-surface-2 p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.days}
              type="button"
              aria-pressed={days === r.days}
              onClick={() => { setDays(r.days); setHover(null); }}
              className="h-8 min-w-11 rounded-md px-2 text-xs font-semibold text-muted aria-pressed:bg-surface aria-pressed:text-fg aria-pressed:shadow-raised"
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {!geo || !first || !last ? (
        <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-line-strong text-sm text-muted">
          Not enough price history for this range.
        </div>
      ) : (
        <div className="relative">
          <div className="pointer-events-none absolute top-0 left-0 z-10 min-h-10 text-sm" aria-live="polite">
            {active && (
              <div className="rounded-md border border-line bg-surface px-2 py-1 shadow-raised">
                <span className="font-semibold tabular-nums">{formatMyr(active.valueMyr)}</span>
                <span className="ml-2 text-xs text-muted">{formatDate(active.date)}</span>
              </div>
            )}
          </div>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full touch-pan-y select-none"
            role="img"
            aria-label={`Price from ${formatMyr(first.valueMyr)} on ${formatDate(first.date)} to ${formatMyr(last.valueMyr)} on ${formatDate(last.date)}`}
            tabIndex={0}
            onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
            onPointerDown={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
            onPointerLeave={() => setHover(null)}
            onBlur={() => setHover(null)}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? visible.length) - 1));
              if (e.key === "ArrowRight") setHover((h) => Math.min(visible.length - 1, (h ?? -1) + 1));
            }}
          >
            {[0.25, 0.5, 0.75].map((f) => (
              <line
                key={f}
                x1={PAD.left}
                x2={W - PAD.right}
                y1={PAD.top + f * (H - PAD.top - PAD.bottom)}
                y2={PAD.top + f * (H - PAD.top - PAD.bottom)}
                stroke="var(--line)"
                strokeDasharray="2 4"
              />
            ))}
            <path d={geo.area} fill="var(--chart-fill)" />
            <path d={geo.line} fill="none" stroke="var(--chart-line)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            {hover !== null && active && (
              <>
                <line x1={geo.x(hover)} x2={geo.x(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--muted)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                <circle cx={geo.x(hover)} cy={geo.y(active.valueMyr)} r={5} fill="var(--chart-line)" stroke="var(--surface)" strokeWidth={2} />
              </>
            )}
            <text x={PAD.left} y={H - 6} className="fill-muted text-[11px]">
              {formatDate(first.date)}
            </text>
            <text x={W - PAD.right} y={H - 6} textAnchor="end" className="fill-muted text-[11px]">
              {formatDate(last.date)}
            </text>
          </svg>
          <dl className="mt-1 flex gap-4 text-xs text-muted">
            <div>
              <dt className="inline">Low </dt>
              <dd className="inline font-medium text-fg-2 tabular-nums">{formatMyr(geo.min)}</dd>
            </div>
            <div>
              <dt className="inline">High </dt>
              <dd className="inline font-medium text-fg-2 tabular-nums">{formatMyr(geo.max)}</dd>
            </div>
          </dl>
        </div>
      )}
    </figure>
  );
}
