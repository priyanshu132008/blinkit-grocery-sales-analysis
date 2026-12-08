/** Core data layer: CSV parsing, filtering, aggregation, CSV export.
 *  Every dashboard number is computed from the cleaned BlinkIT dataset here,
 *  mirroring src/analytics.py. No metrics are hardcoded. */

export interface BlinkitRow {
  item: string; // Item Identifier
  type: string; // Item Type
  fat: string; // Item_Fat_Clean
  strict: string; // Item_Fat_Strict (Low Fat / Regular / Non-Edible)
  sup: string; // Item_Super_Category (FD/NC/DR)
  outlet: string; // Outlet Identifier
  otype: string; // Outlet Type
  tier: string; // Outlet Location Type
  size: string; // Outlet_Modal_Size
  year: number; // Outlet Establishment Year
  age: number; // Outlet_Age (2026 - year)
  sales: number;
  rating: number;
  vis: number; // cleaned Item Visibility
  visRaw: number; // Item_Visibility_Raw
  weight: number;
}

export interface Filters {
  otype: string;
  tier: string;
  size: string;
  type: string;
  fat: string;
  year: string; // Establishment year as "2011".."2022"; "" = all
}

export const EMPTY_FILTERS: Filters = { otype: "", tier: "", size: "", type: "", fat: "", year: "" };

export interface Segment {
  key: string;
  listings: number;
  skus: number;
  total: number;
  avg: number;
  rating: number;
}

export interface Kpis {
  total: number;
  avg: number;
  listings: number;
  skus: number;
  outlets: number;
  avgRating: number;
}

export interface AuditDoc {
  raw_audit: {
    shape: { rows: number; columns: number; sheet: string };
    missing_values: {
      "Item Weight": { count: number; pct_of_rows: number; by_outlet: Record<string, number> };
    };
    duplicates: { exact_duplicate_rows: number; duplicate_item_outlet_pairs: number };
    zero_visibility: { count: number; pct_of_rows: number; visibility_max: number };
    item_fat_content_raw: { unique_values: string[]; value_counts: Record<string, number> };
  };
  cleaned_metrics: {
    rows: number;
    total_sales: number;
    avg_sales: number;
    imputed_weight_rows: number;
    imputed_visibility_rows: number;
    fat_clean_counts: Record<string, number>;
    fat_strict_counts: Record<string, number>;
    super_category_counts: Record<string, number>;
    outlet_modal_sizes: Record<string, string>;
  };
}

/* ---------------------------- CSV parsing ---------------------------- */

export const CSV_HEADER = [
  "Item Fat Content", "Item Identifier", "Item Type",
  "Outlet Establishment Year", "Outlet Identifier", "Outlet Location Type",
  "Outlet Size", "Outlet Type", "Item Visibility", "Item Weight",
  "Sales", "Rating", "Item_Visibility_Raw", "Item_Fat_Content_Raw",
  "Item_Fat_Clean", "Item_Super_Category", "Item_Fat_Strict", "Outlet_Age",
  "Outlet_Modal_Size",
];

/** RFC-4180-ish quotes-aware CSV row splitter. */
export function parseCsvRows(csv: string): string[][] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;
  const pushField = () => { row.push(field); field = ""; };
  const pushRow = () => { pushField(); rows.push(row); row = []; };
  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csv[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      pushField();
    } else if (ch === "\n") {
      pushRow();
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length || row.length) pushRow();
  return rows.filter((r) => r.length > 1 || r[0]?.trim());
}

export function parseBlinkitCsv(csv: string): BlinkitRow[] {
  const rows = parseCsvRows(csv);
  if (!rows.length) return [];
  const idx = new Map(rows[0].map((h, i) => [h, i]));
  const at = (r: string[], k: string) => r[idx.get(k) ?? -1] ?? "";
  return rows.slice(1).map((r) => ({
    fat: at(r, "Item_Fat_Clean"),
    item: at(r, "Item Identifier"),
    type: at(r, "Item Type"),
    year: Number(at(r, "Outlet Establishment Year")),
    outlet: at(r, "Outlet Identifier"),
    tier: at(r, "Outlet Location Type"),
    size: at(r, "Outlet_Modal_Size"),
    otype: at(r, "Outlet Type"),
    vis: Number(at(r, "Item Visibility")),
    weight: Number(at(r, "Item Weight")),
    sales: Number(at(r, "Sales")),
    rating: Number(at(r, "Rating")),
    visRaw: Number(at(r, "Item_Visibility_Raw")),
    strict: at(r, "Item_Fat_Strict"),
    sup: at(r, "Item_Super_Category"),
    age: Number(at(r, "Outlet_Age")),
  }));
}

