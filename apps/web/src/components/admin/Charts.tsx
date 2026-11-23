"use client";

import { useState } from "react";
import { CHART } from "@/lib/chart-colors";
import { kes } from "@/lib/format";

/**
 * Dashboard charts. Single-series, so one validated hue (CHART, checked with the dataviz
 * palette validator: lightness, chroma and contrast all pass on white). Values and labels use
 * text colours, never the bar colour. Every bar has a hover/focus tooltip and a table view.
 */

export type MonthPoint = { month: string; label: string; sales: number; orders: number };

export function SalesColumns({ data }: { data: MonthPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 220, padL = 52, padB = 26, padT = 12;
  const max = Math.max(1, ...data.map((d) => d.sales));
  const nice = niceMax(max);
  const slot = (W - padL) / data.length;
  const bar = Math.min(24, slot * 0.6);
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / nice);
  const ticks = [0, nice / 2, nice];

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Sales by month, last 12 months">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="#ece8e1" strokeWidth={1} />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="#6f756e">{short(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = padL + i * slot + (slot - bar) / 2;
          const top = y(d.sales);
          const h = Math.max(0, H - padB - top);
          return (
            <g key={d.month}>
              {h > 0 && (
                <path d={roundedTop(x, top, bar, h, Math.min(4, h))} fill={CHART} opacity={hover === null || hover === i ? 1 : 0.45} />
              )}
              <text x={x + bar / 2} y={H - 8} textAnchor="middle" fontSize={11} fill="#6f756e">{d.label}</text>
              {/* hit target: the whole slot, bigger than the bar */}
              <rect x={padL + i * slot} y={padT} width={slot} height={H - padT - padB} fill="transparent" tabIndex={0}
                aria-label={`${d.label}: ${kes(d.sales)}, ${d.orders} orders`}
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
            </g>
          );
        })}
        <line x1={padL} x2={W} y1={H - padB} y2={H - padB} stroke="#d9d4cb" strokeWidth={1} />
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-0 rounded-xl bg-ink px-3 py-2 text-xs text-ivory shadow-lg"
          style={{ left: `${((padL + hover * slot + slot / 2) / W) * 100}%`, transform: "translateX(-50%)" }}>
          <p className="font-semibold">{data[hover].label}</p>
          <p>{kes(data[hover].sales)} · {data[hover].orders} orders</p>
        </div>
      )}
      <details className="mt-2 text-xs text-stone">
        <summary className="cursor-pointer">Show as table</summary>
        <table className="mt-2 w-full">
          <thead><tr className="text-left"><th className="py-1">Month</th><th>Sales</th><th>Orders</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d.month}><td className="py-0.5">{d.month}</td><td>{kes(d.sales)}</td><td>{d.orders}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}

export function CategoryBars({ data }: { data: { name: string; revenue: number; units: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.revenue));
  return (
    <ul className="space-y-3">
      {data.map((d, i) => (
        <li key={d.name} className="relative" tabIndex={0}
          onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}>
          <div className="mb-1 flex justify-between text-sm">
            <span>{d.name}</span>
            <span className="font-semibold tabular-nums">{kes(d.revenue)}</span>
          </div>
          <div className="h-3">
            <div className="h-3 rounded-r-[4px]" style={{ width: `${Math.max(2, (d.revenue / max) * 100)}%`, background: CHART, opacity: hover === null || hover === i ? 1 : 0.45 }} />
          </div>
          {hover === i && (
            <div className="pointer-events-none absolute right-0 -top-8 z-10 rounded-xl bg-ink px-3 py-1.5 text-xs text-ivory shadow-lg">
              {d.units} units sold
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export type Meter = { label: string; value: number; display: string; group?: string; tip?: string; strong?: boolean };

/**
 * Horizontal bars for scores and shares (Model Health). value is 0..max; display is the text shown.
 * With `groups`, each bar takes its group's colour and a legend names them (never colour alone:
 * the tooltip and the table say the group too). Values are ink, never the bar colour.
 */
export function MeterBars({ data, max = 1, title, groups, unit = "" }: {
  data: Meter[];
  max?: number;
  title: string;
  groups?: { name: string; color: string }[];
  unit?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const colour = (g?: string) => groups?.find((x) => x.name === g)?.color ?? CHART;
  return (
    <figure aria-label={title}>
      {groups && groups.length > 1 && (
        <ul className="mb-3 flex flex-wrap gap-4 text-xs text-stone" aria-label="Legend">
          {groups.map((g) => (
            <li key={g.name} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: g.color }} /> {g.name}
            </li>
          ))}
        </ul>
      )}
      <ul className="space-y-2.5">
        {data.map((d, i) => (
          <li key={d.label} className="relative" tabIndex={0}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}>
            <div className="mb-1 flex justify-between gap-3 text-sm">
              <span className={d.strong ? "font-semibold" : ""}>{d.label}</span>
              <span className="font-semibold tabular-nums">{d.display}</span>
            </div>
            <div className="h-2.5 rounded-r-[4px] bg-[#f1eee8]">
              <div className="h-2.5 rounded-r-[4px]" style={{
                width: `${Math.max(1, Math.min(100, (d.value / max) * 100))}%`,
                background: colour(d.group),
                opacity: hover === null || hover === i ? 1 : 0.45,
              }} />
            </div>
            {hover === i && (d.tip || d.group) && (
              <div className="pointer-events-none absolute right-0 -top-8 z-10 rounded-xl bg-ink px-3 py-1.5 text-xs text-ivory shadow-lg">
                {[d.group, d.tip].filter(Boolean).join(" · ")}
              </div>
            )}
          </li>
        ))}
      </ul>
      <details className="mt-3 text-xs text-stone">
        <summary className="cursor-pointer">Show as table</summary>
        <table className="mt-2 w-full">
          <tbody>
            {data.map((d) => (
              <tr key={d.label}><td className="py-0.5 pr-3">{d.label}</td><td className="pr-3 tabular-nums">{d.display}{unit}</td><td>{d.group ?? ""}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** A bar path with 4px rounded corners at the top (the data end) and square at the baseline. */
function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

function niceMax(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

function short(v: number) {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v % 1_000_000 ? 1 : 0)}M`;
  if (v >= 1000) return `${Math.round(v / 1000)}k`;
  return String(Math.round(v));
}
