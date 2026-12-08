"use client";

import { useState } from "react";

import { AuditDoc, Dashboard } from "@/lib/blinkit";

import { DriversView } from "./DriversView";
import { OutletsView } from "./OutletsView";
import { ProductsView } from "./ProductsView";

/* Deep Objectives & Audit view: SKU search table, Objective 2 before/after
   reliability table, and correlation diagnostics — tabs over the three deep views. */
const TABS = [
  { id: "products", label: "SKU Search & Categories" },
  { id: "outlets", label: "Outlets & Geography" },
  { id: "audit", label: "Objective 2 & Drivers" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function DeepView({ d, audit }: { d: Dashboard; audit: AuditDoc }) {
  const [tab, setTab] = useState<TabId>("products");
  return (
    <div className="space-y-4 p-4 pb-10 sm:p-6">
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              t.id === tab ? "bg-ink text-yellowSoft" : "border border-line bg-surface hover:bg-surfaceAlt"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "products" && <ProductsView d={d} />}
      {tab === "outlets" && <OutletsView d={d} />}
      {tab === "audit" && <DriversView d={d} audit={audit} />}
    </div>
  );
}
