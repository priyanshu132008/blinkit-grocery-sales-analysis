# CLAUDE.md — BlinkIT Grocery Sales Analysis (SapphireIQ)

## Project Overview & Dual-Track Architecture
This repository delivers **BlinkIT Grocery Sales Analysis** for **Ram (Data Analyst at SapphireIQ)** in two synchronized tracks powered by a single source of truth (`data/processed/blinkit_cleaned.csv`):
- **Track A (Core Python & Jupyter Analytics):** Python 3, Pandas, NumPy, Matplotlib, Seaborn, Jupyter Notebook (`notebooks/blinkit_grocery_sales_analysis.ipynb`), automated Executive PDF Report (`reports/BlinkIT_Executive_Report.pdf`), and `pytest` verification suite.
- **Track B (Interactive Web Dashboard on Netlify):** Next.js App Router + TypeScript + Tailwind CSS app inside `dashboard/` featuring interactive slicers, visual analytics, NVIDIA NIM (`z-ai/glm-5-3-flash`) AI Business Analyst, and client-side PDF report export.

## Repository Layout
```text
blinkit-grocery-sales-analysis/
├── CLAUDE.md
├── CONTEXT.md
├── README.md
├── requirements.txt
├── data/
│   ├── raw/BlinkIT Grocery Data.xlsx          # Untouched input file (8,523 rows x 12 cols)
│   └── processed/blinkit_cleaned.csv          # Cleaned dataset exported by src/data_cleaning.py
├── notebooks/
│   └── blinkit_grocery_sales_analysis.ipynb   # Executed narrative notebook covering Objectives 1–4
├── src/
│   ├── __init__.py
│   ├── data_cleaning.py                       # Objective 2: audit, standardization, imputation & export
│   ├── analytics.py                           # Objectives 1, 3 & 4: KPIs, drivers & statistical comparisons
│   ├── charts.py                              # 300-DPI Matplotlib & Seaborn chart generator
│   └── report_pdf.py                          # Automated executive PDF report generator
├── reports/
│   ├── figures/                               # High-DPI PNG charts (embedded in notebook, PDF & README)
│   └── BlinkIT_Executive_Report.pdf           # Management-ready PDF deliverable
├── tests/
│   └── test_pipeline.py                       # Pytest suite verifying row counts, cleaning & KPI math
└── dashboard/                                 # Track B: Next.js App Router + NVIDIA NIM AI Copilot
Verified Baseline Ground Truth (Must Reconcile Exactly)
All scripts, notebook cells, PDF reports, and dashboard widgets must reconcile to these exact dataset figures (8,523 records, 12 columns, sheet 'BlinkIT Grocery Data'):
Total Sales: ₹12.02 L (1,201,681.49)
Average Sales per Record: 140.99 (min: 31.29, median: 143.01, max: 266.89)
Total Records: 8,523 | Unique SKUs (Item Identifier): 1,559 | Categories (Item Type): 16
Outlets (Outlet Identifier): 10 (OUT010, OUT013, OUT017, OUT018, OUT019, OUT027, OUT035, OUT045, OUT046, OUT049)
Outlet Types (4): Supermarket Type1 (5,577 rows, 787,549.89), Grocery Store (1,083 rows, 151,939.15), Supermarket Type2 (928 rows, 131,477.78), Supermarket Type3 (935 rows, 130,714.67)
Outlet Location Types (3): Tier 3 (3,350 rows, 472,133.03), Tier 2 (2,785 rows, 393,150.65), Tier 1 (2,388 rows, 336,397.81)
Average Customer Rating: 3.97 (median: 4.0, min: 1.0, max: 5.0)
Data Quality Findings (Objective 2):
Item Weight missing: 1,463 rows (17.17%), occurring 100% in OUT027 (935) and OUT019 (528). Impute via SKU-level mean (Item Identifier), then category mean (Item Type).
Exact duplicate rows: 0 | Duplicate (Item Identifier, Outlet Identifier) pairs: 0.
Item Visibility == 0: 526 rows (6.17%). Impute zero visibility using SKU-level non-zero mean (fallback: Item Type non-zero mean) while preserving Item_Visibility_Raw for before/after comparison.
Item Fat Content raw values (5): Low Fat, low fat, LF, Regular, reg -> standardize to Low Fat (5,517 rows, 776,319.69) and Regular (3,006 rows, 425,361.80). Also derive Item_Super_Category from Item Identifier[:2] (FD = Food 6,125, NC = Non-Consumable 1,599, DR = Drinks 799) and Item_Fat_Clean_Strict where NC rows are labeled Non-Edible.
Note on Outlet Size: In raw data, OUT017, OUT045, and OUT010 contain mixed Outlet Size tags across rows—always group outlet leaderboards by Outlet Identifier (reporting modal Outlet Size) so the 10 outlets are never split into duplicate rows.
Coding & Verification Standards
Zero Hardcoded Metrics: Every KPI, chart value, and narrative takeaway must be computed programmatically from the dataset.
Executed Notebook: Always execute jupyter nbconvert --to notebook --execute --inplace notebooks/blinkit_grocery_sales_analysis.ipynb so all outputs and inline charts render directly on GitHub.
Security: Never commit .env* files or API keys. Use .env.example with placeholders only.
Quality Gates:
Track A: pytest passes 100%, src/ scripts run cleanly end-to-end, all PNG charts exist in reports/figures/, and reports/BlinkIT_Executive_Report.pdf is generated.
Track B (dashboard/): npx tsc --noEmit, npm run lint, npm test, and npm run build all pass with zero errors.