"""Pytest verification suite: cleaning pipeline + analytics + chart suite."""
import json
import re
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from src import analytics
from src.data_cleaning import clean, load_raw, post_cleaning_metrics, pre_cleaning_audit

ROOT = Path(__file__).resolve().parents[1]
RAW_PATH = ROOT / "data/raw/BlinkIT Grocery Data.xlsx"
CSV_PATH = ROOT / "data/processed/blinkit_cleaned.csv"
AUDIT_PATH = ROOT / "data/processed/data_quality_audit.json"
SUMMARY_PATH = ROOT / "data/processed/analytics_summary.json"
FIG_DIR = ROOT / "reports/figures"

TOTAL_SALES = 1201681.49


@pytest.fixture(scope="session")
def summary():
    return json.loads(SUMMARY_PATH.read_text())


def _cleaned() -> pd.DataFrame:
    return clean(load_raw())


def test_raw_shape_and_schema():
    df = load_raw()
    assert df.shape == (8523, 12)
    expected = {"Item Fat Content", "Item Identifier", "Item Type",
                "Outlet Establishment Year", "Outlet Identifier",
                "Outlet Location Type", "Outlet Size", "Outlet Type",
                "Item Visibility", "Item Weight", "Sales", "Rating"}
    assert set(df.columns) == expected


def test_raw_audit_matches_known_findings():
    df = load_raw()
    audit = pre_cleaning_audit(df)
    assert audit["missing_values"]["Item Weight"]["count"] == 1463
    assert audit["missing_values"]["Item Weight"]["by_outlet"] == {
        "OUT027": 935, "OUT019": 528}
    assert audit["duplicates"]["exact_duplicate_rows"] == 0
    assert audit["duplicates"]["duplicate_item_outlet_pairs"] == 0
    assert audit["zero_visibility"]["count"] == 526
    assert set(audit["item_fat_content_raw"]["unique_values"]) == {
        "Low Fat", "low fat", "LF", "Regular", "reg"}
    assert audit["sales_range"]["min"] == 31.29
    assert round(audit["sales_range"]["max"], 4) == 266.8884


def test_row_count_preserved_and_no_nulls():
    out = _cleaned()
    assert len(out) == 8523
    assert out["Item Weight"].isna().sum() == 0
    assert out["Item Visibility"].isna().sum() == 0


def test_imputation_only_fills_missing():
    out = _cleaned()
    raw = out["Item_Visibility_Raw"]
    assert (out[raw == 0]["Item Visibility"] > 0).all()
    assert np.allclose(out.loc[raw > 0, raw.name], out.loc[raw > 0, "Item Visibility"])
    # Weights of originally-present rows must be untouched.
    raw_df = load_raw()
    known = raw_df["Item Weight"].notna().values
    assert np.allclose(out.loc[known, "Item Weight"], raw_df.loc[known, "Item Weight"])


def test_fat_content_standardized():
    out = _cleaned()
    assert set(out["Item_Fat_Clean"].unique()) == {"Low Fat", "Regular"}
    counts = out["Item_Fat_Clean"].value_counts().to_dict()
    assert counts == {"Low Fat": 5517, "Regular": 3006}
    assert set(out["Item_Fat_Strict"].unique()).issubset(
        {"Low Fat", "Regular", "Non-Edible"})
    # Every NC item must be Non-Edible.
    assert (out.loc[
        out["Item_Super_Category"] == "Non-Consumable", "Item_Fat_Strict"
    ] == "Non-Edible").all()


def test_super_categories():
    out = _cleaned()
    counts = out["Item_Super_Category"].value_counts().to_dict()
    assert counts == {"Food": 6125, "Non-Consumable": 1599, "Drinks": 799}


def test_sales_reconciliation():
    out = _cleaned()
    assert round(out["Sales"].sum(), 2) == 1201681.49
    assert round(out["Sales"].mean(), 2) == 140.99
    assert out["Item Identifier"].nunique() == 1559
    assert out["Outlet Identifier"].nunique() == 10


def test_outlet_modal_size_not_split():
    out = _cleaned()
    # Each outlet must map to exactly one modal size.
    sizes = out.groupby("Outlet Identifier")["Outlet_Modal_Size"].nunique()
    assert (sizes == 1).all()
    assert set(out["Outlet_Modal_Size"].unique()).issubset({"Small", "Medium", "High"})


