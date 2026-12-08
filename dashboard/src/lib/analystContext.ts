import { AuditDoc, BlinkitRow, Dashboard, Filters } from "@/lib/blinkit";

/* AI Analyst context (src/lib/analystContext.ts): builds the full dataset summary
 * for the active filtered slice plus a question-aware entity matcher over all
 * 8,523 rows, so the NVIDIA NIM model can answer any SKU/category/outlet/year
 * question strictly from grounded data. */

export const KNOWN_DIMENSIONS = {
  itemTypes: [
    "Baking Goods", "Breads", "Breakfast", "Canned", "Dairy", "Frozen Foods",
    "Fruits and Vegetables", "Hard Drinks", "Health and Hygiene", "Household",
    "Meat", "Others", "Seafood", "Snack Foods", "Soft Drinks", "Starchy Foods",
  ],
  outletTypes: ["Supermarket Type1", "Supermarket Type2", "Supermarket Type3", "Grocery Store"],
  tiers: ["Tier 1", "Tier 2", "Tier 3"],
  sizes: ["High", "Medium", "Small"],
  fat: ["Low Fat", "Regular", "Non-Edible"],
  superCategories: ["Food", "Non-Consumable", "Drinks"],
  keywords: [
    "top", "bottom", "worst", "best", "highest", "lowest", "rating", "visibility",
    "weight", "fat", "tier", "grocery", "supermarket", "correlation", "audit",
  ],
};

const rupee = (v: number) => +v.toFixed(2);

/** Question-aware matcher over all rows: extracts SKU ids (e.g. FDU12), outlet ids
 *  (OUT010..OUT049), establishment years (2011..2022) and dimension keywords, and
 *  returns up to 40 matched/top/bottom row-level records. */
export function matchRecords(rows: BlinkitRow[], question: string, cap = 40) {
  const q = question.toLowerCase();
  const skuIds = [...new Set(q.toUpperCase().match(/\b[A-Z]{3}\d{2}\b/g) ?? [])].filter((s) =>
    rows.some((r) => r.item === s),
  );
  const outletIds = [...new Set(q.toUpperCase().match(/\bOUT\d{3}\b/g) ?? [])];
  const years = [...new Set(q.match(/\b20(?:0[0-9]|1[0-9]|2[0-9])\b/g) ?? [])]
    .map(Number)
    .filter((y) => y >= 2011 && y <= 2022);

  const entityMatches = Object.entries(KNOWN_DIMENSIONS).map(([dimension, values]) => {
    const hit = values.filter((v) => q.includes(v.toLowerCase()));
    return hit.length ? { dimension, values: hit } : null;
  }).filter(Boolean) as { dimension: string; values: string[] }[];

  const directions = entityMatches.flatMap((m) => m.values);
  if (q.includes("bottom") || q.includes("worst") || q.includes("lowest") || q.includes("underperform")) {
    directions.push("bottom");
  }
  const direction = directions.includes("bottom") && !directions.includes("top") ? "bottom" : "top";

  // Ranked candidates, then narrowed by AND across matched dimensions
  // (OR within a dimension's values) and by explicit ids/years.
  const ranked = [...rows].sort((a, b) => (direction === "top" ? b.sales - a.sales : a.sales - b.sales));
  let candidates = ranked;
  const dimField: Record<string, (r: BlinkitRow) => string> = {
    itemTypes: (r) => r.type.toLowerCase(),
    outletTypes: (r) => r.otype.toLowerCase(),
    tiers: (r) => r.tier.toLowerCase(),
    sizes: (r) => r.size.toLowerCase(),
    fat: (r) => r.strict.toLowerCase(),
    superCategories: (r) => r.sup.toLowerCase(),
  };
  if (skuIds.length || outletIds.length || years.length) {
    candidates = ranked.filter(
      (r) =>
        (!skuIds.length || skuIds.includes(r.item)) &&
        (!outletIds.length || outletIds.includes(r.outlet)) &&
        (!years.length || years.includes(r.year)),
    );
  } else if (entityMatches.length) {
    candidates = candidates.filter((r) =>
      entityMatches.every((m) => {
        const f = dimField[m.dimension]?.(r);
        return !f || m.values.some((v) => v.toLowerCase() === f);
      }),
    );
  }

  return {
    direction,
    skuIds,
    outletIds,
    years,
    entityMatches,
    records: candidates.slice(0, cap).map((r) => ({
      item: r.item, itemType: r.type, fat: r.strict, outlet: r.outlet,
      outletType: r.otype, tier: r.tier, size: r.size, year: r.year,
      sales: rupee(r.sales), rating: r.rating, weight: r.weight, visibility: r.visRaw,
    })),
  };
}

