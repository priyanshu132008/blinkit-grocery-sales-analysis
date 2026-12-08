"use client";

import { Download, RotateCcw, MessageCircleQuestion, SlidersHorizontal } from "lucide-react";

import { Filters, BlinkitRow, exportCsv } from "@/lib/blinkit";

export type Option = { value: string; label: string };

const SELECTS: { key: keyof Filters; label: string; options: Option[] }[] = [
  { key: "otype", label: "Outlet Type", options: [] },
  { key: "tier", label: "City Tier", options: [] },
  { key: "size", label: "Outlet Size", options: [] },
  { key: "type", label: "Item Type", options: [] },
  { key: "fat", label: "Fat Content", options: [] },
  { key: "year", label: "Est. Year", options: [] },
];

export function downloadCsv(rows: BlinkitRow[]): void {
  const blob = new Blob([exportCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "blinkit-filtered-slice.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export const VIEW_TITLES: Record<string, string> = {
  "overview": "Overview & Trends",
  "products": "Products & Categories",
  "outlets": "Outlets & Geography",
  "drivers": "Drivers & Data Audit",
};

export function HeaderBar({
  view,
  filters,
  options,
  listingsShown,
  listingsTotal,
  onFilter,
  onReset,
  onExport,
  onAskAi,
}: {
  view: string;
  filters: Filters;
  options: Record<keyof Filters, Option[]>;
  listingsShown: number;
  listingsTotal: number;
  onFilter: (key: keyof Filters, value: string) => void;
  onReset: () => void;
  onExport: () => void;
  onAskAi: () => void;
}) {
  return (
    // ONE sticky container: title bar + counter/actions + filter bar. Solid bg + border-b
    // keep scrolled content from peeking between the bars.
    <div className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="flex flex-wrap items-center gap-3 px-4 pt-3 pb-2 sm:px-6">
        <h1 className="mr-auto text-lg font-bold tracking-tight">{VIEW_TITLES[view] ?? "Dashboard"}</h1>
        <span className="rounded-full bg-surfaceAlt px-2.5 py-1 text-xs text-muted">
          Showing {listingsShown.toLocaleString()} of {listingsTotal.toLocaleString()} listings
        </span>
        <button
          onClick={onExport}
          className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium hover:bg-surfaceAlt"
        >
          <Download size={14} /> Export CSV
        </button>
        <button
          onClick={onReset}
          className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium hover:bg-surfaceAlt"
        >
          <RotateCcw size={14} /> Reset Filters
        </button>
        <button
          onClick={onAskAi}
          className="flex items-center gap-1.5 rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-yellowSoft hover:opacity-90"
        >
          <MessageCircleQuestion size={14} /> Ask AI Analyst
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line/60 px-4 py-2 sm:px-6">
        <SlidersHorizontal size={14} className="text-muted" />
        {SELECTS.map((s) => (
          <label key={s.key} className="flex items-center gap-1.5 text-xs text-muted">
            {s.label}
            <select
              className="max-w-44 rounded-md border border-line bg-surface px-2 py-1 text-xs text-ink"
              value={filters[s.key]}
              onChange={(e) => onFilter(s.key, e.target.value)}
            >
              <option value="">All</option>
              {options[s.key].map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
}
