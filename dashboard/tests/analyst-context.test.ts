import { readFileSync } from "fs";
import path from "path";

import { describe, expect, it } from "vitest";

import { EMPTY_FILTERS, computeDashboard, filterRows, parseBlinkitCsv } from "@/lib/blinkit";
import { SYSTEM_PROMPT, buildDatasetContext, matchRecords } from "@/lib/analystContext";

const csv = readFileSync(path.join(__dirname, "../src/data/blinkit_cleaned.csv"), "utf8");
const rows = parseBlinkitCsv(csv);
const d = computeDashboard(rows);

describe("KPI reconciliation via the AI context (ground truth)", () => {
  const ctx = JSON.parse(buildDatasetContext(rows, rows, EMPTY_FILTERS, d, "overview"));
  it("carries the verified dataset figures", () => {
    expect(ctx.headlineKpis.totalSales).toBe(1201681.49);
    expect(ctx.headlineKpis.avgSalesPerListing).toBe(140.99);
    expect(ctx.headlineKpis.listings).toBe(8523);
    expect(ctx.headlineKpis.uniqueSkus).toBe(1559);
    expect(ctx.headlineKpis.outlets).toBe(10);
    expect(ctx.headlineKpis.avgRating).toBeCloseTo(3.97, 2);
  });

  it("covers every requestable dimension", () => {
    expect(ctx.categories16).toHaveLength(16);
    expect(ctx.outlets).toHaveLength(10);
    expect(ctx.outlets[0]).toHaveProperty("establishmentYear");
    expect(ctx.establishmentCohorts).toHaveLength(new Set(rows.map((r) => r.year)).size);
    expect(ctx.outletTypes).toHaveLength(4);
    expect(ctx.ratingDistribution.length).toBeGreaterThan(0);
    expect(ctx.visibilityQuartiles).toHaveLength(4);
    expect(ctx.correlations).toHaveLength(5);
    expect(ctx.topSkus).toHaveLength(20);
    expect(SYSTEM_PROMPT).toContain("no daily order dates");
    expect(SYSTEM_PROMPT).toContain("Answer strictly");
  });
});

describe("question-aware entity matcher over all 8,523 rows", () => {
  it("resolves SKU ids like FDU12 to their outlet-level rows", () => {
    const m = matchRecords(rows, "How is FDU12 performing across outlets?");
    expect(m.skuIds).toContain("FDU12");
    expect(m.records.length).toBeGreaterThan(0);
    expect(m.records.length).toBeLessThanOrEqual(40);
    for (const r of m.records) expect(r.item).toBe("FDU12");
  });

  it("resolves outlet ids like OUT027 to that store's rows", () => {
    const m = matchRecords(rows, "What drives OUT027 sales?");
    expect(m.outletIds).toContain("OUT027");
    expect(m.records.length).toBeGreaterThan(0);
    for (const r of m.records) expect(r.outlet).toBe("OUT027");
  });

  it("rank 'worst/bottom' ascending and 'top' descending", () => {
    const best = matchRecords(rows, "top selling SKUs in 2018");
    expect(best.direction).toBe("top");
    expect(best.years).toEqual([2018]);
    const worst = matchRecords(rows, "which SKUs are the worst performers?");
    expect(worst.direction).toBe("bottom");
    const sales = worst.records.map((r: { sales: number }) => r.sales);
    expect([...sales].sort((a, b) => a - b)).toEqual(sales);
    expect(best.records.map((r: { sales: number }) => r.sales)[0]).toBeGreaterThanOrEqual(
      best.records.map((r: { sales: number }) => r.sales)[2],
    );
  });

  it("matches categories, outlet types and tiers from the question", () => {
    const m = matchRecords(rows, "How does Seafood sell in Grocery Store outlets in Tier 1?");
    const dims = m.entityMatches.map((e: { dimension: string }) => e.dimension);
    expect(dims).toContain("itemTypes");
    expect(dims).toContain("outletTypes");
    expect(dims).toContain("tiers");
    for (const r of m.records) {
      expect(["Seafood"]).toContain(r.itemType);
      expect(r.outletType).toBe("Grocery Store");
      expect(r.tier).toBe("Tier 1");
    }
  });
});

describe("slice scope flows into context", () => {
  it("filtered slices shrink the aggregates and keep matched records grounded", () => {
    const slice = filterRows(rows, { ...EMPTY_FILTERS, tier: "Tier 2" });
    const ctx = JSON.parse(
      buildDatasetContext(rows, slice, { ...EMPTY_FILTERS, tier: "Tier 2" }, computeDashboard(slice), "summary"),
    );
    expect(ctx.headlineKpis.listings).toBe(slice.length);
    expect(ctx.scope).toContain("Tier 2");
    expect(ctx.matchedRecords.records.length).toBeLessThanOrEqual(40);
  });
});