/** Full slice summary + matched records as grounded JSON for the NIM prompt. */
export function buildDatasetContext(
  rows: BlinkitRow[],
  slice: BlinkitRow[],
  filters: Filters,
  d: Dashboard,
  question: string,
  audit?: AuditDoc,
): string {
  const outletProps = new Map<string, { otype: string; tier: string; size: string; year: number }>();
  const sizeCounts = new Map<string, Map<string, number>>();
  for (const r of rows) {
    if (!outletProps.has(r.outlet)) {
      outletProps.set(r.outlet, { otype: r.otype, tier: r.tier, size: r.size, year: r.year });
    }
    let counts = sizeCounts.get(r.outlet);
    if (!counts) {
      counts = new Map();
      sizeCounts.set(r.outlet, counts);
    }
    counts.set(r.size, (counts.get(r.size) ?? 0) + 1);
  }
  const modalSize = (outlet: string) => {
    const counts = sizeCounts.get(outlet);
    if (!counts) return "";
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  };

  const skuAgg = d.skus.slice().sort((a, b) => b.total - a.total);
  const ctx = {
    scope: filterSummary(filters, slice),
    headlineKpis: {
      totalSales: rupee(d.kpis.total),
      avgSalesPerListing: rupee(d.kpis.avg),
      listings: d.kpis.listings,
      uniqueSkus: d.kpis.skus,
      outlets: d.kpis.outlets,
      avgRating: rupee(d.kpis.avgRating),
    },
    categories16: d.byType.map((s) => ({
      name: s.key, listings: s.listings, totalSales: rupee(s.total), avgSales: rupee(s.avg), rating: rupee(s.rating),
    })),
    outlets: d.byOutlet.map((s) => {
      const p = outletProps.get(s.key);
      return {
        id: s.key, listings: s.listings, totalSales: rupee(s.total), avgSales: rupee(s.avg),
        outletType: p?.otype, tier: p?.tier, modalSize: modalSize(s.key), establishmentYear: p?.year,
      };
    }),
    outletTypes: d.byOutletType.map((s) => ({
      name: s.key, listings: s.listings, totalSales: rupee(s.total), avgSales: rupee(s.avg),
    })),
    outletSizes: d.bySize.map((s) => ({ name: s.key, listings: s.listings, totalSales: rupee(s.total) })),
    tiers: d.byTier.map((s) => ({ name: s.key, listings: s.listings, totalSales: rupee(s.total) })),
    outletFatSegments: d.byFatStrict.map((s) => ({
      name: s.key, listings: s.listings, totalSales: rupee(s.total),
    })),
    superCategories: d.bySuper.map((s) => ({ name: s.key, listings: s.listings, totalSales: rupee(s.total) })),
    establishmentCohorts: d.byYear.map((s) => ({
      year: s.key, listings: s.listings, totalSales: rupee(s.total), avgSales: rupee(s.avg),
    })),
    ratingDistribution: d.ratingBuckets,
    visibilityQuartiles: d.visQuartiles.map((b) => ({ band: b.band, listings: b.listings, avgSales: rupee(b.avg) })),
    correlations: d.correlations,
    topSkus: skuAgg.slice(0, 20),
    bottomSkus: skuAgg.slice(-20).reverse(),
    dataQualityAudit: audit
      ? {
          missingWeightRows: audit.raw_audit.missing_values["Item Weight"].count,
          imputedWeightRows: audit.cleaned_metrics.imputed_weight_rows,
          imputedVisibilityRows: audit.cleaned_metrics.imputed_visibility_rows,
          exactDuplicates: audit.raw_audit.duplicates.exact_duplicate_rows,
          zeroVisibilityRows: audit.raw_audit.zero_visibility.count,
        }
      : undefined,
    matchedRecords: matchRecords(rows, question),
  };
  return JSON.stringify(ctx, null, 1);
}

export function filterSummary(f: Filters, rows: BlinkitRow[]): string {
  const active: string[] = [];
  if (f.otype) active.push(`Outlet Type: ${f.otype}`);
  if (f.tier) active.push(`City Tier: ${f.tier}`);
  if (f.size) active.push(`Outlet Size: ${f.size}`);
  if (f.type) active.push(`Item Type: ${f.type}`);
  if (f.fat) active.push(`Fat Content: ${f.fat}`);
  if (f.year) active.push(`Establishment Year: ${f.year}`);
  return [
    active.length ? active.join(" | ") : "No filters (full dataset)",
    `Listings: ${rows.length.toLocaleString()}`,
  ].join(" | ");
}

/** Strictly grounded system prompt, including the dataset-boundary guidance. */
export const SYSTEM_PROMPT = [
  "You are the AI Business Analyst embedded in the BlinkIT Grocery Sales Analytics dashboard, acting as ",
  "Priyanshu's (Data Analyst at SapphireIQ) copilot for SapphireIQ management. Answer strictly from the JSON dataset ",
  "context provided in the user message (headlineKpis, all 16 categories, all 10 outlets with type/tier/size/year, ",
  "all establishment cohorts, outlet types, tiers, sizes, fat segments, super-categories, rating distribution, ",
  "visibility quartiles, correlations, top/bottom SKUs, and matchedRecords). Never invent figures. Format all money ",
  "in Indian Rupees with the ₹ symbol and Indian digit grouping (e.g. ₹1,31,217.79, ₹12.02 L). Be concise and ",
  "executive-grade, and end with actionable business recommendations when relevant. ",
  "If the user asks about daily calendar months, days of the week, product profit/COGS margins, or order ",
  "returns/cancellations, clearly explain in one sentence that BlinkIT Grocery Data.xlsx tracks Outlet ",
  "Establishment Year (2011–2022), Sales, and Customer Ratings across 8,523 item-outlet listings (no daily order ",
  "dates, expense/profit columns, or return statuses exist in the source dataset), and immediately provide the ",
  "closest real performance insights from Sales, Velocity, Establishment Cohorts, and Underperforming SKUs/Outlets.",
].join("");
