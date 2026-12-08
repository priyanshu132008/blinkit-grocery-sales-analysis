import { jsPDF } from "jspdf";

import { AuditDoc, BlinkitRow, Dashboard, EMPTY_FILTERS, Filters, formatInr } from "@/lib/blinkit";
import { filterSummary } from "@/lib/analystContext";

const INR = (v: number) => `Rs. ${formatInr(v)}`;

interface ChatMsg { role: "user" | "assistant"; content: string }

/** Multi-page executive PDF: scope, 6 KPIs, segment tables, and AI analysis. */
export function generateExecutivePdf(
  d: Dashboard,
  filters: Filters,
  audit: AuditDoc,
  chat: ChatMsg[],
): void {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  const M = 15;
  const usable = W - M * 2;
  let y = 20;

  // Blinkit header band: yellow strip + charcoal title + green subline.
  doc.setFillColor(248, 203, 69).rect(0, 0, W, 24, "F");
  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(31);
  doc.text("BlinkIT Grocery Sales Analytics — Executive Report", M, 12);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(12, 131, 31);
  doc.text("Prepared by Priyanshu (SapphireIQ) | Generated from the active dashboard slice", M, 19);
  y = 32;
  doc.setTextColor(0);

  const line = (text: string, opts?: { bold?: boolean; size?: number; gap?: number }) => {
    doc.setFont("helvetica", opts?.bold ? "bold" : "normal").setFontSize(opts?.size ?? 9.5);
    const rows = doc.splitTextToSize(text, usable);
    for (const r of rows) {
      if (y > 282) { doc.addPage(); y = 20; }
      doc.text(r, M, y);
      y += opts?.gap ?? 4.6;
    }
    y += 1.5;
  };

  line(`Filter scope: ${filterSummary(filters, d.filtered)}`, { bold: true });
  y += 2;

  const k = d.kpis;
  const kpiRows = [
    ["Total Sales", INR(k.total)],
    ["Avg Sales / Listing", INR(k.avg)],
    ["Active Listings", k.listings.toLocaleString()],
    ["Unique SKUs", k.skus.toLocaleString()],
    ["Active Outlets", String(k.outlets)],
    ["Avg Customer Rating", `${k.avgRating.toFixed(2)} / 5.0`],
  ];
  line("Headline KPIs", { bold: true, size: 12 });
  for (const [k2, v] of kpiRows) line(`• ${k2}: ${v}`);

  if (d.outletTypeGap) {
    y += 2;
    line("Breadth vs. velocity (format gap)", { bold: true, size: 12 });
    line(
      `Supermarkets average ${INR(d.outletTypeGap.smPerStore)} per store with ~` +
        `${d.outletTypeGap.smListingsPerStore.toFixed(0)} listings/store; Grocery Stores average ` +
        `${INR(d.outletTypeGap.gsPerStore)} with ~${d.outletTypeGap.gsListingsPerStore.toFixed(0)} — a ~` +
        `${Math.round(d.outletTypeGap.smPerStore - d.outletTypeGap.gsPerStore).toLocaleString()} gap driven by ` +
        `assortment breadth, not per-listing velocity.`,
    );
  }

  y += 2;
  line("Top categories in slice", { bold: true, size: 12 });
  for (const s of d.byType.slice(0, 8)) {
    line(`• ${s.key}: ${INR(s.total)} (${s.listings.toLocaleString()} listings, avg ${INR(s.avg)})`);
  }

  y += 2;
  line("Top outlets in slice", { bold: true, size: 12 });
  for (const s of d.byOutlet.slice(0, 5)) {
    line(`• ${s.key}: ${INR(s.total)} (${s.listings.toLocaleString()} listings)`);
  }

  y += 2;
  line("Data reliability audit (Objective 2)", { bold: true, size: 12 });
  const raw = audit.raw_audit;
  line(
    `${raw.missing_values["Item Weight"].count.toLocaleString()} missing weights imputed (SKU mean, type-mean ` +
      `fallback); ${raw.duplicates.exact_duplicate_rows} exact duplicates; ` +
      `${raw.zero_visibility.count.toLocaleString()} zero-visibility rows fixed; ` +
      `${raw.item_fat_content_raw.unique_values.length} fat-content variants standardized + Non-Edible NC tagging.`,
  );

  if (chat.length) {
    y += 2;
    line("AI Business Analyst transcript", { bold: true, size: 12 });
    for (const m of chat) {
      line(`${m.role === "user" ? "Q" : "A"}: ${m.content}`, {
        bold: m.role === "user",
        gap: 4.2,
      });
    }
  }

  // Footer page numbers
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(120);
    doc.text(`Page ${p} of ${pages} | BlinkIT Grocery Sales Analytics — SapphireIQ`, W / 2, 292, { align: "center" });
  }

  doc.save("blinkit-executive-report.pdf");
}
