"use client";

import { useState } from "react";

import { Dashboard, formatInr, formatLakh, Segment } from "@/lib/blinkit";

import {
  EstablishmentArea,
  FatByTier,
  FatDonut,
  ItemTypeBars,
  OutletTypeMetrics,
  SizeDonut,
  TierBars,
} from "./charts";

/* Executive Overview (default view): 2x2 KPI grid + establishment area chart on top,
   three-column visual matrix below. Every figure is computed from the active slice. */
export function OverviewView({ d }: { d: Dashboard }) {
  const [includeNonEdible, setIncludeNonEdible] = useState(true);
  const [showOutlets, setShowOutlets] = useState(false);

  const kpis = [
    {
      label: "Total Sales",
      value: formatLakh(d.kpis.total),
      sub: `₹${formatInr(d.kpis.total)}`,
      accent: true,
    },
    { label: "Avg Sales", value: `₹${d.kpis.avg.toFixed(2)}`, sub: "per listing" },
    {
      label: "No. of Items",
      value: d.kpis.listings.toLocaleString(),
      sub: `${d.kpis.skus.toLocaleString()} unique SKUs`,
    },
    {
      label: "Avg Rating",
      value: `${d.kpis.avgRating.toFixed(2)} ★`,
      sub: `across ${d.kpis.outlets} outlets`,
    },
  ];

  const fatCap = "Non-Edible rows stay in the underlying totals; the toggle only widens the donut slice set.";

  return (
    <div className="space-y-4 p-4 pb-10 sm:p-6">
      {/* Top section: KPI grid (left) + establishment trend (right) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="grid grid-cols-2 grid-rows-2 gap-3">
          {kpis.map((k) => (
            <div
              key={k.label}
              className={`card p-4 ${
                k.accent ? "border-line bg-gradient-to-br from-yellowSoft/70 via-white to-white" : ""
              }`}
            >
              <div className="text-[10.5px] font-semibold uppercase tracking-wide text-muted">{k.label}</div>
              <div className="mt-1.5 text-2xl font-bold tabular-nums leading-none">{k.value}</div>
              <div className="mt-1.5 text-[11px] text-muted">{k.sub}</div>
            </div>
          ))}
        </div>
        <div className="card">
          <h3 className="text-[11px] font-bold uppercase tracking-wide">Outlet Establishment</h3>
          <p className="mb-1 text-[11px] text-muted">
            Total sales by establishment cohort (2011&ndash;2022), computed live from the slice.
          </p>
          <EstablishmentArea d={d} />
        </div>
      </div>

      {/* Bottom section: 3-column executive visual matrix */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Column 1: fat content */}
        <div className="space-y-4">
          <div className="card">
            <h3 className="text-[11px] font-bold uppercase tracking-wide">Fat Content</h3>
            <FatDonut d={d} edibleOnly={!includeNonEdible} />
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-muted">{fatCap}</span>
              <button
                onClick={() => setIncludeNonEdible((v) => !v)}
                className="rounded-full border border-line px-2.5 py-1 text-[11px] font-medium hover:bg-surfaceAlt"
              >
                {includeNonEdible ? "Exclude" : "Include"} Non-Edible
              </button>
            </div>
          </div>
          <div className="card">
            <h3 className="text-[11px] font-bold uppercase tracking-wide">Fat by Outlet Tier</h3>
            <p className="mb-1 text-[11px] text-muted">Low Fat vs Regular across Tier 3 / Tier 2 / Tier 1.</p>
            <FatByTier d={d} />
          </div>
        </div>

        {/* Column 2: all 16 item categories */}
        <div className="card">
          <h3 className="text-[11px] font-bold uppercase tracking-wide">Item Type</h3>
          <p className="mb-1 text-[11px] text-muted">
            All 16 categories, sorted by total sales. Leader: {d.byType[0]?.key} (
            {formatLakh(d.byType[0]?.total ?? 0)}).
          </p>
          <ItemTypeBars d={d} />
        </div>

        {/* Column 3: outlet size, location, type + leaderboard */}
        <div className="space-y-4">
          <div className="card">
            <h3 className="text-[11px] font-bold uppercase tracking-wide">Outlet Size &amp; Location</h3>
            <SizeDonut d={d} />
            <hr className="my-2 border-line" />
            <TierBars d={d} />
          </div>
          <div className="card">
            <h3 className="text-[11px] font-bold uppercase tracking-wide">Outlet Type</h3>
            <OutletTypeMetrics d={d} />
            <button
              onClick={() => setShowOutlets((v) => !v)}
              className="mt-3 w-full rounded-lg border border-line px-2.5 py-1.5 text-[11px] font-medium hover:bg-surfaceAlt"
            >
              {showOutlets ? "Hide" : "Show"} All 10 Outlets Leaderboard
            </button>
            {showOutlets && (
              <div className="mt-2">
                <SegmentTable title="All 10 outlet stores (grouped by Outlet Identifier)" rows={d.byOutlet} firstCol="Outlet" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SegmentTable({
  title,
  rows,
  firstCol,
}: {
  title: string;
  rows: Segment[];
  firstCol: string;
}) {
  return (
    <div className="overflow-x-auto">
      <h4 className="mb-1 text-xs font-semibold">{title}</h4>
      <table className="w-full min-w-[600px] text-left text-xs">
        <thead>
          <tr className="border-b border-line text-muted">
            <th className="py-1.5 pr-3 font-medium">{firstCol}</th>
            <th className="py-1.5 pr-3 font-medium">Listings</th>
            <th className="py-1.5 pr-3 font-medium">Unique SKUs</th>
            <th className="py-1.5 pr-3 font-medium">Total sales</th>
            <th className="py-1.5 pr-3 font-medium">Avg / listing</th>
            <th className="py-1.5 font-medium">Avg rating</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.key} className="border-b border-line/50">
              <td className="py-1.5 pr-3 font-medium">{s.key}</td>
              <td className="py-1.5 pr-3 tabular-nums">{s.listings.toLocaleString()}</td>
              <td className="py-1.5 pr-3 tabular-nums">{s.skus.toLocaleString()}</td>
              <td className="py-1.5 pr-3 tabular-nums">{formatLakh(s.total)}</td>
              <td className="py-1.5 pr-3 tabular-nums">{`₹${s.avg.toFixed(2)}`}</td>
              <td className="py-1.5 tabular-nums">{s.rating.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
