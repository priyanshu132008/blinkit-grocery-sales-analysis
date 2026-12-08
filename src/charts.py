"""8-figure publication chart suite (300 DPI) -> reports/figures/.

Colors follow a validated colorblind-safe categorical palette (fixed slot
order, never cycled); single-series charts use one hue; magnitude uses a
one-hue sequential ramp; polarity (correlation) uses the blue<->red diverging
pair with a neutral gray midpoint. Run: python -m src.charts
"""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from src.analytics import load_cleaned

FIG_DIR = Path("reports/figures")

# Reference palette (dataviz skill, light mode)
BLUE, ORANGE, AQUA, YELLOW = "#257de0", "#f47230", "#00b894", "#f2a600"
MAGENTA, GREEN, VIOLET, RED = "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"
DIV_RED, MID_GRAY = "#c23a3a", "#efefef"
SEQ_BLUES = ["#cce3fd", "#b6d5f8", "#9dc8f7", "#6aabf1", "#338ced", "#1b64be", "#0f4a96", "#0e3d7e"]
INK, INK2, GRID, BASE = "#191919", "#666666", "#e7e7e7", "#c2c2c2"
OUTLET_TYPE_COLORS = {"Supermarket Type1": BLUE, "Supermarket Type2": ORANGE,
                      "Supermarket Type3": AQUA, "Grocery Store": YELLOW}
R2 = lambda v: round(float(v), 2)
FMT = lambda v: f"{v:,.0f}" if v >= 1000 else f"{v:,.2f}"


def _setup(title, subtitle="", nrows=1, ncols=1, size=(10, 5.2), heights=None):
    fig, axes = plt.subplots(
        nrows, ncols, figsize=size, dpi=300,
        gridspec_kw={"height_ratios": heights} if heights else None,
    )
    fig.patch.set_facecolor("white")
    fig.suptitle(title, x=0.01, y=0.98, ha="left", fontsize=13,
                 fontweight="bold", color=INK)
    fig.text(0.01, 0.925, subtitle, ha="left", fontsize=9, color=INK2)
    return fig, axes


def _style(ax, xlabel="", ylabel=""):
    ax.set_facecolor("white")
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    for side in ("left", "bottom"):
        ax.spines[side].set_color(BASE)
    ax.tick_params(colors=INK2, labelsize=8.5, length=3)
    ax.grid(axis="x" if ylabel == "" else "y", color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)
    if xlabel:
        ax.set_xlabel(xlabel, fontsize=9, color=INK2)
    if ylabel:
        ax.set_ylabel(ylabel, fontsize=9, color=INK2)


def _bar_labels(bars, values, fmt=FMT, suffix="", fontsize=8):
    for bar, v in zip(bars, values):
        ax = bar.axes
        ax.annotate(f"{fmt(v)}{suffix}", (bar.get_x() + bar.get_width(),
                    bar.get_y() + bar.get_height() / 2),
                    xytext=(4, 0), textcoords="offset points",
                    fontsize=fontsize, color=INK, va="center")


def _panel_title(ax, text):
    ax.set_title(text, fontsize=10, color=INK, loc="left", pad=8)


def chart_01_sales_by_category(df: pd.DataFrame):
    g = df.groupby("Item Type").agg(total=("Sales", "sum"),
                                    avg=("Sales", "mean")).round(2)
    g["share"] = g["total"] / g["total"].sum() * 100
    g = g.sort_values("total")
    fig, ax = _setup("Total Sales by Item Category",
                     f"All 16 categories - labels show total sales, share of {FMT(g['total'].sum())} total, "
                     f"and avg sales per listing - {FMT(g['share'].max())}% concentrated in {g.index[-1]}",
                     size=(10, 6.5))
    bars = ax.barh(g.index, g["total"], color=BLUE, height=0.62)
    ax.set_xlim(0, g["total"].max() * 1.34)
    for bar, cat in zip(bars, g.index):
        ax.annotate(f"{FMT(g.loc[cat, 'total'])}  ({g.loc[cat, 'share']:.1f}%)  "
                    f"avg {g.loc[cat, 'avg']:.2f}",
                    (bar.get_width(), bar.get_y() + bar.get_height() / 2),
                    xytext=(5, 0), textcoords="offset points",
                    fontsize=8, color=INK, va="center")
    _style(ax, ylabel="")
    fig.subplots_adjust(left=0.18, right=0.97, top=0.86, bottom=0.05)
    fig.savefig(FIG_DIR / "01_sales_by_category.png"); plt.close(fig)


