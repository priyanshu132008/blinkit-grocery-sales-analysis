# BlinkIT Grocery Sales Analysis — Python Analytics + AI Executive Dashboard

**Python/Pandas analytics suite + a live Blinkit-branded Next.js dashboard with an NVIDIA NIM AI Business Analyst — one dataset, two tracks, every number reconciled.**

![BlinkIT dashboard demo](docs/dashboard-demo.gif)

🔗 **Live Dashboard:** [https://blinkit-grocery-sales-analysis-13.netlify.app/](https://blinkit-grocery-sales-analysis-13.netlify.app/) · 📓 **Notebook:** [notebooks/blinkit_grocery_sales_analysis.ipynb](notebooks/blinkit_grocery_sales_analysis.ipynb) · 📄 **PDF Report:** [reports/BlinkIT_Executive_Report.pdf](reports/BlinkIT_Executive_Report.pdf)

![Python](https://img.shields.io/badge/Python_3-Analytics-blue?logo=python&logoColor=white) ![Pandas](https://img.shields.io/badge/Pandas_•_NumPy-Data_Core-150458?logo=pandas&logoColor=white) ![Jupyter](https://img.shields.io/badge/Jupyter-Executed_Notebook-F37626?logo=jupyter&logoColor=white) ![Next.js](https://img.shields.io/badge/Next.js_14--TypeScript-Dashboard-000000?logo=next.js&logoColor=white) ![NVIDIA](https://img.shields.io/badge/NVIDIA_NIM-AI_Analyst-76B900?logo=nvidia&logoColor=white) ![tests](https://img.shields.io/badge/pytest-34_passed-green) ![tests](https://img.shields.io/badge/vitest-28_passed-green) ![Netlify](https://img.shields.io/badge/Netlify-Live-00C7B7?logo=netlify&logoColor=white)

Prepared for **Priyanshu (Data Analyst, SapphireIQ)** — evaluating BlinkIT grocery sales across **8,523 item–outlet records**, **1,559 unique SKUs**, **16 product categories**, and **10 outlets** in Tier 1–3 cities (Objectives 1–4, Tasks 1.1–4.4).

---

## ✅ Verified KPIs (every dashboard figure is computed live — zero hardcoding)

| Metric | Value |
| --- | --- |
| Total Sales | **₹12.02 L** (₹1,201,681.49) |
| Avg Sales / Listing | **₹140.99** (median ₹143.01 · range ₹31.29–₹266.89) |
| Listings / SKUs / Categories | 8,523 · 1,559 · 16 |
| Store Network | 10 outlets · 4 outlet types · 3 tiers · est. 2011–2022 |
| Avg Customer Rating | **3.97 / 5.0** (median 4.0) |
| Top Categories | Fruits & Vegetables ₹1,78,124 + Snack Foods ₹1,75,434 = **29.4%** of revenue · Household fastest at ₹149.42/listing |
| Outlet & Tier Leaders | Supermarket Type1 = **65.5%** (₹7,87,549) · Tier 3 tops volume (₹4,72,133) · Tier 2 tops velocity (₹141.17) · OUT035 top store (₹1,33,103) vs OUT019 (₹73,807) |
| 🔑 Breadth vs. Velocity | Supermarkets avg **₹1,31,217/store** vs Grocery Stores ₹75,969 (₹55,248 gap) — driven by shelf breadth (~930 vs ~542 SKUs/store); per-SKU velocity (~₹140–142) is identical and uncorrelated ( \|r\| ≤ 0.026) with visibility, weight, rating, or store age |

## 🧹 Data Reliability Audit (Objective 2)

| Check | Before | After |
| --- | --- | --- |
| Missing Item Weight | 1,463 rows (17.2%), 100% in OUT027 + OUT019 | Imputed SKU mean → category mean; 0 nulls remain |
| Duplicates | 0 exact · 0 (Item, Outlet) key pairs | 8,523 rows preserved |
| Zero Visibility | 526 rows (6.2%) | SKU non-zero mean imputed; raw column preserved |
| Fat Content | 5 raw variants (LF, reg, low fat…) | Standardized to Low Fat 64.6% / Regular 35.4% + Non-Edible (NC) tagging |

## 🐍 Track A — Python · Jupyter · Matplotlib/Seaborn

Executed notebook (Objectives 1–4), 300-DPI chart suite, and automated executive PDF:

![Sales by category](reports/figures/01_sales_by_category.png)
![Breadth vs velocity](reports/figures/08_breadth_vs_velocity_quadrant.png)

Quantified recommendations (Task 4.4): expand supermarket assortment breadth, replicate Tier-2 velocity in Tier-1, standardize OUT027/OUT019 weight data capture, and prioritize high-velocity niches (Household, Dairy).

## ⚡ Track B — Blinkit-Branded AI Dashboard (`dashboard/`)

Live at [blinkit-grocery-sales-analysis-13.netlify.app](https://blinkit-grocery-sales-analysis-13.netlify.app):

- **Blinkit identity:** Yellow `#F8CB45` · Green `#0C831F`/`#54B226` · Charcoal `#1F1F1F`, official `blinkit` wordmark, Plus Jakarta Sans + Inter with tabular numerals, light/dark theme toggle.
- **4 analytics views:** Overview & Trends (cohort + rating charts, super-category cards), Products & Categories, Outlets & Geography, Drivers & Data Audit.
- **6 live slicers** in the header: Outlet Type · City Tier · Outlet Size · Item Type · Fat Content · **Establishment Year** (new) — every KPI, chart, table, and AI answer recomputes instantly from the filtered slice.
- **Interactive Blinkit-brand charts** (Recharts) with direct ₹ data labels and Indian digit grouping (`₹1,31,217.79` / `₹12.02 L`).
- **AI Business Analyst (NVIDIA NIM — `nvidia/nemotron-3.5-super-vl-120b-a12b`):** question-aware entity matcher (SKU ids like `FDU12`, outlet ids, years, categories) over all **8,523 rows** → grounded `matchedRecords` in the prompt; answers any category/outlet/tier/year/SKU question in ₹, with schema-boundary awareness (clarifies there are no daily order dates, profit/COGS or return columns).
- **One-click exports:** filtered-slice CSV + multi-page executive PDF (jsPDF) with the Blinkit yellow header band.
- **Data integrity guard:** outlets always grouped by `Outlet Identifier` with modal size — never split by mixed size tags (OUT017/OUT045/OUT010).

## 📂 Repository Structure

```text
├── data/            raw xlsx + cleaned CSV (8,523 × 19 after enrichment)
├── notebooks/       executed Jupyter notebook (Objectives 1–4)
├── src/             data_cleaning · analytics · charts · report_pdf
├── reports/         300-DPI PNG figures + BlinkIT_Executive_Report.pdf
├── tests/           pytest suite (34 tests)
└── dashboard/       Next.js 14 + TS + Tailwind + NVIDIA NIM (28 vitest tests)
```

## 🚀 Local Setup

**Track A (Python)**
```bash
pip install -r requirements.txt
python -m src.data_cleaning && python -m src.analytics && python -m src.charts && python -m src.report_pdf
pytest -v        # 34 tests
```

**Track B (Dashboard)**
```bash
cd dashboard && npm install
cp .env.example .env   # add NVIDIA_API_KEY
npm run dev            # http://localhost:3000
npm test               # 28 tests · npm run build for production
```

**Netlify (already live):** site `dashboard/` — build `npm run build`, publish `.next`, `@netlify/plugin-nextjs`, env vars `NVIDIA_API_KEY` + `NVIDIA_MODEL`.

---

*All KPIs reconcile to the verified ground truth: ₹1,201,681.49 · 8,523 records · 1,559 SKUs · 10 outlets · 3.97★.*
