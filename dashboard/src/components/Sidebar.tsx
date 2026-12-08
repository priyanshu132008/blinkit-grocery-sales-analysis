"use client";

import { Building2, MapPin, MessageCircleQuestion, RotateCcw, ShoppingCart, Store, X } from "lucide-react";

import { Filters } from "@/lib/blinkit";
import { BlinkitLogo } from "./BlinkitLogo";

export type ViewId = "overview" | "deep";

const VIEWS: { id: ViewId; label: string; icon: React.ReactNode }[] = [
  { id: "overview", label: "Executive Overview", icon: <Store size={18} /> },
  { id: "deep", label: "Deep Objectives & Audit", icon: <Building2 size={18} /> },
];

const SELECTS: { key: keyof Filters; label: string; icon: React.ReactNode }[] = [
  { key: "size", label: "Outlet Size", icon: <Building2 size={12} /> },
  { key: "tier", label: "Outlet Location", icon: <MapPin size={12} /> },
  { key: "otype", label: "Outlet Type", icon: <Store size={12} /> },
  { key: "fat", label: "Fat Content", icon: <ShoppingCart size={12} /> },
];

export const FAT_OPTIONS = ["Low Fat", "Regular", "Non-Edible"];

export function Sidebar({
  view,
  onSelect,
  onAskAi,
  open,
  onClose,
  filters,
  options,
  years,
  onFilter,
  onReset,
}: {
  view: ViewId;
  onSelect: (v: ViewId) => void;
  onAskAi: () => void;
  open: boolean;
  onClose: () => void;
  filters: Filters;
  options: { otype: string[]; tier: string[]; size: string[]; fat: string[]; type: string[] };
  years: string[];
  onFilter: (key: keyof Filters, value: string) => void;
  onReset: () => void;
}) {
  const selectCls =
    "w-full rounded-md border border-[#dfb445] bg-white/90 px-2 py-1.5 text-xs font-medium text-ink outline-none focus:border-ink";

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={onClose} aria-hidden />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[270px] shrink-0 overflow-y-auto bg-yellow transition-transform lg:sticky lg:top-0 lg:z-10 lg:h-screen lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="flex items-start justify-between px-4 pt-4">
          <div>
            <BlinkitLogo />
            <span className="mt-1.5 inline-block rounded-full bg-ink px-2 py-0.5 text-[10px] font-semibold text-yellowSoft">
              SapphireIQ &bull; Ram
            </span>
          </div>
          <button className="rounded-md p-1 hover:bg-yellowSoft lg:hidden" onClick={onClose} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>

        {/* Filter panel */}
        <div className="px-4 pt-5">
          <h2 className="text-[11px] font-bold uppercase tracking-wide">Filters</h2>
          <div className="mt-2 space-y-2">
            {SELECTS.map((s) => (
              <label key={s.key} className="block">
                <span className="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wide text-ink/70">
                  {s.icon} {s.label}
                </span>
                <select
                  className={`${selectCls} mt-1`}
                  value={filters[s.key]}
                  onChange={(e) => onFilter(s.key, e.target.value)}
                >
                  <option value="">All</option>
                  {((options as Record<string, string[]>)[s.key]).map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            ))}

            <label className="block">
              <span className="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wide text-ink/70">
                <Building2 size={12} /> Establishment Year
              </span>
              <select
                className={`${selectCls} mt-1`}
                value={filters.year}
                onChange={(e) => onFilter("year", e.target.value)}
              >
                <option value="">All</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>

            {/* Item Type: scrollable single-select list */}
            <div>
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink/70">Item Type</span>
              <div className="mt-1 max-h-44 space-y-0.5 overflow-y-auto rounded-md border border-[#dfb445] bg-yellowSoft/60 p-1.5">
                <button
                  onClick={() => onFilter("type", "")}
                  className={`block w-full rounded px-2 py-1 text-left text-[11px] font-medium ${
                    filters.type === "" ? "bg-ink text-yellowSoft" : "hover:bg-yellowSoft"
                  }`}
                >
                  All categories
                </button>
                {options.type.map((t) => (
                  <button
                    key={t}
                    onClick={() => onFilter("type", filters.type === t ? "" : t)}
                    className={`block w-full truncate rounded px-2 py-1 text-left text-[11px] font-medium ${
                      filters.type === t ? "bg-ink text-yellowSoft" : "hover:bg-yellowSoft"
                    }`}
                    title={t}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={onReset}
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#dfb445] bg-white/70 px-2 py-1.5 text-[11px] font-semibold text-ink hover:bg-white"
            >
              <RotateCcw size={12} /> Reset All Filters
            </button>
          </div>
        </div>

        {/* View switcher + AI trigger */}
        <div className="mt-6 space-y-1.5 px-4 pb-14">
          <h2 className="text-[11px] font-bold uppercase tracking-wide">View</h2>
          {VIEWS.map((v) => (
            <button
              key={v.id}
              onClick={() => {
                onSelect(v.id);
                onClose();
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold ${
                v.id === view ? "bg-ink text-yellowSoft" : "text-ink hover:bg-yellowSoft"
              }`}
            >
              {v.icon}
              {v.label}
            </button>
          ))}
          <button
            onClick={onAskAi}
            className="mt-3 flex w-full items-center gap-2 rounded-lg bg-ink px-3 py-2.5 text-left text-[13px] font-semibold text-white hover:opacity-90"
          >
            <MessageCircleQuestion size={16} className="text-yellow" /> Ask AI Analyst
          </button>
        </div>
      </aside>
    </>
  );
}
