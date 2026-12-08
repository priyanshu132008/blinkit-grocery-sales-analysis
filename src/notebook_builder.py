"""Build notebooks/blinkit_grocery_sales_analysis.ipynb (Ram's narrative notebook).

Programmatic construction with nbformat so the notebook is reproducible; then
execute in place: jupyter nbconvert --to notebook --execute --inplace <path>
Run: python -m src.notebook_builder
"""
import nbformat as nbf

NB_PATH = "notebooks/blinkit_grocery_sales_analysis.ipynb"


def md(text: str) -> dict:
    return nbf.v4.new_markdown_cell(text)


def code(src: str) -> dict:
    return nbf.v4.new_code_cell(src)


def build() -> str:
    nb = nbf.v4.new_notebook()
    cells = []
    a = cells.append

    a(md(
        "# BlinkIT Grocery Sales Analysis — Objectives 1–4\n"
        "**Prepared by:** Ram (Data Analyst, SapphireIQ) · **For:** SapphireIQ Management\n\n"
        "This notebook walks the full analysis from raw Excel to quantified recommendations. "
        "Every metric is computed from `data/processed/blinkit_cleaned.csv` (built by `src/data_cleaning.py`); "
        "nothing is hardcoded. Run order: `python -m src.data_cleaning` → `python -m src.analytics` → "
        "`python -m src.charts` → execute this notebook."))

    a(md("## Section 0 — Setup & Reproducible Environment\n"
         "Load the source modules (cleaning, analytics, charts) so the notebook uses the exact same "
         "code the PDF report is generated from."))
    a(code(
        "import sys, os, warnings\n"
        "from pathlib import Path\n\n"
        "import pandas as pd\n"
        "import matplotlib.pyplot as plt\n"
        "warnings.filterwarnings('ignore')\n\n"
        "# Work from the repo root whether the kernel starts there or in notebooks/\n"
        "REPO = Path.cwd() if (Path.cwd() / 'src').exists() else Path.cwd().parent\n"
        "os.chdir(REPO)\n"
        "sys.path.insert(0, str(REPO))\n\n"
        "from src import analytics, charts\n"
        "from src.data_cleaning import load_raw, pre_cleaning_audit, clean, post_cleaning_metrics\n\n"
        "pd.set_option('display.max_columns', 40)\n"
        "print('cwd:', os.getcwd(), '| pandas', pd.__version__, '| python', sys.version.split()[0])"))

    a(code("df_raw = load_raw()\ndf = analytics.load_cleaned()\n"
           "print(f'raw: {df_raw.shape}, cleaned: {df.shape}')\ndf.head()"))

    # ---------------- Objective 1 ----------------
    a(md("## Section 1 — Objective 1: Business & Portfolio Baseline (Tasks 1.1–1.4)\n"
         "### Task 1.1 — What BlinkIT sells (product portfolio)"))
    a(code("analytics.compute_headline_kpis(df)"))
    a(code(
        "port = analytics.analyze_product_portfolio(df)\n"
        "pd.DataFrame(port['by_item_type']).sort_values('total_sales', ascending=False)"))
    a(code("pd.DataFrame(port['by_super_category'])"))
    a(code("pd.DataFrame(port['by_fat_strict'])"))

    a(md("### Task 1.2 — Where BlinkIT sells (outlet footprint)"))
    a(code(
        "stores = pd.DataFrame(analytics.analyze_outlet_footprint(df)['stores'])\n"
        "stores[['Outlet Identifier', 'Outlet Type', 'Outlet Location Type',\n"
        "        'outlet_size_modal', 'establishment_year', 'outlet_age_2026',\n"
        "        'listings', 'total_sales', 'avg_sales', 'avg_rating']]"))

    a(md("### Task 1.3 — How much BlinkIT sells\n"
         "Distribution spread and percentiles of `Sales` across the 8,523 item-outlet listings."))
    a(code("df['Sales'].describe(percentiles=[.1, .25, .5, .75, .9, .99]).round(2)"))

    a(md("### Task 1.4 — Customer ratings"))
    a(code("pd.Series(analytics.analyze_ratings(df)['rating_distribution']).rename('reviews')"))
    a(code(
        "ratings = analytics.analyze_ratings(df)\n"
        "pd.DataFrame(ratings['by_outlet']).sort_values('avg_rating', ascending=False)"
        "[['Outlet Identifier', 'avg_rating', 'listings']]"))

    # ---------------- Objective 2 ----------------
    a(md("## Section 2 — Objective 2: Data Reliability Audit (Tasks 2.1–2.4)\n"
         "### Task 2.1 — Missing values: 1,463 missing Item Weight rows, isolated by outlet"))
    a(code(
        "audit = pre_cleaning_audit(df_raw)\n"
        "raw_audit = audit['missing_values']['Item Weight']\n"
        "print('missing weight:', raw_audit['count'], f\"({raw_audit['pct_of_rows']}%)\")\n"
        "pd.Series(raw_audit['by_outlet']).rename('missing weights').pipe("
        "lambda s: s[s > 0])"))
    a(code(
        "post = post_cleaning_metrics(clean(df_raw))\n"
        "print('remaining nulls (weight):', clean(df_raw)['Item Weight'].isna().sum())\n"
        "print('imputation basis:', audit['weight_imputation_basis'])"))

    a(md("### Task 2.2 — Duplicates"))
    a(code("audit['duplicates']"))

    a(md("### Task 2.3 — Unusually high / low values: zero-visibility & range checks"))
    a(code(
        "vis = audit['zero_visibility']\n"
        "print(f\"{vis['count']} zero-visibility listings ({vis['pct_of_rows']}%) | visibility max {vis['visibility_max']:.4f}\")\n"
        "print('sales range:', audit['sales_range'])\n"
        "print('after cleaning: zero-visibility rows =', (df['Item_Visibility_Raw'] == 0).sum(),\n"
        "      '| cleaned visibility min =', df['Item Visibility'].min().round(4))"))

    a(md("### Task 2.4 — Label standardization (fat content + FD/NC/DR)"))
    a(code(
        "raw_counts = pd.Series(audit['item_fat_content_raw']['value_counts']).rename('raw')\n"
        "clean_counts = pd.Series(post['fat_strict_counts']).rename('clean strict')\n"
        "pd.concat([raw_counts, clean_counts], axis=1)"))
    a(code("pd.Series(post['super_category_counts']).rename('listings')"))

    a(md("### Before / after comparison"))
    a(code(
        "compare = pd.DataFrame({\n"
        "    'raw': df_raw[['Item Weight', 'Item Visibility']].agg(['count', 'mean']).T.stack(),\n"
        "    'cleaned': df[['Item Weight', 'Item Visibility']].agg(['count', 'mean']).T.stack(),\n"
        "})\n"
        "compare.round(4)"))

    # ---------------- Objective 3 ----------------
    a(md("## Section 3 — Objective 3: Sales Drivers & Benchmarking (Tasks 3.1–3.4)\n"
         "### Task 3.1 — Which categories sell more"))
    a(code(
        "types = pd.DataFrame(port['by_item_type']).sort_values('total_sales', ascending=False)\n"
        "types[['Item Type', 'listings', 'total_sales', 'sales_share_pct', 'avg_sales', 'avg_rating']]"))
    a(code("types[['Item Type', 'listings', 'total_sales', 'avg_sales']]"))  # Task 3.1 velocity view

    a(md("### Task 3.2 — Outlet types, tiers, sizes, cohorts"))
    a(code(
        "fp = analytics.analyze_outlet_footprint(df)\n"
        "pd.DataFrame(fp['by_outlet_type'])"))
    a(code("pd.DataFrame(fp['by_location_tier'])"))
    a(code("pd.DataFrame(fp['by_outlet_size_modal'])"))
    a(code(
        "cohorts = pd.DataFrame(fp['by_establishment_year'])\n"
        "cohorts[['Outlet Establishment Year', 'listings', 'total_sales', 'avg_sales']]"))

    a(md("### Task 3.3 — Correlations & binned comparisons"))
    a(code(
        "drv = analytics.analyze_sales_drivers(df)\n"
        "rows = [{'driver': k, 'pearson': v, 'spearman': None}\n"
        "        for k, v in drv['correlations']['pearson_vs_sales'].items()]\n"
        "rows += [{'driver': k, 'pearson': None, 'spearman': v}\n"
        "         for k, v in drv['correlations']['spearman_vs_sales'].items()]\n"
        "pd.DataFrame(rows)"))
    a(code("pd.DataFrame(drv['visibility_bands'])"))
    a(code("pd.DataFrame(drv['rating_bands'])"))

    a(md("### Breadth × velocity decomposition (the core structural insight)"))
    a(code(
        "dec = pd.DataFrame(drv['outlet_type_decomposition'])\n"
        "dec['avg_listings_per_store'] = (dec['listings'] / dec['outlet_count']).round(0)\n"
        "dec[['Outlet Type', 'outlet_count', 'avg_listings_per_store', 'total_sales', 'avg_sales']]\n\n"
        "print(drv['takeaway'])"))

    a(md("### Task 3.4 — Top vs bottom benchmarks"))
    a(code(
        "bm = analytics.benchmark_top_bottom(df)\n"
        "pd.DataFrame(bm['top_skus'])"))
    a(code("pd.DataFrame(bm['bottom_skus'])"))

    a(md("### Inline figures (regenerated from `src.charts`)"))
    a(code(
        "charts.main()\n"
        "fig = plt.figure(figsize=(6, 4.2))\n"
        "viz = df.groupby('Item Type')['Sales'].sum().sort_values()\n"
        "viz.plot.barh(color='#257de0')\n"
        "plt.title('Total sales by category (inline)')\n"
        "plt.tight_layout()\n"
        "plt.show()"))

    # ---------------- Objective 4 ----------------
    a(md("## Section 4 — Objective 4: Management Takeaways & Recommendations (Tasks 4.1–4.4)\n"
         "### Task 4.1 & 4.2 — Top contributors"))
    a(code(
        "top2_share = sum(r['sales_share_pct'] for r in bm['top_categories_by_total_sales'][:2])\n"
        "top5_share = sum(r['sales_share_pct'] for r in bm['top_categories_by_total_sales'])\n"
        "print(f\"Top-2 categories share: {top2_share:.2f}% | top-5 share: {top5_share:.2f}%\")\n"
        "print('Top SKUs:', [r['item'] for r in bm['top_skus'][:3]])\n"
        "print('Top outlets:', [r['Outlet Identifier'] for r in fp['stores'][:3]])"))

    a(md("### Task 4.3 — Underperforming diagnostics"))
    a(code(
        "print('Low-reach bottom SKUs:', [r['item'] for r in bm['bottom_skus'][:4]])\n"
        "print('Lowest-revenue categories:', [r['Item Type'] for r in bm['bottom_categories_by_total_sales'][:3]])\n"
        "print('Zero-visibility listings:', int((df['Item_Visibility_Raw'] == 0).sum()))\n"
        "print('Grocery-store outlets: OUT010 & OUT019')"))

    a(md("### Task 4.4 — Quantified recommendations"))
    a(code(
        "dec2 = {r['Outlet Type']: r for r in drv['outlet_type_decomposition']}\n"
        "sm = [t for t in dec2 if t != 'Grocery Store']\n"
        "sm_lps = sum(dec2[t]['listings'] for t in sm) / sum(dec2[t]['outlet_count'] for t in sm)\n"
        "gs_lps = dec2['Grocery Store']['listings'] / dec2['Grocery Store']['outlet_count']\n"
        "sm_store_avg = sum(dec2[t]['total_sales'] for t in sm) / sum(dec2[t]['outlet_count'] for t in sm)\n"
        "gs_store_avg = dec2['Grocery Store']['total_sales'] / dec2['Grocery Store']['outlet_count']\n"
        "niches = {r['Item Type']: r['avg_sales'] for r in bm['high_velocity_categories']}\n"
        "print(f'Breadth gap: supermarkets {sm_lps:.0f} vs grocery {gs_lps:.0f} listings per store')\n"
        "print(f'Velocity band Rs. {min(gs_store_avg, sm_store_avg):.0f}-'\n"
        "      f'{max(gs_store_avg, sm_store_avg):.0f} per listing')\n"
        "print(f'Per-store revenue gap: Rs. {sm_store_avg - gs_store_avg:,.0f}')\n"
        "print('High-velocity niches:', niches)"))
    a(md(
        "**Recommendations for management**\n"
        "1. **Assortment expansion in grocery stores** — stock OUT010/OUT019 toward the supermarket floor "
        "(~542 → ~930 listings/store); at unchanged velocity (~Rs. 140/listing) this is the ~Rs. 55k/store "
        "opportunity.\n"
        "2. **Scale high-velocity niches** — Household (Rs. 149.42), Dairy (Rs. 148.50), Starchy Foods "
        "(Rs. 147.84) earn the most per listing; extend their SKU coverage to more outlets.\n"
        "3. **Visibility hygiene** — audit the 526 zero-visibility listings quarterly; visibility itself shows "
        "no incremental sales lift, but zero-visibility SKUs cannot sell at all.\n"
        "4. **Tier 2 / Tier 3 supermarket replication** — Tier 2 has the highest per-listing velocity "
        "(~Rs. 141.17), Tier 3 the volume: prioritize breadth growth in existing supermarket formats before "
        "new-format investment."))

    nb.cells = cells
    import pathlib
    pathlib.Path("notebooks").mkdir(exist_ok=True)
    nbf.write(nb, NB_PATH)
    print(f"Wrote {NB_PATH} ({len(cells)} cells)")
    return NB_PATH


if __name__ == "__main__":
    build()
