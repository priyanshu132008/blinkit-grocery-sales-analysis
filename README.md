# BlinkIT Grocery Sales Analysis Dashboard

**Student:** Priyanshu Sawant | **Tool used:** Next.js (Interactive Web BI Dashboard), Python / Pandas & Jupyter, NVIDIA NIM AI Analyst, Excel / openpyxl (Formula-Linked Companion Workbook)

🔗 **Live Interactive Dashboard:** [https://blinkit-grocery-sales-analysis-13.netlify.app/](https://blinkit-grocery-sales-analysis-13.netlify.app/)

Every KPI on the dashboard is **dynamically calculated from the dataset** (never hardcoded), **reconciled by automated tests** (34 pytest + 28 vitest), and **cross-filters live** across all six slicers — every card, chart, table, and AI answer recomputes from the active slice. All values below reconcile exactly to the audited dataset: **₹ (Indian Rupees), reported in Lakhs (L)** — one currency unit throughout.

![Dashboard](screenshots/dashboard.png)

## Repository Structure

```text
├── README.md                                # This submission document
├── requirements.txt                         # Python dependencies (Track A)
├── data/
│   ├── raw/BlinkIT Grocery Data.xlsx        # Untouched raw dataset (8,523 rows × 12 cols)
│   └── processed/blinkit_cleaned.csv        # Cleaned dataset + engineered fields (exported by src/)
├── notebooks/
│   └── blinkit_grocery_sales_analysis.ipynb # Executed Jupyter notebook (Objectives 1–4)
├── src/                                     # data_cleaning · analytics · charts · report_pdf
├── reports/
│   ├── BlinkIT_Executive_Report.pdf         # Automated executive PDF report
│   └── figures/                             # 8 × 300-DPI PNG charts
├── tests/
│   └── test_pipeline.py                     # Pytest suite (34 tests)
├── screenshots/
│   ├── dashboard.png                        # Full-page overview capture (primary)
│   ├── dashboard.pdf                        # Full-page dashboard PDF capture
│   ├── dashboard-products.png               # Products & Categories view capture
│   ├── dashboard-outlets.png                # Outlets & Geography view capture
│   └── dashboard-drivers.png                # Drivers & Data Audit view capture
└── dashboard/                               # Track B: Next.js + TS + Tailwind + NVIDIA NIM
    └── BlinkIT_Grocery_Sales_Dashboard.xlsx # Formula-linked Excel companion workbook (Star Schema + DAX parity)
```

## 1. Project overview

BlinkIT (quick-commerce grocery) sells 1,559 unique stock-keeping units (SKUs) across 10 outlets of different formats (Supermarket Types 1–3, Grocery Store) in Tier 1–3 cities. Management needs to know which categories, outlet formats, and city tiers actually drive its ₹12.02 L revenue — and whether shelf breadth, shelf visibility, weight, or customer ratings move per-item sales. This analysis answers those questions for retail-management decision-makers: which formats to scale, which categories to expand, and where data-capture quality is failing.

## 2. Dataset

- **Raw file (untouched):** `data/raw/BlinkIT Grocery Data.xlsx` — sheet `BlinkIT Grocery Data`, **8,523 rows × 12 columns** (each row = one item–outlet listing record).
- **Establishment-year span:** outlet establishment years **2011–2022** (no records for 2013, 2019, 2021).
- **Columns (12):** `Item Fat Content`, `Item Identifier`, `Item Type`, `Outlet Establishment Year`, `Outlet Identifier`, `Outlet Location Type`, `Outlet Size`, `Outlet Type`, `Item Visibility`, `Item Weight`, `Sales`, `Rating`.
- **Sales range:** ₹31.29 – ₹266.89 per listing (median ₹143.01).

Every section of the brief is addressed live on the dashboard: KPI strip + establishment cohort trend (**Objective 1**), data-quality before/after audit (**Objective 2**), outlet-type / tier / category driver analysis (**Objective 3**), and quantified recommendations with correlation evidence (**Objective 4**).

## 3. Data preparation

All checks were computed programmatically in `src/data_cleaning.py`; every figure below is exact.

| Check | Finding | Treatment |
| --- | --- | --- |
| Missing Item Weight | **1,463 rows (17.17%)** — 100% concentrated in OUT027 (935) + OUT019 (528) | Imputed via **SKU-level mean** (`Item Identifier`), fallback **Item Type mean**; 0 nulls remain |
| Exact duplicate rows | **0** | None — 8,523 rows preserved |
| Duplicate (Item, Outlet) key pairs | **0** | None |
| Zero Item Visibility | **526 rows (6.17%)** (max real visibility = 0.3284) | Imputed via **SKU-level non-zero mean**, fallback category mean; raw values preserved in `Item_Visibility_Raw` for before/after comparison |
| Item Fat Content labels | **5 raw variants** — `Low Fat`, `low fat`, `LF`, `Regular`, `reg` | Standardized to **Low Fat (5,517)** / Regular (3,006) |
| Data types | Numeric (`Sales`, `Rating`, `Item Weight`, `Item Visibility`, `Outlet Establishment Year`) and categorical fields validated | Consistent dtypes across the pipeline |

**Derived fields created:** `Item_Fat_Clean` (standardized), `Item_Fat_Clean_Strict` (Non-Edible for non-consumables), `Item_Super_Category` (from SKU prefix — Food 6,125 · Non-Consumable 1,599 · Drinks 799), `Item_Visibility_Raw` (audit trail), `Outlet_Age`. The original raw file in `data/raw/` was **never modified**; all outputs go to `data/processed/`.

## 4. KPI definitions

| KPI | Formula | Unit | Global reconciled value |
| --- | --- | --- | --- |
| Total Sales | `sum(Sales)` | ₹ (reported in L: value ÷ 100,000) | **₹12.02 L** (₹1,201,681.49) |
| Average Sales per Item | `Total Sales ÷ number of listing records` | ₹ | **₹140.99** (median ₹143.01, range ₹31.29–₹266.89) |
| Number of Items (listings) | row count of active slice | count | **8,523** |
| Unique SKUs | `nunique(Item Identifier)` | count | **1,559** |
| Categories | `nunique(Item Type)` | count | **16** |
| Active Outlets | `nunique(Outlet Identifier)` | count | **10** |
| Average Customer Rating | `mean(Rating)` | 1.0–5.0 scale | **3.97** (median 4.0) |
| Segment Sales Share | `segment sum(Sales) ÷ Total Sales × 100` | % | Supermarket Type1 **65.5%** · Tier 3 **39.3%** · Low Fat **64.6%** |
| Avg Sales in Segment | `segment sum(Sales) ÷ segment record count` | ₹ | e.g. Tier 2 ₹141.17 · Household ₹149.42 |
| Store Breadth (listings/store) | `listings in format ÷ outlets in format` | listings | Supermarkets ~**930** · Grocery Stores ~**542** |
| Revenue per Store | `format sum(Sales) ÷ outlets in format` | ₹ | Supermarkets **₹1,31,217.79** · Grocery Stores **₹75,969.58** (gap ₹55,248) |
| Driver correlation | Pearson `r(Sales, driver)` | −1…+1 | Visibility −0.006 · Weight +0.026 · Rating +0.011 · Store age +0.001 |

Every dashboard card, chart, and table computes these on the **active filtered slice**; with all slicers at "All", values reconcile exactly to the right-hand column.

## 5. Dashboard preview

![Dashboard](screenshots/dashboard.png)

- **Live Interactive Dashboard:** [https://blinkit-grocery-sales-analysis-13.netlify.app/](https://blinkit-grocery-sales-analysis-13.netlify.app/)
- **[Download Dashboard PDF](screenshots/dashboard.pdf)** — full-page capture of the Overview view.
- **[Executive PDF Report (automated, Python)](reports/BlinkIT_Executive_Report.pdf)**
- Secondary tab captures: [Products & Categories](screenshots/dashboard-products.png) · [Outlets & Geography](screenshots/dashboard-outlets.png) · [Drivers & Data Audit](screenshots/dashboard-drivers.png)
- Animated demo: [docs/dashboard-demo.gif](docs/dashboard-demo.gif)

## 6. Key findings

1. **Supermarket Type1 is the revenue engine — 65.5% of all sales (₹7,87,549.89 from 5,577 listings across 6 outlets).** The other three formats each sit near ₹1.3 L. For BlinkIT's retail strategy, the format mix itself is the biggest lever: scaling the Type1 footprint directly scales revenue.
2. **The format gap is shelf breadth, not sales quality — supermarkets stock ~930 listings/store (avg ₹1,31,217.79 per store) vs ~542 in Grocery Stores (₹75,969.58).** Per-listing velocity is virtually identical (₹141.21 vs ₹140.29). OUT019, a Grocery Store at ₹0.74 L, trails every supermarket despite comparable per-item performance. Assortment expansion, not marketing against low ratings, closes the ₹55,248 per-store gap.
3. **Tier 3 leads volume (₹4,72,133.03, 39.3% share) but Tier 2 is the most efficient market (₹141.17 per listing, ₹3,93,150.65).** Tier 1 is the smallest market (₹3,36,397.81) with no velocity premium (₹140.87) — premium-city presence is not currently paying a premium.
4. **Low Fat items drive 64.6% of revenue (₹7,76,319.69) vs Regular 35.4% (₹4,25,361.80),** with nearly identical per-listing averages (₹140.71 vs ₹141.50) — health-conscious share is a mix effect, not a pricing effect. Non-consumables (NC prefix) add 18.8% with the highest rating (3.99).
5. **Fruits & Vegetables (₹1,78,124.08) and Snack Foods (₹1,75,433.92) are the top categories — together 29.4% of revenue;** Household has the highest velocity (₹149.42) and Seafood the smallest footprint (₹9,077.87). Customer rating is a near-flat 3.97 mean (76% of listings at 4.0+); rating (+0.011), shelf visibility (−0.006), weight and store age are all uncorrelated with sales (|r| ≤ 0.026) — assortment structure, not these factors, drives performance.

## 7. Recommendations

1. **Scale the assortment-breadth model of Supermarket Type1** — replicate its ~930-SKU shelf into the 2 Grocery Stores (OUT010, OUT019), prioritizing high-velocity categories (Household ₹149.42/listing, Dairy ₹148.50, Snack Foods ₹146.19); lifting one grocery store to supermarket breadth is worth ~₹55,000 per store on the observed economics.
2. **Double down on Tier 2 velocity and Tier 3 volume** — Tier 2 (₹141.17/listing) is the efficiency benchmark to replicate in Tier 1's larger-format stores; Tier 3's 39.3% revenue share justifies first call on new-store expansion.
3. **Fix data-capture and placement at the source** — 526 SKUs (6.2%) were listed with zero visibility in the source capture, and after correction visibility still doesn't predict sales, so re-allocate shelf/e-com placement effort towards the proven drivers (category mix and format breadth) while auditing the zero-visibility intake; standardize Item Weight intake at OUT027/OUT019 (100% of their rows were missing) so future analyses aren't built on 17% imputed data.

## 8. How to use the dashboard

- **Four analytics views (sidebar):** Overview & Trends — KPI strip, executive insights, establishment-cohort sales + rating distribution, super-category cards · Products & Categories — all 16 category bars, fat-segment split, searchable top-46 SKU leaderboard (of 1,559), category summary · Outlets & Geography — outlet leaderboard, outlet-type/tier/size breakdowns, breadth-vs-velocity quadrant · Drivers & Data Audit — before/after data-quality table, correlation cards, visibility-quartile readout.
- **Six live slicers (header):** Outlet Type · City Tier · Outlet Size · Item Type · Fat Content · Establishment Year — every KPI card, chart, table, and AI answer recomputes instantly on the filtered slice; "Showing X of 8,523 listings" confirms the active slice.
- **AI Business Analyst (Ask AI Analyst, top right):** NVIDIA NIM (`nvidia/nemotron-3.5-super-vl-120b-a12b`) grounded on all 8,523 rows of the active slice — answers questions in ₹ on any category, outlet, tier, year, or SKU, with schema-boundary awareness.
- **One-click exports:** **Export CSV** (the active filtered slice) and dashboard **PDF report** from the AI drawer; footer of every view reconciles the active slice's totals.
- **Formula-linked Excel companion workbook — `dashboard/BlinkIT_Grocery_Sales_Dashboard.xlsx`:** mirrors the live dashboard in pure Excel — 6 data-validation slicers (same options as the web app), 7 KPI cards computed by `SUMIFS`/`COUNTIFS`/`AVERAGEIFS` on the 8,523-row `Data` tab (raw 12 columns + Excel-formula helper columns for fat standardization, SKU/type-mean weight & visibility imputation, and modal outlet size), 7 native charts, plus `Outlets_&_Categories` (establishment-year sales trend, tier × super-category matrices) and a `KPI_Formula_Audit` tab reconciling every KPI against `dashboard_aggregates.json` (Diff = 0.00). Tab list: `Dashboard`, `Outlets_&_Categories`, `Data`, `Star_Schema_&_DAX`, `KPI_Formula_Audit`, `Lookups`. A `.pbix` is deliberately **not** provided — Power BI binary models cannot be safely built on macOS — so reviewers should open the `Star_Schema_&_DAX` tab for full Power BI parity: 4-table star schema (Fact 8,523 · Dim_Outlet 10 · Dim_Item 1,559 · Dim_Item_Type 16), single-direction 1:* relationships, Power Query M logic, and all 9 DAX measures with Excel equivalents. Rebuilt by `python -m src.build_excel_dashboard`.
- **Data integrity guard:** outlets are always grouped strictly by `Outlet Identifier` with the modal size — never split across mixed size tags (OUT010/OUT017/OUT045).

**Local setup (Python track):**
```bash
pip install -r requirements.txt
python -m src.data_cleaning && python -m src.analytics && python -m src.charts && python -m src.report_pdf
pytest -v   # 34 tests
```

**Local setup (Dashboard):**
```bash
cd dashboard && npm install
cp .env.example .env   # add NVIDIA_API_KEY
npm run dev            # http://localhost:3000
npm test               # 28 tests · npm run build for production
```

## 9. Limitations

- **Snapshot dataset** — 8,523 listing-level records with no transaction dates or order timestamps; all trends are by establishment cohort (2011–2022), not by sales date.
- **Revenue-only view** — no margin, cost, or profit fields, and per-listing `Sales` are listed-value aggregates, not units sold; there is also no customer-level data (retention, baskets, purchase frequency), so insights are listing/outlet-level only.
- **Imputed fields** — 17.17% of Item Weight (all in OUT027 + OUT019) and 6.17% of Item Visibility were imputed, and cleaned visibility shows no correlation with sales; weight-based analysis carries that imputation.

---

*All figures reconcile to the verified ground truth: ₹1,201,681.49 total · 8,523 records · 1,559 SKUs · 16 categories · 10 outlets · 3.97★ — computed live by [src/analytics.py](src/analytics.py) and certified by the [pytest suite](tests/test_pipeline.py).*