def test_outlet_age():
    out = _cleaned()
    assert (out["Outlet_Age"] == 2026 - out["Outlet Establishment Year"]).all()
    assert out["Outlet Establishment Year"].between(2011, 2022).all()


def test_exported_artifacts():
    assert CSV_PATH.exists()
    assert AUDIT_PATH.exists()
    csv = pd.read_csv(CSV_PATH)
    audit = json.loads(AUDIT_PATH.read_text())
    assert len(csv) == 8523
    assert round(csv["Sales"].sum(), 2) == 1201681.49
    assert audit["raw_audit"]["missing_values"]["Item Weight"]["count"] == 1463
    assert audit["cleaned_metrics"]["imputed_weight_rows"] == 1463
    assert audit["cleaned_metrics"]["imputed_visibility_rows"] == 526
    metrics = post_cleaning_metrics(clean(load_raw()))
    assert audit["cleaned_metrics"]["fat_clean_counts"] == metrics["fat_clean_counts"]


# --- Phase 2: analytics (Objectives 1 & 3) ---------------------------------

@pytest.fixture(scope="session")
def df():
    return analytics.load_cleaned()


def test_headline_kpis(df, summary):
    k = analytics.compute_headline_kpis(df)
    assert k["total_sales"] == TOTAL_SALES == summary["headline_kpis"]["total_sales"]
    assert k["avg_sales_per_listing"] == 140.99
    assert k["median_sales"] == 143.01
    assert k["min_sales"] == 31.29 and k["max_sales"] == 266.89
    assert k["total_listings"] == 8523 and k["unique_skus"] == 1559
    assert k["categories"] == 16 and k["active_outlets"] == 10
    assert k["avg_customer_rating"] == 3.97
    assert k == summary["headline_kpis"]


def test_portfolio_reconciles_and_covers_all_segments(df, summary):
    port = analytics.analyze_product_portfolio(df)
    for key in ("by_item_type", "by_super_category", "by_fat_clean", "by_fat_strict"):
        # per-segment 2dp rounding can drift up to a few cents; drift beyond 5p = gap
        assert sum(r["total_sales"] for r in port[key]) == pytest.approx(
            TOTAL_SALES, abs=0.05)
        assert sum(r["listings"] for r in port[key]) == 8523
    assert len(port["by_item_type"]) == 16
    assert port == summary["product_portfolio"]
    totals = {r["Item Type"]: r["total_sales"] for r in port["by_item_type"]}
    assert totals["Fruits and Vegetables"] == 178124.08
    assert totals["Snack Foods"] == 175433.92
    assert totals["Household"] == 135976.53
    assert totals["Seafood"] == 9077.87 and totals["Breakfast"] == 15596.70
    hh = next(r for r in port["by_item_type"] if r["Item Type"] == "Household")
    assert hh["avg_sales"] == 149.42


def test_outlet_footprint(df, summary):
    fp = analytics.analyze_outlet_footprint(df)
    stores = fp["stores"]
    assert len(stores) == 10  # never split by mixed Outlet Size tags
    # 2dp segmentation rounding can drift a cent; anything larger is a real gap.
    assert sum(r["total_sales"] for r in stores) == pytest.approx(TOTAL_SALES, abs=0.02)
    for key in ("by_outlet_type", "by_location_tier", "by_outlet_size_modal",
                "by_establishment_year"):
        assert sum(r["total_sales"] for r in fp[key]) == pytest.approx(TOTAL_SALES, abs=0.05)
    assert len(fp["by_outlet_type"]) == 4
    assert stores[0]["Outlet Identifier"] == "OUT035"
    assert stores[0]["total_sales"] == 133103.91
    assert stores[-1]["Outlet Identifier"] == "OUT019"
    assert stores[-1]["total_sales"] == 73807.58
    # OUT010 (Grocery Store) must sell 78,131.57 and not appear as two rows.
    out010 = next(r for r in stores if r["Outlet Identifier"] == "OUT010")
    assert out010["total_sales"] == 78131.57
    assert fp == summary["outlet_footprint"]


