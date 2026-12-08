"use client";

import { Download, MessageCircleQuestion, SlidersHorizontal } from "lucide-react";

import { BlinkitRow, exportCsv } from "@/lib/blinkit";

export type Option = { value: string; label: string };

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
  "overview": "Executive Command Center",
  "deep": "Deep Objectives & Audit",
};

export function HeaderBar({
  view,
  filters,
  listingsShown,
  listingsTotal,
  onExport,
  onAskAi,
}: {
  view: string;
  filters: { otype: string; tier: string; size: string; type: string; fat: string; year: string };
  listingsShown: number;
  listingsTotal: number;
  onExport: () => void;
  onAskAi: () => void;
}) {
  const scoped = [
    filters.otype && `Type: ${filters.otype}`,
    filters.tier && `Tier: ${filters.tier}`,
    filters.size && `Size: ${filters.size}`,
    filters.type && `Category: ${filters.type}`,
    filters.fat && `Fat: ${filters.fat}`,
    filters.year && `Year: ${filters.year}`,
  ].filter(Boolean) as string[];

  return (
    <div className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <h1 className="mr-auto text-lg font-bold tracking-tight">{VIEW_TITLES[view] ?? "Dashboard"}</h1>
        <span className="flex items-center gap-1.5 rounded-full bg-surfaceAlt px-2.5 py-1 text-xs text-muted">
          <SlidersHorizontal size={12} />
          {scoped.length ? scoped.join(" • ") : "All filters: All"}
        </span>
        <span className="rounded-full bg-surfaceAlt px-2.5 py-1 text-xs text-muted">
          {listingsShown.toLocaleString()} / {listingsTotal.toLocaleString()} listings
        </span>
        <button
          onClick={onExport}
          className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium hover:bg-surfaceAlt"
        >
          <Download size={14} /> Export CSV
        </button>
        <button
          onClick={onAskAi}
          className="flex items-center gap-1.5 rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-white hover:opacity-90"
        >
          <MessageCircleQuestion size={14} className="text-yellow" /> Ask AI Analyst
        </button>
      </div>
    </div>
  );
}