/* ---------------------------- formatting ---------------------------- */

export function formatInr(v: number): string {
  const [whole, dec] = v.toFixed(2).split(".");
  const last3 = whole.slice(-3);
  let head = whole.slice(0, -3);
  const groups: string[] = [];
  while (head.length > 2) {
    groups.unshift(head.slice(-2));
    head = head.slice(0, -2);
  }
  if (head) groups.unshift(head);
  return `${[...groups, last3].join(",")}.${dec}`;
}

export function formatLakh(v: number): string {
  return `₹${(v / 100000).toFixed(2)} L`;
}

/* ---------------------------- aggregation ---------------------------- */

export const matches = (r: BlinkitRow, f: Filters): boolean =>
  (!f.otype || r.otype === f.otype) &&
  (!f.tier || r.tier === f.tier) &&
  (!f.size || r.size === f.size) &&
  (!f.type || r.type === f.type) &&
  (!f.fat || r.strict === f.fat) &&
  (!f.year || r.year === Number(f.year));

export function filterRows(rows: BlinkitRow[], f: Filters): BlinkitRow[] {
  return f.otype || f.tier || f.size || f.type || f.fat || f.year
    ? rows.filter((r) => matches(r, f))
    : rows;
}

function segment(rows: BlinkitRow[], keyOf: (r: BlinkitRow) => string): Segment[] {
  const map = new Map<string, { n: number; total: number; ratings: number; skus: Set<string> }>();
  for (const r of rows) {
    let s = map.get(keyOf(r));
    if (!s) {
      s = { n: 0, total: 0, ratings: 0, skus: new Set() };
      map.set(keyOf(r), s);
    }
    s.n++;
    s.total += r.sales;
    s.ratings += r.rating;
    s.skus.add(r.item);
  }
  return [...map.entries()].map(([key, s]) => ({
    key,
    listings: s.n,
    skus: s.skus.size,
    total: s.total,
    avg: s.total / s.n,
    rating: s.ratings / s.n,
  }));
}

export function pearson(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    sxy += dx * dy; sxx += dx * dx; syy += dy * dy;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}

export interface Dashboard {
  filtered: BlinkitRow[];
  kpis: Kpis;
  byType: Segment[];
  byOutlet: Segment[];
  byOutletType: Segment[];
  byTier: Segment[];
  bySize: Segment[];
  byFatStrict: Segment[];
  bySuper: Segment[];
  byYear: Segment[];
  ratingBuckets: { rating: string; count: number }[];
  correlations: { label: string; r: number }[];
  visQuartiles: { band: string; listings: number; avg: number }[];
  skus: SkuRow[];
  outletTypeGap: { smPerStore: number; gsPerStore: number; smListingsPerStore: number; gsListingsPerStore: number } | null;
}

export interface SkuRow {
  item: string;
  type: string;
  strict: string;
  coverage: number;
  total: number;
  avg: number;
  rating: number;
}

const QUARTILE_BANDS = ["Q1 (low)", "Q2", "Q3", "Q4 (high)"];