def test_ratings(df, summary):
    ratings = analytics.analyze_ratings(df)
    assert ratings["overall_avg"] == 3.97
    assert round(sum(v for v in ratings["rating_distribution"].values()), 2) == 8523
    assert ratings == summary["ratings"]


def test_sales_drivers(df, summary):
    drv = analytics.analyze_sales_drivers(df)
    expected = (df[analytics.NUMERIC_DRIVERS].corrwith(df["Sales"], method="pearson")
                .round(4).to_dict())
    assert drv["correlations"]["pearson_vs_sales"] == expected
    # Published ground-truth correlation values must match within 1e-4.
    p = drv["correlations"]["pearson_vs_sales"]
    assert abs(p["Item Visibility"] - (-0.0060)) <= 1e-4
    assert abs(p["Item Weight"] - 0.0260) <= 1e-4
    assert abs(p["Rating"] - 0.0113) <= 1e-4
    assert abs(p["Outlet_Age"] - 0.0007) <= 1e-4
    assert round(sum(b["listings"] for b in drv["visibility_bands"]), 2) == 8523
    decomp = {r["Outlet Type"]: r for r in drv["outlet_type_decomposition"]}
    sm1 = decomp["Supermarket Type1"]
    assert sm1["listings"] == 5577 and sm1["total_sales"] == 787549.89
    assert sm1["avg_sales"] == 141.21
    gs = decomp["Grocery Store"]
    assert gs["listings"] == 1083 and gs["total_sales"] == 151939.15
    # Breadth x velocity: supermarket avg per listing >= grocery, many more listings.
    assert abs(gs["avg_sales"] - decomp["Supermarket Type3"]["avg_sales"]) < 10
    assert drv == summary["sales_drivers"]


def test_benchmark_top_bottom(df, summary):
    bm = analytics.benchmark_top_bottom(df)
    assert bm["top_skus"][0]["item"] == "FDU12"
    assert bm["top_skus"][0]["total_sales"] == 2371.01
    assert len(bm["top_skus"]) == 10 and len(bm["bottom_skus"]) == 10
    assert bm["top_skus"][0]["outlet_coverage"] == 9
    assert bm["bottom_skus"][0]["item"] == "NCC55"  # worst SKU of all
    assert bm["bottom_skus"][0]["total_sales"] == 72.87
    cats = [r["Item Type"] for r in bm["top_categories_by_total_sales"]]
    assert cats[0] == "Fruits and Vegetables"
    assert bm["top_categories_by_total_sales"][0]["total_sales"] == 178124.08
    sm = {r["Outlet Type"]: r for r in bm["supermarket1_vs_grocery_store"]}
    assert sm["Supermarket Type1"]["total_sales"] > 5 * sm["Grocery Store"]["total_sales"]
    assert bm == summary["benchmarks"]


def test_analytics_summary_file_matches_recomputation(df, summary):
    recomputed = {
        "headline_kpis": analytics.compute_headline_kpis(df),
        "product_portfolio": analytics.analyze_product_portfolio(df),
    }
    assert summary["headline_kpis"] == recomputed["headline_kpis"]
    assert json.loads(SUMMARY_PATH.read_text()) == analytics.build_summary(df)


# --- Phase 2: chart suite ---------------------------------------------------

EXPECTED_FIGURES = [
    "01_sales_by_category.png", "02_fat_content_and_supercategory.png",
    "03_outlet_leaderboard.png", "04_outlet_type_and_tier_matrix.png",
    "05_establishment_trend_and_ratings.png",
    "06_driver_correlations_and_visibility.png", "07_top_bottom_skus.png",
    "08_breadth_vs_velocity_quadrant.png",
]


@pytest.mark.parametrize("name", EXPECTED_FIGURES)
def test_figure_exists_and_nonempty(name):
    path = FIG_DIR / name
    assert path.exists(), f"missing figure {name}"
    assert path.stat().st_size > 10_000, f"{name} suspiciously small ({path.stat().st_size} B)"


def test_png_signature_all_figures():
    for name in EXPECTED_FIGURES:
        with open(FIG_DIR / name, "rb") as f:
            assert f.read(8) == b"\x89PNG\r\n\x1a\n", f"{name} is not a valid PNG"


def test_no_extra_figures_in_reports():
    assert sorted(p.name for p in FIG_DIR.glob("*.png")) == EXPECTED_FIGURES


