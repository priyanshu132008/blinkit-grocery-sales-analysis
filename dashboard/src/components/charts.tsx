"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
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

/* ============ Executive Overview charts (Blinkit brand set) ============ */

const fmtK = (v: number): string => (v >= 1000 ? `₹${(v / 1000).toFixed(1)}K` : `₹${Math.round(v)}`);
const axisStyle = { fill: INK, fontSize: 11, fontFamily: "var(--font-jakarta)" };
const labelStyle = { fontSize: 10, fontWeight: 600, fill: INK };

function Donut({
  data,
  colors,
  centerLabel,
  centerValue,
}: {
  data: { name: string; value: number; label: string }[];
  colors: Record<string, string>;
  centerLabel: string;
  centerValue: string;
}) {
  return (
    <div className="relative">
      <PieChart width={280} height={210}>
        <Tooltip formatter={(v: number) => fmtK(v)} />
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius={52}
          outerRadius={80}
          paddingAngle={2}
          label={(p: { name: string; percent?: number }) =>
            `${p.name} ${((p.percent ?? 0) * 100).toFixed(1)}%`
          }
          labelLine={false}
          fontSize={10.5}
        >
          {data.map((e) => (
            <Cell key={e.name} fill={colors[e.name] ?? OLIVE} stroke={INK} strokeWidth={0.6} />
          ))}
        </Pie>
      </PieChart>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-4">
        <span className="text-[10px] uppercase tracking-wide text-muted">{centerLabel}</span>
        <span className="text-sm font-bold tabular-nums">{centerValue}</span>
      </div>
    </div>
  );
}

export function FatDonut({ d, edibleOnly }: { d: Dashboard; edibleOnly: boolean }) {
  const rows = d.byFatStrict.filter((s) => s.key !== "Non-Edible" || !edibleOnly);
  const data = rows.map((s) => ({ name: s.key, value: +s.total.toFixed(2), label: "" }));
  return (
    <Donut data={data} colors={FAT_COLORS} centerLabel="Fat split" centerValue={formatLakh(rows.reduce((a, s) => a + s.total, 0))} />
  );
}

export function SizeDonut({ d }: { d: Dashboard }) {
  const data = d.bySize.map((s) => ({ name: s.key, value: +s.total.toFixed(2), label: "" }));
  const colors = { Medium: OLIVE, Small: ORANGE, High: GREEN_LIGHT } as Record<string, string>;
  return <Donut data={data} colors={colors} centerLabel="Size split" centerValue={formatLakh(d.bySize.reduce((a, s) => a + s.total, 0))} />;
}

