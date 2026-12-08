"""Objective 2: BlinkIT data reliability audit + deterministic cleaning pipeline.

Run: python -m src.data_cleaning
Outputs: data/processed/blinkit_cleaned.csv, data/processed/data_quality_audit.json
"""
import json

import numpy as np
import pandas as pd

RAW_PATH = "data/raw/BlinkIT Grocery Data.xlsx"
CSV_PATH = "data/processed/blinkit_cleaned.csv"
AUDIT_PATH = "data/processed/data_quality_audit.json"
SHEET = "BlinkIT Grocery Data"

FAT_MAP = {"low fat": "Low Fat", "lf": "Low Fat", "reg": "Regular"}
SUPER_MAP = {"FD": "Food", "NC": "Non-Consumable", "DR": "Drinks"}


def load_raw() -> pd.DataFrame:
    return pd.read_excel(RAW_PATH, sheet_name=SHEET)


def pre_cleaning_audit(df: pd.DataFrame) -> dict:
    weight_missing = df["Item Weight"].isna()
    zero_vis = df["Item Visibility"] == 0
    return {
        "shape": {"rows": int(len(df)), "columns": int(df.shape[1]), "sheet": SHEET},
        "missing_values": {
            "Item Weight": {
                "count": int(weight_missing.sum()),
                "pct_of_rows": round(weight_missing.mean() * 100, 2),
                "by_outlet": weight_missing.groupby(df["Outlet Identifier"]).sum()
                .loc[lambda s: s > 0].sort_values(ascending=False).astype(int).to_dict(),
            },
            "total_nulls_by_column": df.isna().sum()[df.isna().sum() > 0]
            .astype(int).to_dict(),
        },
        "duplicates": {
            "exact_duplicate_rows": int(df.duplicated().sum()),
            "duplicate_item_outlet_pairs": int(
                df.duplicated(["Item Identifier", "Outlet Identifier"]).sum()
            ),
        },
        "zero_visibility": {
            "count": int(zero_vis.sum()),
            "pct_of_rows": round(zero_vis.mean() * 100, 2),
            "visibility_max": float(df["Item Visibility"].max()),
        },
        "sales_range": {
            "min": float(df["Sales"].min()),
            "max": float(df["Sales"].max()),
        },
        "item_fat_content_raw": {
            "unique_values": sorted(df["Item Fat Content"].astype(str).unique().tolist()),
            "value_counts": df["Item Fat Content"].value_counts().to_dict(),
        },
        "weight_imputation_basis": (
            "SKU-level mean (Item Identifier), fallback Item Type mean"
        ),
        "visibility_imputation_basis": (
            "SKU-level non-zero mean, fallback Item Type non-zero mean"
        ),
    }


def clean(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    out.attrs["weight_missing_mask"] = out["Item Weight"].isna().values

    # Preserve raw columns for audit comparison.
    out["Item_Visibility_Raw"] = out["Item Visibility"]
    out["Item_Fat_Content_Raw"] = out["Item Fat Content"]

    # 1. Standardize Item Fat Content.
    out["Item_Fat_Clean"] = (
        out["Item Fat Content"].str.strip().str.lower().map(FAT_MAP)
    )
    unmapped = out["Item_Fat_Clean"].isna()
    if unmapped.any():  # defensive: label already canonical (e.g. "Low Fat")
        out.loc[unmapped, "Item_Fat_Clean"] = out.loc[unmapped, "Item Fat Content"]

    # 2. Super-category from SKU prefix; strict fat label for NC items.
    out["Item_Super_Category"] = (
        out["Item Identifier"].str[:2].map(SUPER_MAP)
        .fillna(out["Item Identifier"].str[:2])
    )
    out["Item_Fat_Strict"] = out["Item_Fat_Clean"]
    out.loc[out["Item_Super_Category"] == "Non-Consumable", "Item_Fat_Strict"] = (
        "Non-Edible"
    )

    # 3. Impute missing Item Weight: SKU mean -> Item Type mean.
    sku_weight = out.groupby("Item Identifier")["Item Weight"].transform("mean")
    type_weight = out.groupby("Item Type")["Item Weight"].transform("mean")
    out["Item Weight"] = out["Item Weight"].fillna(sku_weight).fillna(type_weight)

    # 4. Impute zero visibility: SKU non-zero mean -> Type non-zero mean.
    vis_nonzero = out["Item Visibility"].where(out["Item Visibility"] > 0)
    sku_vis = vis_nonzero.groupby(out["Item Identifier"]).transform("mean")
    type_vis = vis_nonzero.groupby(out["Item Type"]).transform("mean")
    out["Item Visibility"] = out["Item Visibility"].mask(
        out["Item Visibility"] == 0, sku_vis.fillna(type_vis)
    )

    # 5. Outlet age + modal size per outlet (raw Outlet Size has mixed tags,
    # so leaderboards must group on Outlet Identifier, never on Outlet Size).
    out["Outlet_Age"] = 2026 - out["Outlet Establishment Year"]
    out["Outlet_Modal_Size"] = out.groupby("Outlet Identifier")[
        "Outlet Size"
    ].transform(lambda s: s.mode().iat[0])

    # Post-cleaning guards: zero nulls, visibility imputation must not touch non-zero rows.
    assert out["Item Weight"].isna().sum() == 0, "Item Weight nulls remain"
    assert out["Item Visibility"].isna().sum() == 0, "Item Visibility nulls remain"
    known = out["Item_Visibility_Raw"] > 0
    assert np.allclose(
        out.loc[known, "Item_Visibility_Raw"], out.loc[known, "Item Visibility"]
    ), "Non-zero visibility rows were altered"
    return out


def post_cleaning_metrics(out: pd.DataFrame) -> dict:
    return {
        "rows": int(len(out)),
        "total_sales": round(float(out["Sales"].sum()), 2),
        "avg_sales": round(float(out["Sales"].mean()), 2),
        "imputed_weight_rows": int(out.attrs["weight_missing_mask"].sum()),
        "imputed_visibility_rows": int((out["Item_Visibility_Raw"] == 0).sum()),
        "fat_clean_counts": out["Item_Fat_Clean"].value_counts().to_dict(),
        "fat_strict_counts": out["Item_Fat_Strict"].value_counts().to_dict(),
        "super_category_counts": out["Item_Super_Category"].value_counts().to_dict(),
        "outlet_modal_sizes": (
            out.groupby("Outlet Identifier")["Outlet_Modal_Size"].first().to_dict()
        ),
    }


def main() -> tuple[pd.DataFrame, dict]:
    df = load_raw()
    audit = {"raw_audit": pre_cleaning_audit(df)}
    out = clean(df)
    audit["cleaned_metrics"] = post_cleaning_metrics(out)

    out.to_csv(CSV_PATH, index=False)
    with open(AUDIT_PATH, "w") as f:
        json.dump(audit, f, indent=2, default=str)
    print(f"Wrote {CSV_PATH} ({len(out)} rows) and {AUDIT_PATH}")
    return out, audit


if __name__ == "__main__":
    main()
