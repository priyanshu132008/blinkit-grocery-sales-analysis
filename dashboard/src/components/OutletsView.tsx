"use client";

import { Dashboard, formatLakh } from "@/lib/blinkit";

import { SegmentTable } from "./OverviewView";
import { BreadthVelocityScatter, OutletTypeBreadthChart, OutletsChart } from "./charts";

export function OutletsView({ d }: { d: Dashboard }) {
  const gap = d.outletTypeGap;
  const sm = d.byOutletType.filter((s) => s.key !== "Grocery Store")[0];
  return (
    <div className="space-y-4 p-4 pb-10 sm:p-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <OutletsChart d={d} />
        <OutletTypeBreadthChart d={d} />
      </div>

      {/* Breadth vs velocity: why supermarkets beat grocery stores */}
      <div className="card">
        <h3 className="text-sm font-semibold">Breadth vs. velocity: the format gap</h3>
        {gap ? (
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Fact label="Supermarkets — avg per store" value={formatLakh(gap.smPerStore)} />
            <Fact label="Grocery Stores — avg per store" value={formatLakh(gap.gsPerStore)} />
            <Fact label="Supermarkets — listings / store" value={gap.smListingsPerStore.toFixed(0)} />
            <Fact label="Grocery Stores — listings / store" value={gap.gsListingsPerStore.toFixed(0)} />
            <p className="col-span-full text-xs text-muted">
              Per-listing velocity is nearly identical across formats, so the per-store revenue gap of{" "}
              {`₹${Math.round(gap.smPerStore - gap.gsPerStore).toLocaleString()}`} comes from shelf breadth:{" "}
              {"supermarkets stock ~"}
              {gap.smListingsPerStore.toFixed(0)} listings/store vs ~{gap.gsListingsPerStore.toFixed(0)} in grocery
              stores. Assortment expansion is the highest-leverage move.
            </p>
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted">
            Narrow the filters to include both supermarkets and grocery stores to see the format gap.
          </p>
        )}
        {sm ? (
          <p className="mt-2 text-[11px] text-muted">Largest supermarket format in slice: {sm.key} ({formatLakh(sm.total)}).</p>
        ) : null}
      </div>

      <SegmentTable title="All outlets (grouped strictly by Outlet Identifier)" rows={d.byOutlet} firstCol="Outlet" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SegmentTable title="By outlet type" rows={d.byOutletType} firstCol="Outlet Type" />
        <SegmentTable title="By city tier (Outlet Location Type)" rows={d.byTier} firstCol="Tier" />
      </div>
      <SegmentTable title="By modal outlet size" rows={d.bySize} firstCol="Size" />

      <div className="card overflow-x-auto">
        <h3 className="mb-1 text-sm font-semibold">Store detail (never split by mixed outlet-size tags)</h3>
        <OutletDetailTable d={d} />
      </div>

      <BreadthVelocityScatter d={d} />
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-surfaceAlt p-2.5">
      <div className="text-[10.5px] uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-0.5 text-sm font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function OutletDetailTable({ d }: { d: Dashboard }) {
  const detail = new Map<string, { otype: string; tier: string; size: string; year: number }>();
  for (const r of d.filtered) {
    if (!detail.has(r.outlet)) {
      detail.set(r.outlet, { otype: r.otype, tier: r.tier, size: r.size, year: r.year });
    }
  }
  return (
    <table className="w-full min-w-[640px] text-left text-xs">
      <thead>
        <tr className="border-b border-line text-muted">
          <th className="py-1.5 pr-3 font-medium">Outlet</th>
          <th className="py-1.5 pr-3 font-medium">Type</th>
          <th className="py-1.5 pr-3 font-medium">Tier</th>
          <th className="py-1.5 pr-3 font-medium">Modal size</th>
          <th className="py-1.5 pr-3 font-medium">Est. year</th>
          <th className="py-1.5 font-medium">Listings</th>
        </tr>
      </thead>
      <tbody>
        {d.byOutlet.map((s) => {
          const det = detail.get(s.key);
          return (
            <tr key={s.key} className="border-b border-line/50">
              <td className="py-1.5 pr-3 font-medium">{s.key}</td>
              <td className="py-1.5 pr-3">{det?.otype}</td>
              <td className="py-1.5 pr-3">{det?.tier}</td>
              <td className="py-1.5 pr-3">{det?.size}</td>
              <td className="py-1.5 pr-3 tabular-nums">{det?.year}</td>
              <td className="py-1.5 tabular-nums">{s.listings.toLocaleString()}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