def chart_02_fat_and_super(df: pd.DataFrame):
    fig, axes = _setup("Portfolio Mix: Fat Segments & Super-Categories",
                       "Total sales per segment with avg sales per listing - "
                       "segment size, not per-listing velocity, drives differences",
                       nrows=1, ncols=2, size=(10, 4.6))
    specs = [("Item_Fat_Strict", "By fat segment (strict)", BLUE),
             ("Item_Super_Category", "By super-category (SKU prefix)", BLUE)]
    for ax, (col, head, color) in zip(axes.flat, specs):
        g = df.groupby(col).agg(total=("Sales", "sum"), avg=("Sales", "mean"),
                                n=("Sales", "size")).sort_values("total")
        bars = ax.barh(g.index, g["total"], color=color, height=0.55)
        xmax = g["total"].max()
        for bar, cat in zip(bars, g.index):
            t = g.loc[cat, "total"]
            if t > xmax * 0.38:  # bar wide enough for an inside label
                ax.annotate(FMT(t), (t - 6, bar.get_y() + bar.get_height() / 2),
                            xytext=(-4, 0), textcoords="offset points",
                            fontsize=8, color="white", ha="right", va="center")
                rest_x = t
            else:  # too short for an inside label - put it after the bar
                ax.annotate(FMT(t), (t, bar.get_y() + bar.get_height() / 2),
                            xytext=(5, 0), textcoords="offset points",
                            fontsize=8, color=INK, va="center")
                rest_x = t * 1.35
            ax.annotate(f"({int(g.loc[cat, 'n']):,} listings, avg {g.loc[cat, 'avg']:.2f})",
                        (rest_x, bar.get_y() + bar.get_height() / 2 + 0.12),
                        xytext=(5, 0), textcoords="offset points",
                        fontsize=8, color=INK, va="center")
        ax.set_xlim(0, g["total"].max() * 1.95)
        ax.xaxis.set_major_formatter(
            matplotlib.ticker.FuncFormatter(lambda v, _: f"{v / 1000:.0f}k" if v else "0"))
        _panel_title(ax, head)
        _style(ax)
    fig.subplots_adjust(left=0.13, right=0.97, top=0.83, bottom=0.08, wspace=0.55)
    fig.savefig(FIG_DIR / "02_fat_content_and_supercategory.png"); plt.close(fig)


def chart_03_outlet_leaderboard(df: pd.DataFrame):
    g = df.groupby("Outlet Identifier").agg(
        total=("Sales", "sum"), listings=("Sales", "size"),
        tier=("Outlet Location Type", "first"), otype=("Outlet Type", "first"),
    ).sort_values("total")
    fig, ax = _setup("Outlet Leaderboard - Total Sales",
                     "All 10 stores, colored by outlet type - every supermarket lists ~926-935 "
                     "SKUs vs 528-555 in grocery stores, the driver of the format gap",
                     size=(10, 5.6))
    bars = ax.barh(g.index, g["total"], color=[OUTLET_TYPE_COLORS[t] for t in g["otype"]],
                   height=0.6)
    for bar, oid in zip(bars, g.index):
        ax.annotate(f"{FMT(g.loc[oid, 'total'])}   {g.loc[oid, 'tier']} - "
                    f"{int(g.loc[oid, 'listings'])} SKUs",
                    (bar.get_width(), bar.get_y() + bar.get_height() / 2),
                    xytext=(5, 0), textcoords="offset points",
                    fontsize=8, color=INK, va="center")
    ax.set_xlim(0, g["total"].max() * 1.25)
    handles = [plt.Rectangle((0, 0), 1, 1, color=c) for c in OUTLET_TYPE_COLORS.values()]
    ax.legend(handles, OUTLET_TYPE_COLORS, fontsize=8, frameon=False,
              loc="lower right", labelcolor=INK)
    _style(ax)
    fig.subplots_adjust(left=0.09, right=0.98, top=0.85, bottom=0.05)
    fig.savefig(FIG_DIR / "03_outlet_leaderboard.png"); plt.close(fig)


