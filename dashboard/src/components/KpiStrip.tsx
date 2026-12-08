"use client";

import { formatInr, formatLakh } from "@/lib/blinkit";
import { Kpis } from "@/lib/blinkit";

export function KpiStrip({ kpis, totalListings }: { kpis: Kpis; totalListings: number }) {
  const scoped = kpis.listings === totalListings;
  const cards = [
    { label: "Total Sales", value: scoped ? formatLakh(kpis.total) : `₹${formatInr(kpis.total)}` },
    { label: "Avg Sales / Listing", value: `₹${kpis.avg.toFixed(2)}` },
    { label: "Active Listings", value: kpis.listings.toLocaleString() },
    { label: "Unique SKUs", value: kpis.skus.toLocaleString() },
    { label: "Active Outlets", value: kpis.outlets.toLocaleString() },
    { label: "Avg Customer Rating", value: `${kpis.avgRating.toFixed(2)} ★` },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 px-4 pt-4 sm:grid-cols-3 sm:px-6 xl:grid-cols-6">
      {cards.map((c) => (
        <div key={c.label} className="rounded-xl border border-line bg-surface p-3 shadow-sm">
          <div className="text-[10.5px] uppercase tracking-wide text-muted">{c.label}</div>
          <div className="mt-1 text-base font-semibold tabular-nums">{c.value}</div>
        </div>
      ))}
    </div>
  );
}