export function computeDashboard(rows: BlinkitRow[]): Dashboard {
  const kpis: Kpis = {
    total: rows.reduce((a, r) => a + r.sales, 0),
    listings: rows.length,
    skus: new Set(rows.map((r) => r.item)).size,
    outlets: new Set(rows.map((r) => r.outlet)).size,
    avg: 0,
    avgRating: 0,
  };
  kpis.avg = kpis.listings ? kpis.total / kpis.listings : 0;
  kpis.avgRating = kpis.listings ? rows.reduce((a, r) => a + r.rating, 0) / kpis.listings : 0;

  const byOutlet = segment(rows, (r) => r.outlet).sort((a, b) => b.total - a.total);
  const byOutletType = segment(rows, (r) => r.otype).sort((a, b) => b.total - a.total);

  // Breadth x velocity format gap (supermarkets vs grocery stores)
  const sm = byOutletType.filter((s) => s.key !== "Grocery Store");
  const gs = byOutletType.find((s) => s.key === "Grocery Store");
  const smStores = new Set(rows.filter((r) => r.otype !== "Grocery Store").map((r) => r.outlet)).size;
  const gsStores = new Set(rows.filter((r) => r.otype === "Grocery Store").map((r) => r.outlet)).size;
  const outletTypeGap = gs && smStores && gsStores
    ? {
        smPerStore: sm.reduce((a, s) => a + s.total, 0) / smStores,
        gsPerStore: gs.total / gsStores,
        smListingsPerStore: sm.reduce((a, s) => a + s.listings, 0) / smStores,
        gsListingsPerStore: gs.listings / gsStores,
      }
    : null;

  // SKU leaderboard within the slice
  const skuMap = new Map<string, SkuRow & { outlets: Set<string>; ratings: number }>();
  for (const r of rows) {
    let s = skuMap.get(r.item);
    if (!s) {
      s = { item: r.item, type: r.type, strict: r.strict, coverage: 0, total: 0, avg: 0, rating: 0, outlets: new Set(), ratings: 0 };
      skuMap.set(r.item, s);
    }
    s.total += r.sales;
    s.ratings += r.rating;
    s.outlets.add(r.outlet);
  }
  const skus = [...skuMap.values()].map((s) => ({
    item: s.item, type: s.type, strict: s.strict,
    coverage: s.outlets.size, total: s.total,
    avg: s.total / Math.max(s.outlets.size, 1), // avg sales per outlet listing
    rating: s.ratings / Math.max(s.outlets.size, 1),
  }));

  // Visibility quartiles (cleaned visibility)
  const visSorted = rows.map((r) => r.vis).sort((a, b) => a - b);
  const q = (p: number) => visSorted[Math.min(visSorted.length - 1, Math.floor(p * visSorted.length))];
  const cuts = [q(0.25), q(0.5), q(0.75)];
  const bands: { name: string; avg: number; n: number }[] = QUARTILE_BANDS.map((name) => ({ name, avg: 0, n: 0 }));
  for (const r of rows) {
    const i = r.vis < cuts[0] ? 0 : r.vis < cuts[1] ? 1 : r.vis < cuts[2] ? 2 : 3;
    bands[i].n++;
    bands[i].avg += r.sales;
  }
  const visQuartiles = bands.map((b) => ({ band: b.name, listings: b.n, avg: b.n ? b.avg / b.n : 0 }));

  // Rating distribution
  const ratingMap = new Map<string, number>();
  for (const r of rows) {
    const k = r.rating.toFixed(1);
    ratingMap.set(k, (ratingMap.get(k) ?? 0) + 1);
  }
  const ratingBuckets = [...ratingMap.entries()]
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([rating, count]) => ({ rating, count }));

  // Correlations between Sales and continuous drivers
  const sales = rows.map((r) => r.sales);
  const corr = (label: string, xs: number[]) => ({ label, r: pearson(xs, sales) });
  const correlations = [
    corr("Item Visibility (cleaned)", rows.map((r) => r.vis)),
    corr("Item Visibility (raw)", rows.map((r) => r.visRaw)),
    corr("Item Weight (imputed)", rows.map((r) => r.weight)),
    corr("Rating", rows.map((r) => r.rating)),
    corr("Outlet Age", rows.map((r) => r.age)),
  ];

  return {
    filtered: rows,
    kpis,
    byType: segment(rows, (r) => r.type).sort((a, b) => b.total - a.total),
    byOutlet,
    byOutletType,
    byTier: segment(rows, (r) => r.tier).sort((a, b) => b.total - a.total),
    bySize: segment(rows, (r) => r.size).sort((a, b) => b.total - a.total),
    byFatStrict: segment(rows, (r) => r.strict).sort((a, b) => b.total - a.total),
    bySuper: segment(rows, (r) => r.sup).sort((a, b) => b.total - a.total),
    byYear: segment(rows, (r) => String(r.year)).sort((a, b) => Number(a.key) - Number(b.key)),
    ratingBuckets,
    correlations,
    visQuartiles,
    skus,
    outletTypeGap,
  };
}

/* ---------------------------- CSV export ---------------------------- */

const csvEscape = (v: string | number): string => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Canonical BlinkIT column names so exports round-trip through parseBlinkitCsv. */
const EXPORT_COLS: [keyof BlinkitRow, string][] = [
  ["item", "Item Identifier"],
  ["type", "Item Type"],
  ["fat", "Item_Fat_Clean"],
  ["strict", "Item_Fat_Strict"],
  ["sup", "Item_Super_Category"],
  ["outlet", "Outlet Identifier"],
  ["otype", "Outlet Type"],
  ["tier", "Outlet Location Type"],
  ["size", "Outlet_Modal_Size"],
  ["year", "Outlet Establishment Year"],
  ["age", "Outlet_Age"],
  ["sales", "Sales"],
  ["rating", "Rating"],
  ["vis", "Item Visibility"],
  ["visRaw", "Item_Visibility_Raw"],
  ["weight", "Item Weight"],
];

export function exportCsv(rows: BlinkitRow[]): string {
  const lines = [EXPORT_COLS.map(([, name]) => csvEscape(name)).join(",")];
  for (const r of rows) lines.push(EXPORT_COLS.map(([key]) => csvEscape(r[key])).join(","));
  return `${lines.join("\n")}\n`;
}