def chart_04_outlet_type_and_tier_matrix(df: pd.DataFrame):
    g = df.groupby(["Outlet Type", "Outlet Location Type"]).agg(
        total=("Sales", "sum"), avg=("Sales", "mean"))
    ot = ["Supermarket Type1", "Supermarket Type2", "Supermarket Type3", "Grocery Store"]
    tiers = ["Tier 1", "Tier 2", "Tier 3"]
    tot = g["total"].unstack("Outlet Type").reindex(index=tiers, columns=ot)
    avg = g["avg"].unstack("Outlet Type").reindex(index=tiers, columns=ot)
    fig, axes = _setup("Sales by Tier x Outlet Format",
                       f"Cell labels - total sales and avg sales per listing; gray = format not "
                       f"present in that tier | grand total {FMT(df['Sales'].sum())}",
                       nrows=1, ncols=2, size=(10, 4.4))
    for ax, (mat, head) in zip(axes.flat, [(tot, "Total sales"), (avg, "Avg sales per listing")]):
        data = mat.values.astype(float)
        m = np.ma.masked_invalid(data)
        cmap = matplotlib.colors.LinearSegmentedColormap.from_list(
            "seq_blue", ["#ffffff"] + SEQ_BLUES)
        cmap.set_bad("#f2f2f2")  # format not present in that tier
        norm = matplotlib.colors.Normalize(
            vmin=float(np.nanmin(data)), vmax=float(np.nanmax(data)))
        ax.imshow(m, cmap=cmap, aspect="auto", norm=norm)
        for i, tier in enumerate(tiers):
            for j, _ in enumerate(ot):
                if pd.isna(data[i, j]):
                    ax.text(j, i, "-", ha="center", va="center", fontsize=10, color=INK2)
                else:
                    v = data[i, j]
                    ax.text(j, i, FMT(v), ha="center", va="center", fontsize=8.5,
                            color="white" if norm(v) > 0.55 else INK)
        ax.set_xticks(range(len(ot)))
        ax.set_xticklabels([t.replace("Supermarket", "SM") for t in ot], fontsize=8)
        ax.set_yticks(range(len(tiers)))
        ax.set_yticklabels(tiers, fontsize=8.5)
        for spine in ax.spines.values():
            spine.set_visible(False)
        ax.tick_params(colors=INK2, length=0)
        ax.set_title(head, fontsize=10, color=INK, loc="left", pad=8)
    fig.subplots_adjust(left=0.10, right=0.99, top=0.82, bottom=0.08, wspace=0.35)
    fig.savefig(FIG_DIR / "04_outlet_type_and_tier_matrix.png"); plt.close(fig)


def chart_05_establishment_trend_and_ratings(df: pd.DataFrame):
    yr = df.groupby("Outlet Establishment Year").agg(
        total=("Sales", "sum"), stores=("Outlet Identifier", "nunique"))
    rating = df["Rating"]
    fig, axes = _setup("Store Cohorts & Customer Ratings",
                       f"Left: sales by establishment cohort, labels = store count | right: rating "
                       f"distribution, mean {rating.mean():.2f}, n={len(df):,} reviews",
                       ncols=2, size=(11, 4.6))
    axA, axB = axes.flat
    bars = axA.bar(yr.index.astype(str), yr["total"], color=BLUE, width=0.6)
    for bar, y in zip(bars, yr.index):
        axA.annotate(f"{FMT(yr.loc[y, 'total'])}\n{int(yr.loc[y, 'stores'])} store"
                     f"{'s' if yr.loc[y, 'stores'] > 1 else ''}",
                     (bar.get_x() + bar.get_width() / 2, bar.get_height()),
                     xytext=(0, 3), textcoords="offset points", ha="center",
                     fontsize=7, color=INK)
    axA.set_ylim(0, yr["total"].max() * 1.18)
    _panel_title(axA, "Total sales by outlet cohort (est. year)")
    _style(axA, xlabel="Establishment year")

    bins = np.arange(0.5, 5.51, 0.5)
    n, edges, patches = axB.hist(rating, bins=bins, color=BLUE, edgecolor="white", linewidth=0.6)
    axB.axvline(rating.mean(), color=ORANGE, linewidth=1.8)
    axB.annotate(f"mean {rating.mean():.2f}", (rating.mean(), n.max() * 0.88),
                 xytext=(6, 0), textcoords="offset points", fontsize=8.5, color=INK)
    axB.set_xticks(np.arange(1, 5.01, 1))
    _panel_title(axB, "Rating distribution (1-5 stars)")
    _style(axA), _style(axB)
    _style(axB, xlabel="Rating")
    fig.subplots_adjust(left=0.07, right=0.99, top=0.82, bottom=0.13, wspace=0.25)
    fig.savefig(FIG_DIR / "05_establishment_trend_and_ratings.png"); plt.close(fig)


