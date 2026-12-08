"use client";

import { useMemo, useState } from "react";
import { Menu } from "lucide-react";

import { AiAnalystDrawer } from "@/components/AiAnalystDrawer";
import { DeepView } from "@/components/DeepView";
import { HeaderBar, downloadCsv } from "@/components/HeaderBar";
import { KpiStrip } from "@/components/KpiStrip";
import { OverviewView } from "@/components/OverviewView";
import { Sidebar, ViewId } from "@/components/Sidebar";

import {
  AuditDoc,
  BlinkitRow,
  EMPTY_FILTERS,
  Filters,
  computeDashboard,
  filterRows,
  parseBlinkitCsv,
} from "@/lib/blinkit";

export default function DashboardRoot({ csv, audit }: { csv: string; audit: AuditDoc }) {
  const rows: BlinkitRow[] = useMemo(() => parseBlinkitCsv(csv), [csv]);
  const [view, setView] = useState<ViewId>("overview");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const filtered = useMemo(() => filterRows(rows, filters), [rows, filters]);
  const d = useMemo(() => computeDashboard(filtered), [filtered]);

  const options = useMemo(() => {
    const uniques = (key: keyof BlinkitRow) => [...new Set(rows.map((r) => r[key] as string))].sort();
    return {
      otype: uniques("otype"),
      tier: uniques("tier").sort((a, b) => Number(a.replace("Tier ", "")) - Number(b.replace("Tier ", ""))),
      size: ["High", "Medium", "Small"],
      fat: [...new Set(rows.map((r) => r.strict))].sort(),
      type: uniques("type"),
    };
  }, [rows]);

  const years = useMemo(
    () => [...new Set(rows.map((r) => String(r.year)))].sort((a, b) => Number(a) - Number(b)),
    [rows],
  );

  return (
    <div className="flex min-h-screen">
      <Sidebar
        view={view}
        onSelect={setView}
        onAskAi={() => {
          setDrawerOpen(true);
          setSidebarOpen(false);
        }}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        filters={filters}
        options={options}
        years={years}
        onFilter={(key, value) => setFilters((f) => ({ ...f, [key]: value }))}
        onReset={() => setFilters(EMPTY_FILTERS)}
      />

      <div className="min-w-0 flex-1">
        {/* Mobile top strip with menu */}
        <div className="flex items-center justify-end border-b border-line bg-yellow px-4 py-1.5 lg:hidden">
          <button onClick={() => setSidebarOpen(true)} aria-label="Open menu" className="rounded-md p-1 hover:bg-yellowSoft">
            <Menu size={18} />
          </button>
        </div>

        <HeaderBar
          view={view}
          filters={filters}
          listingsShown={filtered.length}
          listingsTotal={rows.length}
          onExport={() => downloadCsv(filtered)}
          onAskAi={() => setDrawerOpen(true)}
        />

        {view === "deep" && (
          <div className="px-4 pt-4 sm:px-6">
            <KpiStrip kpis={d.kpis} totalListings={rows.length} />
          </div>
        )}

        {view === "overview" ? <OverviewView d={d} /> : <DeepView d={d} audit={audit} />}
      </div>

      <AiAnalystDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        csv={csv}
        filters={filters}
        d={d}
        audit={audit}
      />
    </div>
  );
}