export function EstablishmentArea({ d }: { d: Dashboard }) {
  const data = d.byYear.map((s) => ({ year: s.key, total: +s.total.toFixed(2) }));
  return (
    <div className="h-64">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 22, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="blinkitYellow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={YELLOW} stopOpacity={0.9} />
              <stop offset="100%" stopColor={YELLOW} stopOpacity={0.35} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="year" tick={axisStyle} />
          <YAxis tick={axisStyle} tickFormatter={fmtK} />
          <Tooltip formatter={(v: number) => fmtK(v)} />
          <Area
            type="monotone"
            dataKey="total"
            stroke={INK}
            strokeWidth={2}
            fill="url(#blinkitYellow)"
            label={{ position: "top", formatter: (v: number) => fmtK(v), ...labelStyle }}
            dot={{ r: 3, fill: YELLOW, stroke: INK }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Grouped horizontal bars: Low Fat vs Regular per city tier. */
export function FatByTier({ d }: { d: Dashboard }) {
  const tiers = ["Tier 1", "Tier 2", "Tier 3"];
  const data = tiers.map((tier) => {
    const rs = d.filtered.filter((r) => r.tier === tier);
    const sum = (k: string) => rs.filter((r) => r.strict === k).reduce((a, r) => a + r.sales, 0);
    return { tier, "Low Fat": +sum("Low Fat").toFixed(2), Regular: +sum("Regular").toFixed(2) };
  });
  const order = [...d.byTier].sort((a, b) => b.total - a.total).map((s) => s.key);
  data.sort((a, b) => order.indexOf(a.tier) - order.indexOf(b.tier));
  return (
    <div className="h-56">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 64, left: 8, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" horizontal={false} />
          <XAxis type="number" tick={axisStyle} tickFormatter={fmtK} />
          <YAxis type="category" dataKey="tier" width={54} tick={axisStyle} />
          <Tooltip formatter={(v: number) => fmtK(v)} />
          <Bar dataKey="Low Fat" fill={YELLOW} radius={[0, 3, 3, 0]} label={{ position: "right", formatter: fmtK, ...labelStyle }} />
          <Bar dataKey="Regular" fill={OLIVE} radius={[0, 3, 3, 0]} label={{ position: "right", formatter: fmtK, ...labelStyle }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** All 16 categories with direct right-aligned rupee labels. */
export function ItemTypeBars({ d }: { d: Dashboard }) {
  const data = d.byType.map((s) => ({ name: s.key, total: +s.total.toFixed(2) }));
  return (
    <div className="h-[420px]">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 68, left: 8, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" horizontal={false} />
          <XAxis type="number" tick={axisStyle} tickFormatter={fmtK} />
          <YAxis type="category" dataKey="name" width={124} tick={{ ...axisStyle, fontSize: 10 }} />
          <Tooltip formatter={(v: number) => fmtK(v)} />
          <Bar dataKey="total" fill={YELLOW} radius={[0, 3, 3, 0]} label={{ position: "right", formatter: fmtK, ...labelStyle }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Tier totals as horizontal bars in Blinkit greens. */
export function TierBars({ d }: { d: Dashboard }) {
  const data = d.byTier.map((s) => ({ name: s.key, total: +s.total.toFixed(2) }));
  const colors: Record<string, string> = { "Tier 3": OLIVE, "Tier 2": GREEN_LIGHT, "Tier 1": GREEN };
  return (
    <div className="h-48">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 64, left: 8, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" horizontal={false} />
          <XAxis type="number" tick={axisStyle} tickFormatter={fmtK} />
          <YAxis type="category" dataKey="name" width={52} tick={axisStyle} />
          <Tooltip formatter={(v: number) => fmtK(v)} />
          <Bar dataKey="total" radius={[0, 3, 3, 0]} label={{ position: "right", formatter: fmtK, ...labelStyle }}>
            {data.map((e) => (
              <Cell key={e.name} fill={colors[e.name] ?? GREEN} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Outlet-type comparison: three mini horizontal bar charts side-by-side
 *  (Total / Avg / Listings) so every metric keeps an honest scale + direct labels. */
export function OutletTypeMetrics({ d }: { d: Dashboard }) {
  const data = d.byOutletType.map((s) => ({
    name: s.key.replace("Supermarket", "SM").replace("Grocery Store", "Grocery"),
    total: s.total,
    avg: s.avg,
    listings: s.listings,
  }));
  const series: { key: "total" | "avg" | "listings"; title: string; color: string; fmt: (v: number) => string }[] = [
    { key: "total", title: "Total sales", color: YELLOW, fmt: (v) => fmtK(v) },
    { key: "avg", title: "Avg sales", color: ORANGE, fmt: (v) => `₹${v.toFixed(0)}` },
    { key: "listings", title: "No. of items", color: OLIVE, fmt: (v) => v.toLocaleString() },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {series.map((s) => (
        <div key={s.key}>
          <div className="text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: s.color }}>
            {s.title}
          </div>
          <div className="h-40">
            <ResponsiveContainer>
              <BarChart data={data} layout="vertical" margin={{ top: 4, right: 52, left: 2, bottom: 0 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={52} tick={{ ...axisStyle, fontSize: 9.5 }} />
                <Tooltip formatter={(v: number) => s.fmt(v)} />
                <Bar dataKey={s.key} fill={s.color} radius={[0, 3, 3, 0]} label={{ position: "right", formatter: s.fmt, ...labelStyle, fontSize: 9 }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ))}
    </div>
  );
}
