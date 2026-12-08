"use client";

import { AlertCircle } from "lucide-react";

import { Dashboard, formatLakh, Segment } from "@/lib/blinkit";

import { CohortChart, RatingDistChart, SuperCategoryCards } from "./charts";

export function OverviewView({ d }: { d: Dashboard }) {
  const top = d.byType[0];
  const niche = d.byType.filter((s) => s.avg >= 145).sort((a, b) => b.avg - a.avg)[0];
  const low = d.byOutlet?.length ? d.byOutlet[d.byOutlet.length - 1] : null;
  return (
    <div className="space-y-4 p-4 pb-10 sm:p-6">
      <div className="rounded-xl border border-line bg-surfaceAlt p-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <AlertCircle size={16} className="text-green" /> Executive Insights
        </div>
        <p className="mt-1.5 text-sm text-muted">
          Total sales {formatLakh(d.kpis.total)} across {d.kpis.listings.toLocaleString()} listings and{" "}
          {d.kpis.outlets} outlets. {top?.key} leads revenue at {formatLakh(top?.total ?? 0)}
          {niche ? `; ${niche.key} has the fastest velocity at ₹${niche.avg.toFixed(2)} per listing.` : "."}{" "}
          {low ? `Format breadth (not per-item velocity) separates formats — ${low.key} at ${formatLakh(low.total)} trails every supermarket.` : ""}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <CohortChart d={d} />
        <RatingDistChart d={d} />
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">Super-category breakdown (SKU prefix FD / NC / DR)</h3>
        <SuperCategoryCards d={d} />
      </div>

      <SegmentTable title="Establishment-year cohorts" rows={d.byYear} firstCol="Establishment year" />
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
    <div className="card overflow-x-auto">
      <h3 className="mb-1 text-sm font-semibold">{title}</h3>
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