def chart_06_driver_correlations_and_visibility(df: pd.DataFrame):
    cols = ["Sales", "Item Visibility", "Item_Visibility_Raw", "Item Weight", "Rating", "Outlet_Age"]
    labels = ["Sales", "Visibility\n(clean)", "Visibility\n(raw)", "Weight", "Rating", "Outlet\nAge"]
    corr = df[cols].corr().values
    q = pd.qcut(df["Item Visibility"], 4, labels=["Q1 (low)", "Q2", "Q3", "Q4 (high)"])
    vis = df.groupby(q, observed=True)["Sales"].agg(avg="mean", n="size")
    fig, axes = _setup("What Drives Sales? Correlations & Visibility Bands",
                       f"Correlations with sales are near zero (|r| <= {abs(corr[0, 1:]).max():.3f}): "
                       f"visibility, weight, rating and outlet age do not move sales; the format gap is structural",
                       ncols=2, size=(11, 4.8))
    axA, axB = axes.flat
    cmapA = matplotlib.colors.LinearSegmentedColormap.from_list("div", [BLUE, MID_GRAY, DIV_RED])
    im = axA.imshow(corr, cmap=cmapA, vmin=-1, vmax=1)
    for i in range(len(cols)):
        for j in range(len(cols)):
            v = corr[i, j]
            axA.text(j, i, f"{v:+.2f}" if j != i else "1",
                     ha="center", va="center", fontsize=7.5,
                     color="white" if abs(v) > 0.6 else INK)
    n_ = len(cols)
    axA.set_xticks(range(n_)); axA.set_xticklabels(labels, fontsize=7)
    axA.set_yticks(range(n_)); axA.set_yticklabels(labels, fontsize=7)
    for spine in axA.spines.values():
        spine.set_visible(False)
    axA.tick_params(colors=INK2, length=0)
    axA.grid(False)
    _panel_title(axA, "Correlation matrix (Pearson)")

    bars = axB.bar(vis.index.astype(str), vis["avg"], color=BLUE, width=0.55)
    for bar, c in zip(bars, vis.index):
        axB.annotate(f"avg {vis.loc[c, 'avg']:.2f}\n({int(vis.loc[c, 'n']):,} listings)",
                     (bar.get_x() + bar.get_width() / 2, bar.get_height()),
                     xytext=(0, 3), textcoords="offset points", ha="center",
                     fontsize=7.5, color=INK)
    axB.set_ylim(0, vis["avg"].max() * 1.22)
    _panel_title(axB, "Avg sales by visibility quartile (cleaned)")
    _style(axA), _style(axB)
    _style(axB, xlabel="Item Visibility quartile")
    fig.subplots_adjust(left=0.08, right=0.99, top=0.82, bottom=0.15, wspace=0.3)
    fig.savefig(FIG_DIR / "06_driver_correlations_and_visibility.png"); plt.close(fig)


def chart_07_top_bottom_skus(df: pd.DataFrame):
    sku = df.groupby("Item Identifier"). agg(
        total=("Sales", "sum"), otype=("Item Type", "first"),
        reach=("Outlet Identifier", "nunique")).sort_values("total")
    bottom = sku.head(10)
    top = sku.tail(10)
    fig, axes = _setup("SKU Performance Extremes",
                       f"Top 10 vs bottom 10 of {df['Item Identifier'].nunique():,} SKUs - labels show "
                       f"category and outlet coverage; breadth of distribution separates winners",
                       ncols=2, size=(11, 5.4))
    for ax, part, color, head in zip(
            axes.flat, [top.iloc[::-1], bottom], [BLUE, AQUA],
            [f"Top 10 SKUs by total sales (lead {sku.index[-1]} at {FMT(sku['total'].max())})",
             f"Bottom 10 SKUs (floor {sku.index[0]} at {FMT(sku['total'].min())})"]):
        ax.barh(part.index, part["total"], color=color, height=0.6)
        for oid, row in part.iterrows():
            ax.annotate(f"{row['otype']} - {int(row['reach'])} outlet"
                        f"{'s' if row['reach'] > 1 else ''}",
                        (row["total"], oid), xytext=(5, -2),
                        textcoords="offset points", fontsize=7, color=INK2, va="center")
        ax.set_xlim(0, sku["total"].max() * 1.3)
        _panel_title(ax, head)
        _style(ax)
    fig.subplots_adjust(left=0.07, right=0.99, top=0.83, bottom=0.06, wspace=0.45)
    fig.savefig(FIG_DIR / "07_top_bottom_skus.png"); plt.close(fig)


