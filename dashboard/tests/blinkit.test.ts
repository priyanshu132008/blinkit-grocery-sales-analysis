import { readFileSync } from "fs";
import path from "path";

import { describe, expect, it } from "vitest";

import {
  BlinkitRow,
  CSV_HEADER,
  EMPTY_FILTERS,
  computeDashboard,
  exportCsv,
  filterRows,
  formatInr,
  formatLakh,
  parseBlinkitCsv,
  parseCsvRows,
} from "@/lib/blinkit";

const csv = readFileSync(path.join(__dirname, "../src/data/blinkit_cleaned.csv"), "utf8");
const rows = parseBlinkitCsv(csv);

describe("CSV parsing", () => {
  it("parses the cleaned dataset with row counts and schema intact", () => {
    expect(rows).toHaveLength(8523);
    const header = parseCsvRows(csv)[0];
    for (const c of CSV_HEADER) expect(header).toContain(c);
  });

  it("preserves values with quotes and commas", () => {
    const parsed = parseCsvRows('a,"b, ""x"", y",c\n1,"2, 3",3\n');
    expect(parsed).toEqual([
      ["a", 'b, "x", y', "c"],
      ["1", "2, 3", "3"],
    ]);
  });

  it("maps cleaned derived columns onto typed rows", () => {
    const first = rows[0];
    expect(typeof first.item).toBe("string");
    expect(first.sup).toBe(first.item.slice(0, 2) === "NC" ? "Non-Consumable" : first.sup);
    expect(["Low Fat", "Regular", "Non-Edible"]).toContain(first.strict);
  });
});

describe("KPI reconciliation (unfiltered slice = whole dataset)", () => {
  const d = computeDashboard(rows);

  it("reconciles to the verified ground truth", () => {
    expect(+d.kpis.total.toFixed(2)).toBe(1201681.49);
    expect(+d.kpis.avg.toFixed(2)).toBe(140.99);
    expect(d.kpis.listings).toBe(8523);
    expect(d.kpis.skus).toBe(1559);
    expect(d.kpis.outlets).toBe(10);
    expect(+d.kpis.avgRating.toFixed(2)).toBe(3.97);
  });

  it("segments partition the dataset exactly", () => {
    for (const seg of [d.byType, d.byOutlet, d.byOutletType, d.byTier, d.bySize, d.byFatStrict, d.bySuper]) {
      expect(seg.reduce((a, s) => a + s.listings, 0)).toBe(8523);
    }
    for (const seg of [d.byType, d.byOutlet, d.byOutletType, d.byTier, d.bySize]) {
      expect(+seg.reduce((a, s) => a + s.total, 0).toFixed(2)).toBe(1201681.49);
    }
    expect(d.byType).toHaveLength(16);
    expect(d.byOutlet).toHaveLength(10);
    expect(d.byOutletType).toHaveLength(4);
  });

  it("outlets are never split by mixed outlet-size tags", () => {
    const ids = new Set(d.byOutlet.map((s) => s.key));
    expect(ids.has("OUT010")).toBe(true);
    expect(ids.has("OUT017")).toBe(true);
    expect(ids.has("OUT045")).toBe(true);
    expect(d.byOutlet).toHaveLength(10);
  });

  it("quantifies the breadth-vs-velocity format gap", () => {
    expect(d.outletTypeGap).not.toBeNull();
    const gap = d.outletTypeGap!;
    expect(Math.round(gap.smPerStore)).toBe(131218);
    expect(Math.round(gap.gsPerStore)).toBe(75970);
    expect(Math.round(gap.smListingsPerStore)).toBe(930);
    expect(Math.round(gap.gsListingsPerStore)).toBe(542);
    expect(Math.round(gap.smPerStore - gap.gsPerStore)).toBe(55248);
  });

  it("matches the published Pearson correlations within 1e-3", () => {
    const byLabel = new Map(d.correlations.map((c) => [c.label, c.r]));
    expect(Math.abs(byLabel.get("Item Visibility (cleaned)")! + 0.006)).toBeLessThan(1e-3);
    expect(Math.abs(byLabel.get("Item Weight (imputed)")! - 0.026)).toBeLessThan(1e-3);
    expect(Math.abs(byLabel.get("Rating")! - 0.0113)).toBeLessThan(1e-3);
    expect(Math.abs(byLabel.get("Outlet Age")! - 0.0007)).toBeLessThan(1e-3);
  });
});

describe("filtering + KPI coherence", () => {
  it("empty filters pass through all rows", () => {
    expect(filterRows(rows, EMPTY_FILTERS)).toHaveLength(8523);
  });

  it("an establishment-year filter narrows to that cohort", () => {
    const y = filterRows(rows, { ...EMPTY_FILTERS, year: "2018" });
    expect(y.length).toBeGreaterThan(0);
    expect(new Set(y.map((r) => r.year))).toEqual(new Set([2018]));
  });

  it("a grocery-store filter narrows to its outlets and listings", () => {
    const gs = filterRows(rows, { ...EMPTY_FILTERS, otype: "Grocery Store" });
    expect(gs.length).toBeGreaterThan(0);
    expect(new Set(gs.map((r) => r.otype))).toEqual(new Set(["Grocery Store"]));
    expect(gs.length).toBeLessThan(8523);
  });
});

describe("CSV export serialization", () => {
  it("emits header + one row per record with escaped fields", () => {
    const sample: BlinkitRow[] = [
      {
        item: 'FD"A,1', type: "Frozen Foods", fat: "Low Fat", strict: "Low Fat", sup: "FD",
        outlet: "OUT035", otype: "Supermarket Type1", tier: "Tier 2", size: "Small",
        year: 2017, age: 9, sales: 123.45, rating: 4, vis: 0.01, visRaw: 0.01, weight: 10,
      },
    ];
    const out = exportCsv(sample);
    const lines = out.trimEnd().split("\n");
    expect(lines).toHaveLength(2);
    const header = parseCsvRows(lines[0])[0];
    expect(header).toContain("Sales");
    expect(header).toContain("Item Identifier");
    expect(parseCsvRows(lines[1])[0][0]).toBe('FD"A,1');
  });

  it("round-trips the full filtered slice row-for-row", () => {
    const slice = filterRows(rows, { ...EMPTY_FILTERS, tier: "Tier 2" });
    const back = parseBlinkitCsv(exportCsv(slice));
    expect(back).toHaveLength(slice.length);
    expect(+back.reduce((a, r) => a + r.sales, 0).toFixed(2)).toBe(+slice.reduce((a, r) => a + r.sales, 0).toFixed(2));
  });
});

describe("formatters", () => {
  it("formats Indian grouping and lakh", () => {
    expect(formatInr(131217.79253095)).toBe("1,31,217.79");
    expect(formatInr(1201681.49)).toBe("12,01,681.49");
    expect(formatInr(72.87)).toBe("72.87");
    expect(formatLakh(1201681.49)).toBe("₹12.02 L");
  });
});
