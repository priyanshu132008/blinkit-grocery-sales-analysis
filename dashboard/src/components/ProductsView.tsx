"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown, Search } from "lucide-react";

import { Dashboard, SkuRow, formatLakh } from "@/lib/blinkit";

import { SegmentTable } from "./OverviewView";
import { CategorySalesChart, FatStrictChart } from "./charts";

type SortKey = "total" | "avg" | "coverage" | "item" | "rating";
const SORTS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: "total", label: "Total sales", numeric: true },
  { key: "avg", label: "Avg sales", numeric: true },
  { key: "coverage", label: "Outlets", numeric: true },
  { key: "rating", label: "Rating", numeric: true },
  { key: "item", label: "SKU", numeric: false },
];

export function ProductsView({ d }: { d: Dashboard }) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("total");

  const skus = useMemo(() => {
    const q = query.trim().toUpperCase();
    const filtered = q ? d.skus.filter((s) => s.item.includes(q) || s.type.toUpperCase().includes(q)) : d.skus;
    const key = sortKey;
    return [...filtered].sort((a, b) => {
      const va = a[key] as string | number;
      const vb = b[key] as string | number;
      if (typeof va === "number" && typeof vb === "number") return vb - va;
      return String(va).localeCompare(String(vb));
    });
  }, [d.skus, query, sortKey]);

  const shown = skus.slice(0, 40);

  return (
    <div className="space-y-4 p-4 pb-10 sm:p-6">
      <CategorySalesChart d={d} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <FatStrictChart d={d} />
        <div className="space-y-3">
          {d.byFatStrict.map((s) => {
            const share = d.byFatStrict.reduce((acc, x) => acc + x.total, 0);
            return (
              <div key={s.key} className="card">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold">{s.key}</span>
                  <span className="text-xs text-muted">{((s.total / share) * 100).toFixed(1)}% of slice</span>
                </div>
                <div className="mt-1 text-lg font-semibold tabular-nums">{formatLakh(s.total)}</div>
                <div className="text-xs text-muted">
                  {s.listings.toLocaleString()} listings &bull; avg {`₹${s.avg.toFixed(2)}`} &bull; rating{" "}
                  {s.rating.toFixed(2)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card overflow-x-auto">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h3 className="mr-auto text-sm font-semibold">SKU Leaderboard ({skus.length.toLocaleString()} SKUs in slice)</h3>
          <label className="flex items-center gap-1.5 rounded-lg border border-line px-2 py-1 text-xs">
            <Search size={13} className="text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search SKU or category"
              className="w-44 bg-transparent outline-none"
            />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-muted">
            <ArrowUpDown size={13} /> Sort
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="rounded-md border border-line bg-surface px-2 py-1 text-xs text-ink"
            >
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <SkuTable rows={shown} />
        <p className="mt-2 text-[11px] text-muted">
          Top {shown.length.toLocaleString()} shown of {skus.length.toLocaleString()} — refine with search or sort.
        </p>
      </div>

      <SegmentTable title="Category summary (all 16 Item Types in slice)" rows={d.byType} firstCol="Item Type" />
    </div>
  );
}

function SkuTable({ rows }: { rows: SkuRow[] }) {
  return (
    <table className="w-full min-w-[620px] text-left text-xs">
      <thead>
        <tr className="border-b border-line text-muted">
          <th className="py-1.5 pr-3 font-medium">SKU</th>
          <th className="py-1.5 pr-3 font-medium">Item Type</th>
          <th className="py-1.5 pr-3 font-medium">Segment</th>
          <th className="py-1.5 pr-3 font-medium">Outlets</th>
          <th className="py-1.5 pr-3 font-medium">Total sales</th>
          <th className="py-1.5 pr-3 font-medium">Avg sales</th>
          <th className="py-1.5 font-medium">Rating</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s) => (
          <tr key={s.item} className="border-b border-line/50">
            <td className="py-1.5 pr-3 font-medium">{s.item}</td>
            <td className="py-1.5 pr-3">{s.type}</td>
            <td className="py-1.5 pr-3">{s.strict}</td>
            <td className="py-1.5 pr-3 tabular-nums">{s.coverage}</td>
            <td className="py-1.5 pr-3 tabular-nums">{`₹${s.total.toFixed(2)}`}</td>
            <td className="py-1.5 pr-3 tabular-nums">{`₹${s.avg.toFixed(2)}`}</td>
            <td className="py-1.5 tabular-nums">{s.rating.toFixed(2)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
