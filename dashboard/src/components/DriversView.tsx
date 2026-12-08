"use client";

import { AuditDoc, Dashboard } from "@/lib/blinkit";

import { VisQuartileChart } from "./charts";

export function DriversView({ d, audit }: { d: Dashboard; audit: AuditDoc }) {
  const raw = audit.raw_audit;
  const clean = audit.cleaned_metrics;
  const fatVariants = raw.item_fat_content_raw.unique_values.length;
  const before = [
    { metric: "Missing Item Weight", value: `${raw.missing_values["Item Weight"].count.toLocaleString()} rows`, then: `${raw.missing_values["Item Weight"].pct_of_rows}% of rows, 100% in OUT027 + OUT019`, after: `${clean.imputed_weight_rows.toLocaleString()} imputed (SKU mean → type mean), 0 nulls remain` },
    { metric: "Duplicate rows", value: `${raw.duplicates.exact_duplicate_rows}`, then: `${raw.duplicates.duplicate_item_outlet_pairs} duplicate (Item, Outlet) key pairs`, after: "No deduplication required; 8,523 rows preserved" },
    { metric: "Zero-visibility anomalies", value: `${raw.zero_visibility.count.toLocaleString()} rows`, then: `${raw.zero_visibility.pct_of_rows}% with Item Visibility = 0`, after: `${clean.imputed_visibility_rows.toLocaleString()} fixed via SKU non-zero mean; raw preserved` },
    { metric: "Fat-content variants", value: `${fatVariants} raw labels`, then: raw.item_fat_content_raw.unique_values.join(", "), after: "Standardized to Low Fat / Regular + Non-Edible for NC items" },
  ];

  return (
    <div className="space-y-4 p-4 pb-10 sm:p-6">
      <div className="card overflow-x-auto">
        <h3 className="mb-1 text-sm font-semibold">Data Reliability &mdash; before / after (Objective 2)</h3>
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead>
            <tr className="border-b border-line text-muted">
              <th className="py-1.5 pr-3 font-medium">Check</th>
              <th className="py-1.5 pr-3 font-medium">Raw finding</th>
              <th className="py-1.5 pr-3 font-medium">Before</th>
              <th className="py-1.5 font-medium">After (cleaned)</th>
            </tr>
          </thead>
          <tbody>
            {before.map((b) => (
              <tr key={b.metric} className="border-b border-line/50">
                <td className="py-1.5 pr-3 font-medium">{b.metric}</td>
                <td className="py-1.5 pr-3">{b.value}</td>
                <td className="py-1.5 pr-3 text-muted">{b.then}</td>
                <td className="py-1.5">{b.after}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {d.correlations.map((c) => (
          <div key={c.label} className="card">
            <div className="text-[10.5px] uppercase tracking-wide text-muted">r (Sales &harr; {c.label})</div>
            <div className="mt-1 text-lg font-semibold tabular-nums">{c.r >= 0 ? "+" : ""}{c.r.toFixed(4)}</div>
            <div className="mt-0.5 text-[11px] text-muted">Near zero: not a driver on its own</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <VisQuartileChart d={d} />
        <div className="card">
          <h3 className="text-sm font-semibold">Visibility quartile readout</h3>
          <ul className="mt-2 space-y-1.5 text-xs text-muted">
            {d.visQuartiles.map((b) => (
              <li key={b.band}>
                <span className="font-medium text-ink">{b.band}</span>: {b.listings.toLocaleString()} listings &bull;
                avg {`₹${b.avg.toFixed(2)}`} per listing
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            Sales stay in the same band across visibility quartiles &mdash; shelf visibility does not move
            per-listing sales; the format gap remains structural (breadth).
          </p>
        </div>
      </div>
    </div>
  );
}
