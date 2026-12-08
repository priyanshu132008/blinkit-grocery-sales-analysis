"use client";

import { useMemo, useState } from "react";
import { Sun, Moon, Menu } from "lucide-react";

import { AiAnalystDrawer } from "@/components/AiAnalystDrawer";
import { DriversView } from "@/components/DriversView";
import { HeaderBar, downloadCsv } from "@/components/HeaderBar";
import { KpiStrip } from "@/components/KpiStrip";
import { OutletsView } from "@/components/OutletsView";
import { OverviewView } from "@/components/OverviewView";
import { ProductsView } from "@/components/ProductsView";
import { Sidebar, ViewId } from "@/components/Sidebar";
import { Option } from "@/components/HeaderBar";

import {
  AuditDoc,
  BlinkitRow,
  EMPTY_FILTERS,
  Filters,
  computeDashboard,
  filterRows,
  parseBlinkitCsv,
} from "@/lib/blinkit";

const OPTION_KEYS: (keyof Filters)[] = ["otype", "tier", "size", "type", "fat", "year"];

const optionLabel = (key: keyof Filters, v: string): Option => ({
  value: v,
  label: key === "fat" && v === "Low Fat" ? "Low Fat (edible)" : v,
});

export default function DashboardRoot({ csv, audit }: { csv: string; audit: AuditDoc }) {
  const rows: BlinkitRow[] = useMemo(() => parseBlinkitCsv(csv), [csv]);
  const [view, setView] = useState<ViewId>("overview");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dark, setDark] = useState(false);

  const filtered = useMemo(() => filterRows(rows, filters), [rows, filters]);
  const d = useMemo(() => computeDashboard(filtered), [filtered]);

  const options = useMemo(() => {
    const uniques = (key: keyof Filters) => [...new Set(rows.map((r) => r[key] as string))].sort();
    const out = {} as Record<keyof Filters, Option[]>;
    for (const key of OPTION_KEYS) {
      out[key] = uniques(key).map((v) => optionLabel(key, v));
    }
    out.year = [...new Set(rows.map((r) => String(r.year)))].sort().map((y) => optionLabel("year", y));
    return out;
  }, [rows]);

  const toggleDark = () => {
    setDark(!dark);
    document.documentElement.classList.toggle("dark", !dark);
  };
  const totalListings = rows.length;

  return (
    <div className="flex min-h-screen">
      <Sidebar
        view={view}
        onSelect={(v) => {
          setView(v);
          setSidebarOpen(false);
        }}
        onAskAi={() => {
          setDrawerOpen(true);
          setSidebarOpen(false);
        }}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="min-w-0 flex-1">
        {/* Mobile top strip with menu + theme toggle */}
        <div className="flex items-center justify-end gap-2 bg-yellow px-4 py-1.5 lg:hidden">
          <button onClick={() => setSidebarOpen(true)} aria-label="Open menu" className="rounded-md p-1 hover:bg-yellowSoft">
            <Menu size={18} />
          </button>
          <button onClick={toggleDark} aria-label="Toggle theme" className="rounded-md p-1 hover:bg-yellowSoft">
            {dark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>

        <HeaderBar
          view={view}
          filters={filters}
          options={options}
          listingsShown={filtered.length}
          listingsTotal={totalListings}
          onFilter={(key, value) => setFilters((f) => ({ ...f, [key]: value }))}
          onReset={() => setFilters(EMPTY_FILTERS)}
          onExport={() => downloadCsv(filtered)}
          onAskAi={() => setDrawerOpen(true)}
        />

        <KpiStrip kpis={d.kpis} totalListings={totalListings} />

        {view === "overview" && <OverviewView d={d} />}
        {view === "products" && <ProductsView d={d} />}
        {view === "outlets" && <OutletsView d={d} />}
        {view === "drivers" && <DriversView d={d} audit={audit} />}
      </div>

      <AiAnalystDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        csv={csv}
        filters={filters}
        d={d}
        audit={audit}
      />

      {/* Desktop theme toggle floats clear of the sidebar CTA */}
      <button
        onClick={toggleDark}
        aria-label="Toggle theme"
        className="fixed bottom-4 right-4 z-30 flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-2 text-xs font-medium shadow-sm hover:bg-surfaceAlt"
      >
        {dark ? <Sun size={14} /> : <Moon size={14} />} {dark ? "Light" : "Dark"}
      </button>
    </div>
  );
}
