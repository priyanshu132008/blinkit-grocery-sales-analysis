"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";


import { BlinkitRow, Dashboard } from "@/lib/blinkit";
import { formatInr, formatLakh } from "@/lib/blinkit";

/* Blinkit brand palette */
export const YELLOW = "#F8CB45";
export const GREEN = "#0C831F";
export const GREEN_LIGHT = "#54B226";
export const OLIVE = "#2E5A1C";
export const ORANGE = "#E87A24";
export const INK = "#1F1F1F";

const TYPE_COLORS: Record<string, string> = {
  "Supermarket Type1": YELLOW,
  "Supermarket Type2": OLIVE,
  "Supermarket Type3": GREEN_LIGHT,
  "Grocery Store": ORANGE,
};
const FAT_COLORS: Record<string, string> = { "Low Fat": YELLOW, Regular: OLIVE, "Non-Edible": GREEN_LIGHT };

const axis = { tick: { fontSize: 11, fill: "var(--muted)" } };

export function CohortChart({ d }: { d: Dashboard }) {
  return (
    <div className="card">
      <h3 className="text-sm font-semibold">Sales by outlet establishment cohort (2011&ndash;2022)</h3>
      <div className="h-56">
        <ResponsiveContainer>
          <BarChart data={rowsToCohort(d)} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="year" {...axis} />
            <YAxis {...axis} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
            <Tooltip formatter={fmtMoney} />
            <Bar dataKey="total" fill={YELLOW} radius={[3, 3, 0, 0]} name="Total sales" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function fmtMoney(v: number): string {
  return formatInr(v);
}

function rowsToCohort(d: Dashboard) {
  const byYear = new Map<string, { total: number; stores: Set<string>; listings: number }>();
  for (const r of d.filtered) {
    let s = byYear.get(String(r.year));
    if (!s) { s = { total: 0, stores: new Set(), listings: 0 }; byYear.set(String(r.year), s); }
    s.total += r.sales;
    s.stores.add(r.outlet);
    s.listings++;
  }
  return [...byYear.entries()]
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([year, s]) => ({ year, total: +s.total.toFixed(2), stores: s.stores.size, listings: s.listings }));
}

export function RatingDistChart({ d }: { d: Dashboard }) {
  const data = d.ratingBuckets.map((b) => ({ rating: b.rating, count: b.count }));
  const mean = d.kpis.avgRating;
  return (
    <div className="card">
      <h3 className="text-sm font-semibold">Customer rating distribution (1.0&ndash;5.0)</h3>
      <div className="h-56">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="rating" {...axis} />
            <YAxis {...axis} />
            <Tooltip />
            <Bar dataKey="count" fill={YELLOW} radius={[3, 3, 0, 0]} name="reviews" />
            <ReferenceLine x={bucketOf(mean)} stroke={INK} strokeDasharray="4 4" label={{ value: `mean ${mean.toFixed(2)}`, fontSize: 10, fill: "var(--muted)", position: "right" }} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function bucketOf(mean: number): string {
  // Snap the reference line onto the nearest discrete rating bucket.
  const steps = ["1.0", "1.5", "2.0", "2.5", "3.0", "3.5", "4.0", "4.5", "5.0"];
  let best = steps[0];
  for (const s of steps) {
    if (Math.abs(Number(s) - mean) < Math.abs(Number(best) - mean)) best = s;
  }
  return best;
}

export function SuperCategoryCards({ d }: { d: Dashboard }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {d.bySuper.map((s, i) => (
        <div key={s.key} className="card">
          <div className="text-xs uppercase tracking-wide text-muted">{s.key} ({["FD", "NC", "DR"][i] ?? ""})</div>
          <div className="mt-1 text-lg font-semibold">{formatLakh(s.total)}</div>
          <div className="text-xs text-muted">{s.listings.toLocaleString()} listings &bull; avg {`₹${s.avg.toFixed(2)}`}</div>
        </div>
      ))}
    </div>
  );
}

export function FatStrictChart({ d }: { d: Dashboard }) {
  const colors: Record<string, string> = FAT_COLORS;
  const data = d.byFatStrict.map((s) => ({ name: s.key, total: +s.total.toFixed(2), avg: +s.avg.toFixed(2) }));
  return (
    <div className="card">
      <h3 className="text-sm font-semibold">Total sales by fat segment (Item_Fat_Strict)</h3>
      <div className="h-56">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="name" {...axis} />
            <YAxis {...axis} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
            <Tooltip formatter={fmtMoney} />
            <Bar dataKey="total" radius={[3, 3, 0, 0]} name="Total sales">
              {data.map((e) => (
                <Cell key={e.name} fill={colors[e.name] ?? OLIVE} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function OutletTypeBreadthChart({ d }: { d: Dashboard }) {
  const data = d.byOutletType.map((s) => ({ name: s.key, total: +s.total.toFixed(2) }));
  return (
    <div className="card">
      <h3 className="text-sm font-semibold">Total sales by outlet type</h3>
      <div className="h-64">
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ top: 8, right: 24, left: 10, bottom: 0 }}>
            <CartesianGrid stroke="var(--line)" horizontal={false} />
            <XAxis type="number" {...axis} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
            <YAxis type="category" dataKey="name" width={110} {...axis} />
            <Tooltip formatter={fmtMoney} />
            <Bar dataKey="total" radius={[0, 3, 3, 0]} name="Total sales">
              {data.map((e) => (
                <Cell key={e.name} fill={TYPE_COLORS[e.name] ?? OLIVE} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function BreadthVelocityScatter({ d }: { d: Dashboard }) {
  // Category strategy quadrant: X = listings (breadth), Y = avg velocity, bubble = total sales.
  const med = d.byType.slice().sort((a, b) => a.listings - b.listings)[Math.floor(d.byType.length / 2)];
  const my = d.byType.slice().sort((a, b) => a.avg - b.avg)[Math.floor(d.byType.length / 2)];
  const data = d.byType.map((s) => ({ x: s.listings, y: +s.avg.toFixed(2), z: s.total, name: s.key }));
  return (
    <div className="card">
      <h3 className="text-sm font-semibold">Breadth &times; velocity quadrant (bubble = total sales)</h3>
      <div className="h-72">
        <ResponsiveContainer>
          <ScatterChart margin={{ top: 12, right: 16, left: 0, bottom: 8 }}>
            <CartesianGrid stroke="var(--line)" />
            <XAxis type="number" dataKey="x" name="Listings" {...axis} />
            <YAxis type="number" dataKey="y" name="Avg sales" {...axis} />
            <Tooltip
              formatter={(v: number, name: string) =>
                name === "Avg sales" ? `₹${v.toFixed(2)}` : v.toLocaleString()
              }
              labelFormatter={() => ""}
            />
            <ReferenceLine x={med?.listings} stroke="var(--muted)" strokeDasharray="3 3" />
            <ReferenceLine y={my?.avg.toFixed(2)} stroke="var(--muted)" strokeDasharray="3 3" />
            <Scatter data={data} fill={OLIVE} fillOpacity={0.75} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function VisQuartileChart({ d }: { d: Dashboard }) {
  const data = d.visQuartiles.map((b) => ({ band: b.band, avg: +b.avg.toFixed(2), listings: b.listings }));
  return (
    <div className="card">
      <h3 className="text-sm font-semibold">Average sales by visibility quartile</h3>
      <div className="h-56">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="band" {...axis} />
            <YAxis {...axis} />
            <Tooltip formatter={fmtMoney} />
            <Bar dataKey="avg" fill={YELLOW} radius={[3, 3, 0, 0]} name="Avg sales" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function CategorySalesChart({ d }: { d: Dashboard }) {
  const data = d.byType.map((s) => ({ name: s.key, total: +s.total.toFixed(2), avg: +s.avg.toFixed(2) }));
  return (
    <div className="card">
      <h3 className="text-sm font-semibold">All 16 categories: total sales</h3>
      <div className="h-96">
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 30, bottom: 0 }}>
            <CartesianGrid stroke="var(--line)" horizontal={false} />
            <XAxis type="number" {...axis} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
            <YAxis type="category" dataKey="name" width={120} {...axis} />
            <Tooltip formatter={fmtMoney} />
            <Bar dataKey="total" fill={YELLOW} radius={[0, 3, 3, 0]} name="Total sales" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function OutletsChart({ d }: { d: Dashboard }) {
  const data = d.byOutlet.map((s) => ({ name: s.key, total: +s.total.toFixed(2) }));
  return (
    <div className="card">
      <h3 className="text-sm font-semibold">All 10 outlets ranked by total sales</h3>
      <div className="h-72">
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 10, bottom: 0 }}>
            <CartesianGrid stroke="var(--line)" horizontal={false} />
            <XAxis type="number" {...axis} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
            <YAxis type="category" dataKey="name" width={64} {...axis} />
            <Tooltip formatter={fmtMoney} />
            <Bar dataKey="total" fill={YELLOW} radius={[0, 3, 3, 0]} name="Total sales" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