# --- Phase 3: executive PDF report ------------------------------------------

PDF_PATH = ROOT / "reports/BlinkIT_Executive_Report.pdf"


def _pdf_stream_text(data: bytes) -> str:
    import re
    import zlib
    text = b""
    for raw in re.findall(rb"stream\r?\n(.*?)endstream", data, re.S):
        try:
            text += zlib.decompress(raw)
        except zlib.error:
            pass
    return text.decode("latin-1")


def test_report_pdf_exists_nonempty_and_multi_page():
    assert PDF_PATH.exists()
    data = PDF_PATH.read_bytes()
    assert len(data) > 100_000, f"PDF suspiciously small: {len(data)} B"
    assert data.startswith(b"%PDF-")
    pages = len(re.findall(rb"/Type /Page(?![s/])", data))  # page objects, not /Pages
    assert pages >= 4, f"expected >= 4 pages, found {pages}"
    assert f"/Count {pages}" in data.decode("latin-1"), "page tree count mismatch"


def test_report_pdf_no_hardcoded_garbage_and_has_content():
    text = _pdf_stream_text(PDF_PATH.read_bytes())
    for needle in ["Rs. 12.02", "1,31,217.79", "75,969.57", "FDU12", "OUT035",
                   "Recommendations", "SapphireIQ"]:
        assert needle in text, f"missing text in PDF: {needle}"


def test_report_pdf_uses_rs_not_rupee_glyph():
    # Core Helvetica has no Rupee sign; we print "Rs." so no missing-glyph boxes.
    text = _pdf_stream_text(PDF_PATH.read_bytes())
    assert "Rs." in text
    assert "₹" not in text  # U+20B9 must never be rendered via core fonts


def test_report_pdf_regenenation_is_deterministic(tmp_path):
    from src import report_pdf
    out = tmp_path / "regen.pdf"
    report_pdf.build(audit_path=str(AUDIT_PATH), summary_path=str(SUMMARY_PATH), out=str(out))
    # Content (page count + decompressed stream text) must be identical;
    # raw bytes differ only in the embedded creation timestamp.
    regenerated, published = out.read_bytes(), PDF_PATH.read_bytes()
    assert _pdf_stream_text(regenerated) == _pdf_stream_text(published)
    assert len(re.findall(rb"/Type /Page(?![s/])", regenerated)) == \
        len(re.findall(rb"/Type /Page(?![s/])", published))


# --- Phase 3: executed notebook ----------------------------------------------

NB_PATH = ROOT / "notebooks/blinkit_grocery_sales_analysis.ipynb"


def _load_notebook() -> dict:
    import json
    return json.loads(NB_PATH.read_text())


def test_notebook_valid_json_and_executed():
    nb = _load_notebook()
    assert nb["nbformat"] == 4
    code_cells = [c for c in nb["cells"] if c["cell_type"] == "code"]
    assert len(code_cells) >= 5
    executed = [c for c in code_cells if c.get("execution_count")]
    assert executed, "no executed code cells"
    errors = [o for c in code_cells for o in c.get("outputs", [])
              if o.get("output_type") == "error"]
    assert errors == [], f"notebook contains {len(errors)} error outputs"


def _cell_source(cell) -> str:
    src = cell["source"]
    return src if isinstance(src, str) else "".join(src)


def test_notebook_covers_all_objectives_and_outputs_populated():
    nb = _load_notebook()
    headers = "".join(_cell_source(c) for c in nb["cells"] if c["cell_type"] == "markdown")
    for marker in ("Objective 1", "Objective 2", "Objective 3", "Objective 4",
                   "Task 4.4", "Section 0"):
        assert marker in headers
    code_cells = [c for c in nb["cells"] if c["cell_type"] == "code"]
    outputs = [o for c in code_cells for o in c.get("outputs", [])]
    assert outputs, "code cells have no outputs"


def test_notebook_no_error_outputs_stream():
    code_cells = [c for c in _load_notebook()["cells"] if c["cell_type"] == "code"]
    for cell in code_cells:
        for out in cell.get("outputs", []):
            assert out.get("output_type") != "error"
        assert "Traceback (most recent call last)" not in cell.get("source", "")


# --- helpers used by the tests above ---------------------------------------

# (none - fixtures at top)