def chart_08_breadth_vs_velocity_quadrant(df: pd.DataFrame):
    g = df.groupby("Item Type").agg(
        listings=("Sales", "size"), avg=("Sales", "mean"), total=("Sales", "sum"))
    fig, ax = _setup(
        "Category Strategy Quadrant - Breadth x Velocity",
        "X = active listings (breadth), Y = avg sales per listing (velocity), bubble = total sales; "
        "dotted medians split Stars / High-velocity Niches / Underperformers",
        size=(9.5, 6.8))
    size = (g["total"]) ** 0.5 / 1.4 + 18
    ax.scatter(g["listings"], g["avg"], s=size, color=BLUE, alpha=0.75,
               edgecolor="white", linewidth=1.2, zorder=3)
    mx, my = g["listings"].median(), g["avg"].median()
    ax.axvline(mx, color=INK2, linestyle=":", linewidth=1)
    ax.axhline(my, color=INK2, linestyle=":", linewidth=1)
    # Selected labels with per-category offsets to avoid collisions.
    offsets = {"Seafood": (0, -17), "Breakfast": (14, 0), "Snack Foods": (-30, 14),
               "Fruits and Vegetables": (16, -14), "Starchy Foods": (0, 12),
               "Others": (0, 12), "Baking Goods": (0, 12), "Health and Hygiene": (0, 12),
               "Breads": (0, 12), "Dairy": (0, 12), "Household": (0, 12),
               "Frozen Foods": (0, 12), "Meat": (0, 12), "Canned": (0, 12)}
    for cat, (x, y) in g[["listings", "avg"]].iterrows():
        if cat in offsets:
            ax.annotate(cat, (x, y), xytext=offsets[cat], textcoords="offset points",
                        ha="center", fontsize=7.5, color=INK)
    ax.annotate("STARS\nbroad + fast", (mx * 1.28, g["avg"].max() * 1.045),
                ha="center", fontsize=8, color=INK, fontweight="bold")
    ax.annotate("HIGH-VELOCITY\nNICHES", (30, g["avg"].max() * 0.985), fontsize=8,
                color=INK, fontweight="bold", va="top")
    ax.annotate("UNDERPERFORMERS\nnarrow + slow", (155, g["avg"].min() - 1.5),
                fontsize=8, color=INK2)
    ax.set_xlim(0, g["listings"].max() * 1.12)
    ax.set_ylim(g["avg"].min() * 0.92, g["avg"].max() * 1.12)
    _style(ax, xlabel="Active listings (breadth)", ylabel="Avg sales per listing")
    fig.subplots_adjust(left=0.09, right=0.97, top=0.87, bottom=0.08)
    fig.savefig(FIG_DIR / "08_breadth_vs_velocity_quadrant.png"); plt.close(fig)


def main() -> None:
    FIG_DIR.mkdir(parents=True, exist_ok=True)
    df = load_cleaned()
    chart_01_sales_by_category(df)
    chart_02_fat_and_super(df)
    chart_03_outlet_leaderboard(df)
    chart_04_outlet_type_and_tier_matrix(df)
    chart_05_establishment_trend_and_ratings(df)
    chart_06_driver_correlations_and_visibility(df)
    chart_07_top_bottom_skus(df)
    chart_08_breadth_vs_velocity_quadrant(df)
    files = sorted(FIG_DIR.glob("*.png"))
    print(f"Wrote {len(files)} figures to {FIG_DIR}")


if __name__ == "__main__":
    main()
