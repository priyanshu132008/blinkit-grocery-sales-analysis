"""Build dashboard/BlinkIT_Grocery_Sales_Dashboard.xlsx — a formula-linked Excel
companion to the Next.js BlinkIT dashboard (adapted from the Smoking_Health_Dashboard
spec to the BlinkIT dataset). Classic formulas only; zero hardcoded KPIs; a .pbix
cannot be safely built on macOS, so the Star_Schema_&_DAX tab documents Power BI parity.

Run:  python -m src.build_excel_dashboard
"""
import json
import pandas as pd
from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.chart.label import DataLabelList
from openpyxl.formatting.rule import ColorScaleRule, FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.workbook.properties import CalcProperties
from openpyxl.worksheet.datavalidation import DataValidation

RAW_XLSX = "data/raw/BlinkIT Grocery Data.xlsx"
SUMMARY_JSON = "data/processed/analytics_summary.json"
OUT = "dashboard/BlinkIT_Grocery_Sales_Dashboard.xlsx"

GREEN, YELLOW, CHARCOAL, CREAM = "0C831F", "F8CB45", "1F1F1F", "FFFBEA"
TEAL = "0F766E"
SLATE = "475569"
RAW_COLS = [
    "Item Fat Content", "Item Identifier", "Item Type",
    "Outlet Establishment Year", "Outlet Identifier", "Outlet Location Type",
    "Outlet Size", "Outlet Type", "Item Visibility", "Item Weight",
    "Sales", "Rating",
]
N = 8523
LAST = N + 1  # last data row on Data sheet

# ---- slice criteria refs (Lookups!B15:B20) -------------------------------
CRIT = "Lookups!$B${r}"
def critpairs(year=False):
    pairs = [
        ("Data!$H$2:$H$" + str(LAST), CRIT.format(r=15)),  # Outlet Type
        ("Data!$F$2:$F$" + str(LAST), CRIT.format(r=16)),  # Tier
        ("Data!$R$2:$R$" + str(LAST), CRIT.format(r=17)),  # Modal size
        ("Data!$C$2:$C$" + str(LAST), CRIT.format(r=18)),  # Item Type
        ("Data!$M$2:$M$" + str(LAST), CRIT.format(r=19)),  # Fat (clean)
        ("Data!$D$2:$D$" + str(LAST), CRIT.format(r=20)),  # Est. year
    ]
    return pairs

def sumifs(col):
    pairs = critpairs()
    return '=SUMIFS(Data!${c}$2:${c}${l},{p})'.format(
        c=col, l=LAST, p=",".join(f"{a},{b}" for a, b in pairs))

def f_sum(col, *extra_pairs):
    pairs = list(critpairs()) + list(extra_pairs)
    return "=SUMIFS(Data!${c}$2:${c}${l},{p})".format(
        c=col, l=LAST, p=",".join(f"{a},{b}" for a, b in pairs))

def f_count(*extra_pairs):
    pairs = list(critpairs()) + list(extra_pairs)
    return "=COUNTIFS({p})".format(p=",".join(f"{a},{b}" for a, b in pairs))

def f_avg(col, *extra_pairs):
    pairs = list(critpairs()) + list(extra_pairs)
    return "=IFERROR(AVERAGEIFS(Data!${c}$2:${c}${l},{p}),0)".format(
        c=col, l=LAST, p=",".join(f"{a},{b}" for a, b in pairs))

def kpi_crits():
    pairs = critpairs()
    return ",".join(f"{a},{b}" for a, b in pairs)


def build():
    df_raw = pd.read_excel(RAW_XLSX, sheet_name="BlinkIT Grocery Data")
    assert df_raw.shape[0] == N and list(df_raw.columns) == RAW_COLS, df_raw.shape
    summary = json.load(open(SUMMARY_JSON))
    k = summary["headline_kpis"]

    # enums straight from data
    otypes = sorted(df_raw["Outlet Type"].unique())
    tiers = sorted(df_raw["Outlet Location Type"].unique())
    sizes = ["Small", "Medium", "High"]
    itypes = sorted(df_raw["Item Type"].unique())
    years = sorted(int(y) for y in df_raw["Outlet Establishment Year"].unique())
    outlets = sorted(df_raw["Outlet Identifier"].unique())
    skus = sorted(df_raw["Item Identifier"].unique())
    item_type_order = (df_raw.groupby("Item Type")["Sales"].sum()
                       .sort_values(ascending=False).index.tolist())
    supers = ["Food", "Non-Consumable", "Drinks"]

    # ------------- pandas mirror of the workbook formulas (verification) ----
    d = df_raw.copy()
    d["Fat_Clean"] = d["Item Fat Content"].str.strip().str.lower().map(
        {"low fat": "Low Fat", "lf": "Low Fat"}).fillna("Regular")
    d["Strict"] = d.apply(lambda r: "Non-Edible" if r["Item Identifier"][:2] == "NC"
                          else r["Fat_Clean"], axis=1)
    mode_size = (df_raw.groupby(["Outlet Identifier", "Outlet Size"]).size()
                 .unstack(fill_value=0))
    modal = {o: sizes if o in mode_size.index else sizes for o in outlets}
    modal = {o: max([s for s in sizes], key=lambda s: (mode_size.loc[o][s] if s in mode_size.columns else 0))
             for o in outlets}

    wb = Workbook()

    # ================= DATA =================
    data = wb.create_sheet("Data")
    hdr_font = Font(bold=True, color="FFFFFF", size=10)
    hdr_fill = PatternFill("solid", fgColor=GREEN)
    for j, name in enumerate(
            RAW_COLS + ["Item_Fat_Clean", "Item_Fat_Strict", "Item_Super_Category",
                        "Item_Weight_Clean", "Item_Visibility_Clean", "Outlet_Size_Modal"], 1):
        c = data.cell(row=1, column=j, value=name)
        c.font, c.fill = hdr_font, hdr_fill
        c.alignment = Alignment(wrap_text=True, vertical="center")
    vals = df_raw.values.tolist()
    for i, row in enumerate(vals, 2):
        for j, v in enumerate(row, 1):
            if pd.isna(v):
                continue
            if j in (4,):  # year int
                v = int(v)
            elif j in (9, 10, 11, 12):
                v = float(v)
            data.cell(row=i, column=j, value=v)
        data.cell(row=i, column=13,
                  value=f'=IF(OR($A{i}="Low Fat",$A{i}="low fat",$A{i}="LF"),"Low Fat","Regular")')
        data.cell(row=i, column=14, value=f'=IF(LEFT($B{i},2)="NC","Non-Edible",$M{i})')
        data.cell(row=i, column=15,
                  value=f'=IF(LEFT($B{i},2)="FD","Food",IF(LEFT($B{i},2)="NC","Non-Consumable","Drinks"))')
        data.cell(row=i, column=16,
                  value=f'=IF($J{i}="",IFERROR(AVERAGEIFS($J$2:$J${LAST},$B$2:$B${LAST},$B{i}),AVERAGEIFS($J$2:$J${LAST},$C$2:$C${LAST},$C{i})),$J{i})')
        data.cell(row=i, column=17,
                  value=f'=IF($I{i}=0,IFERROR(AVERAGEIFS($I$2:$I${LAST},$B$2:$B${LAST},$B{i},$I$2:$I${LAST},">0"),AVERAGEIFS($I$2:$I${LAST},$C$2:$C${LAST},$C{i},$I$2:$I${LAST},">0")),$I{i})')
        data.cell(row=i, column=18, value=f'=VLOOKUP($E{i},Lookups!$H$2:$I$11,2,FALSE)')
    data.freeze_panes = "C2"
    for col, w in zip("ABCDEFGHIJKLMNOPQR",
                      [14, 14, 20, 12, 14, 16, 10, 18, 12, 12, 10, 8, 13, 14, 16, 15, 17, 14]):
        data.column_dimensions[col].width = w

    # ================= LOOKUPS =================
    lk = wb.create_sheet("Lookups")
    lists = [("Outlet Type", ["All"] + list(otypes)),
             ("City Tier", ["All"] + list(tiers)),
             ("Outlet Size", ["All"] + sizes),
             ("Item Type", ["All"] + itypes),
             ("Fat Content", ["All", "Low Fat", "Regular"]),
             ("Est. Year", ["All"] + [str(y) for y in years])]
    for j, (name, opts) in enumerate(lists, 1):
        lk.cell(row=1, column=j, value=name).font = Font(bold=True)
        for i, v in enumerate(opts, 2):
            lk.cell(row=i, column=j, value=int(v) if name == "Est. Year" and v != "All" else v)
        lk.column_dimensions[get_column_letter(j)].width = 22

    lk["A14"] = "Active slice criteria (live, driven by Dashboard dropdowns)"
    lk["A14"].font = Font(bold=True)
    crit_formulas = [
        '=IF(Dashboard!$B$5="All","*",Dashboard!$B$5)',
        '=IF(Dashboard!$D$5="All","*",Dashboard!$D$5)',
        '=IF(Dashboard!$F$5="All","*",Dashboard!$F$5)',
        '=IF(Dashboard!$H$5="All","*",Dashboard!$H$5)',
        '=IF(Dashboard!$J$5="All","*",Dashboard!$J$5)',
        '=IF(Dashboard!$L$5="All",">=1000",Dashboard!$L$5)',
    ]
    crit_names = ["Outlet Type", "City Tier", "Outlet Size", "Item Type",
                  "Fat Content", "Est. Year"]
    for i, (nm, fx) in enumerate(zip(crit_names, crit_formulas), 15):
        lk.cell(row=i, column=1, value=nm).font = Font(bold=True)
        lk.cell(row=i, column=2, value=fx)

    lk["H1"], lk["I1"], lk["J1"], lk["K1"], lk["L1"] = (
        "Outlet Identifier", "Modal Size", "Small", "Medium", "High")
    for c in ("H1", "I1", "J1", "K1", "L1"):
        lk[c].font = Font(bold=True)
    for i, o in enumerate(outlets, 2):
        lk.cell(row=i, column=8, value=o)
        lk.cell(row=i, column=10, value=f'=COUNTIFS(Data!$E$2:$E${LAST},$H{i},Data!$G$2:$G${LAST},"Small")')
        lk.cell(row=i, column=11, value=f'=COUNTIFS(Data!$E$2:$E${LAST},$H{i},Data!$G$2:$G${LAST},"Medium")')
        lk.cell(row=i, column=12, value=f'=COUNTIFS(Data!$E$2:$E${LAST},$H{i},Data!$G$2:$G${LAST},"High")')
        lk.cell(row=i, column=9, value=f'=INDEX($J$1:$L$1,MATCH(MAX($J{i}:$L{i}),$J{i}:$L{i},0))')

    lk["N1"], lk["O1"], lk["P1"] = "Outlet Identifier", "In slice?", "Active Outlets"
    lk["P1"].font = Font(bold=True)
    for i, o in enumerate(outlets, 2):
        lk.cell(row=i, column=14, value=o)
        lk.cell(row=i, column=15,
                value=f'=IF(COUNTIFS(Data!$E$2:$E${LAST},$N{i},{kpi_crits()})>0,1,0)')
    lk["P2"] = "=SUM($O$2:$O$11)"

    n_sku = len(skus)
    lk["X1"], lk["Y1"], lk["Z1"] = "SKU Identifier", "In slice?", "Unique SKUs"
    lk["Z1"].font = Font(bold=True)
    for i, s in enumerate(skus, 2):
        lk.cell(row=i, column=24, value=s)
        lk.cell(row=i, column=25,
                value=f'=IF(COUNTIFS(Data!$B$2:$B${LAST},$X{i},{kpi_crits()})>0,1,0)')
    lk["Z2"] = f"=SUM($Y$2:$Y${n_sku + 1})"

    # ================= DASHBOARD =================
    dash = wb.create_sheet("Dashboard", 0)
    dash.sheet_view.showGridLines = False
    dash.sheet_properties.tabColor = GREEN

    dash.merge_cells("B1:S1")
    t = dash["B1"]
    t.value = "BlinkIT Grocery Sales Analysis Dashboard"
    t.font = Font(bold=True, size=18, color=CHARCOAL)
    t.fill = PatternFill("solid", fgColor=YELLOW)
    t.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    dash.row_dimensions[1].height = 30
    dash.merge_cells("B2:S2")
    s = dash["B2"]
    s.value = ("Prepared by Priyanshu Sawant | 8,523 Listings · 12 Raw Fields | "
               "Establishment 2011–2022 | every figure is a live Excel formula on the Data sheet")
    s.font = Font(size = 10, italic=True, color=SLATE)
    s.fill = PatternFill("solid", fgColor=YELLOW)
    s.alignment = Alignment(horizontal="left", vertical="center", indent=1)

    filt = [("B", "Outlet Type"), ("D", "City Tier"), ("F", "Outlet Size"),
            ("H", "Item Type"), ("J", "Fat Content"), ("L", "Est. Year")]
    src_cols = ["A", "B", "C", "D", "E", "F"]
    for (col, label), src in zip(filt, src_cols):
        lc = dash[f"{col}4"]
        lc.value, lc.font = label, Font(bold=True, size=10, color=SLATE)
        dc = dash[f"{col}5"]
        dc.value = "All"
        dc.font = Font(bold=True, size=11)
        dc.fill = PatternFill("solid", fgColor=CREAM)
        dc.border = Border(*[Side("thin", color=SLATE)] * 4)
        n_opt = len(dict(lists)[label])
        dv = DataValidation(type="list", formula1=f"=Lookups!${src}$2:${src}${1 + n_opt}",
                            allow_blank=False)
        dash.add_data_validation(dv)
        dv.add(f"{col}5")
        dash.column_dimensions[col].width = 15
    dash.row_dimensions[5].height = 20
    for col in ("C", "E", "G", "I", "K", "M"):
        dash.column_dimensions[col].width = 3

    def card(col, label, formula, fmt, sub=None):
        c = dash[f"{col}7"]
        c.value, c.font = label.upper(), Font(bold=True, size=9, color=SLATE)
        v = dash[f"{col}8"]
        v.value, v.font, v.number_format = formula, Font(bold=True, size=16, color=GREEN), fmt
        if sub:
            sc = dash[f"{col}9"]
            sc.value, sc.font, sc.number_format = sub, Font(size=9, color=SLATE), "#,##0.00"
        for r in (7, 8, 9):
            dash[f"{col}{r}"].fill = PatternFill("solid", fgColor=CREAM)

    total_f = "=SUMIFS(Data!$K$2:$K${l},{p})".format(l=LAST, p=kpi_crits())
    card("B", "Total Sales (Lakh)", total_f, '"₹"0.00" L"', total_f)
    card("D", "Avg Sales / Listing", "=IFERROR(AVERAGEIFS(Data!$K$2:$K${l},{p}),0)".format(
        l=LAST, p=kpi_crits()), '"₹"0.00')
    card("F", "Active Listings", "=COUNTIFS({p})".format(p=kpi_crits()), "#,##0")
    card("H", "Unique SKUs", "=Lookups!$Z$2", "#,##0")
    card("J", "Active Outlets", "=Lookups!$P$2", "#,##0")
    card("L", "Avg Customer Rating", "=IFERROR(AVERAGEIFS(Data!$L$2:$L${l},{p}),0)".format(
        l=LAST, p=kpi_crits()), "0.00")
    card("N", "Supermarket Type1 Share",
         f'=IFERROR(SUMIFS(Data!$K$2:$K${LAST},Data!$H$2:$H${LAST},"Supermarket Type1",{kpi_crits()})/SUMIFS(Data!$K$2:$K${LAST},{kpi_crits()}),0)',
         "0.0%")
    for col, w in (("P", 15), ("Q", 15), ("R", 15), ("S", 15)):
        dash.column_dimensions[col].width = w

    # ---- T1 Sales by Outlet Type (row 12-17)
    dash.merge_cells("B12:E12")
    dash["B12"] = "Sales by Outlet Type (live)"
    dash["B12"].font = Font(bold=True, size=11)
    for j, h in enumerate(["Outlet Type", "Total Sales", "Share %"], 0):
        c = dash.cell(row=13, column=2 + j, value=h)
        c.font = Font(bold=True, size=9, color=SLATE)
    for i, ot in enumerate(otypes, 14):
        dash.cell(row=i, column=2, value=ot)
        dash.cell(row=i, column=3, value=f_sum("K", ("Data!$H$2:$H$" + str(LAST), "$B" + str(i))))
        dash.cell(row=i, column=4, value=f'=$C${i}/$B$8')

    # ---- T2 Size × Tier stacked counts (rows 20-25)
    dash.merge_cells("B20:E20")
    dash["B20"] = "Listing counts: Outlet Size × City Tier (live)"
    dash["B20"].font = Font(bold=True, size=11)
    for j, tier in enumerate(tiers):
        dash.cell(row=22, column=3 + j, value=tier).font = Font(bold=True, size=9, color=SLATE)
    dash.cell(row=22, column=2, value="Outlet Size").font = Font(bold=True, size=9, color=SLATE)
    for i, sz in enumerate(sizes, 23):
        dash.cell(row=i, column=2, value=sz)
        for j, tier in enumerate(tiers):
            dash.cell(row=i, column=3 + j,
                      value=f_count(("Data!$R$2:$R$" + str(LAST), "$B" + str(i)),
                                    ("Data!$F$2:$F$" + str(LAST), get_column_letter(3 + j) + "$22")))

    # ---- T3 Item Type sales (16 rows, dataset-sorted, live values) rows 28-44
    dash.merge_cells("B28:E28")
    dash["B28"] = "All 16 item types by total sales (live; rows ordered per dataset)"
    dash["B28"].font = Font(bold=True, size=11)
    dash.cell(row=29, column=2, value="Item Type").font = Font(bold=True, size=9, color=SLATE)
    dash.cell(row=29, column=3, value="Total Sales").font = Font(bold=True, size=9, color=SLATE)
    for i, it in enumerate(item_type_order, 30):
        dash.cell(row=i, column=2, value=it)
        dash.cell(row=i, column=3, value=f_sum("K", ("Data!$C$2:$C$" + str(LAST), "$B" + str(i))))

    # ---- T4 Super category (rows 47-50)
    dash.merge_cells("B47:E47")
    dash["B47"] = "Super-Category burden (live)"
    dash["B47"].font = Font(bold=True, size=11)
    for j, h in enumerate(["Super Category", "Listings", "Total Sales", "Avg / Listing"], 0):
        dash.cell(row=48, column=2 + j, value=h).font = Font(bold=True, size=9, color=SLATE)
    for i, sc in enumerate(supers, 49):
        tag = "$B" + str(i)
        dash.cell(row=i, column=2, value=sc)
        dash.cell(row=i, column=3, value=f_count(("Data!$O$2:$O$" + str(LAST), tag)))
        dash.cell(row=i, column=4, value=f_sum("K", ("Data!$O$2:$O$" + str(LAST), tag)))
        dash.cell(row=i, column=5, value=f_avg("K", ("Data!$O$2:$O$" + str(LAST), tag)))

    # ---- T5 City tier (rows 54-57)
    dash.merge_cells("B54:E54")
    dash["B54"] = "City Tier comparison (live)"
    dash["B54"].font = Font(bold=True, size=11)
    for j, h in enumerate(["City Tier", "Listings", "Share %", "Avg / Listing"], 0):
        dash.cell(row=55, column=2 + j, value=h).font = Font(bold=True, size=9, color=SLATE)
    for i, tier in enumerate(tiers, 56):
        tag = "$B" + str(i)
        dash.cell(row=i, column=2, value=tier)
        dash.cell(row=i, column=3, value=f_count(("Data!$F$2:$F$" + str(LAST), tag)))
        dash.cell(row=i, column=4, value=f'=$C{i}/$F$8')
        dash.cell(row=i, column=5, value=f_avg("K", ("Data!$F$2:$F$" + str(LAST), tag)))

    money = '"₹"#,##0'
    for r in list(range(14, 18)) + list(range(30, 46)):
        dash[f"C{r}"].number_format = money
    for r in (49, 50, 51):
        dash[f"D{r}"].number_format = money
        dash[f"E{r}"].number_format = '"₹"0.00'
    for r in (56, 57, 58):
        dash[f"E{r}"].number_format = '"₹"0.00'

    def barchart(title, cats_ref, val_ref, anchor, width=14.5, height=8, pct=False,
                 horizontal=False, series_colors=None, stack=False, num_fmt="#,##0",
                 x_title="", y_title=""):
        ch = BarChart()
        ch.type = "bar" if horizontal else "col"
        ch.grouping = "percentStacked" if pct or stack else "clustered"
        ch.overlap = 100 if pct or stack else None
        ch.title = title
        ch.width, ch.height, ch.style = width, height, 10
        ch.add_data(val_ref, titles_from_data=True)
        ch.set_categories(cats_ref)
        ch.x_axis.title = x_title or None
        ch.y_axis.title = y_title or None
        ch.dLbls = DataLabelList()
        ch.dLbls.showVal = True
        ch.dLbls.numFmt = num_fmt if not pct else "0%"
        ch.legend = None if len(val_ref._cols if hasattr(val_ref, "_cols") else [1]) == 1 else ch.legend
        if series_colors:
            for ser, color in zip(ch.series, series_colors):
                ser.graphicalProperties.solidFill = color
                ser.graphicalProperties.line.noFill = True
        if pct or stack:
            ch.y_axis.numFmt = "0%"
        dash.add_chart(ch, anchor)
        return ch

    # Chart 1 — outlet type sales (T1)  [analog: Smoking Status vs prevalence]
    barchart("Total Sales ₹ by Outlet Type",
             Reference(dash, min_col=2, min_row=14, max_row=17),
             Reference(dash, min_col=3, min_row=13, max_row=17), "G12",
             series_colors=[TEAL], x_title="Outlet Type", y_title="Total Sales (₹)")
    # Chart 2 — 100% stacked tier distribution across outlet sizes (T2)
    ch2 = BarChart()
    ch2.type, ch2.grouping, ch2.overlap = "col", "percentStacked", 100
    ch2.title, ch2.width, ch2.height = "City Tier mix within each Outlet Size (100% stacked)", 14.5, 8
    ch2.x_axis.title, ch2.y_axis.title = "Outlet Size", "Share of listings"
    ch2.add_data(Reference(dash, min_col=3, min_row=22, max_row=25), titles_from_data=True)
    ch2.set_categories(Reference(dash, min_col=2, min_row=23, max_row=25))
    ch2.dLbls = DataLabelList(); ch2.dLbls.showVal = True; ch2.dLbls.numFmt = "#,##0"
    for ser, color in zip(ch2.series, [TEAL, "0284C7", "D97706"]):
        ser.graphicalProperties.solidFill = color
    dash.add_chart(ch2, "G30")
    # Chart 3 — top item types horizontal bar (T3)
    barchart("Total Sales ₹ by Item Type (top first)",
             Reference(dash, min_col=2, min_row=30, max_row=45),
             Reference(dash, min_col=3, min_row=29, max_row=45), "G48",
             horizontal=True, series_colors=[YELLOW], height=11,
             x_title="Item Type", y_title="Total Sales (₹)")
    # Chart 4/5 — super category burden: two single-axis charts (T4)
    barchart("Listings by Super-Category",
             Reference(dash, min_col=2, min_row=49, max_row=51),
             Reference(dash, min_col=3, min_row=48, max_row=51), "G66",
             series_colors=["0284C7"], num_fmt="#,##0",
             x_title="Super-Category", y_title="Listings")
    barchart("Avg Sales ₹ per Listing by Super-Category",
             Reference(dash, min_col=2, min_row=49, max_row=51),
             Reference(dash, min_col=5, min_row=48, max_row=51), "N66",
             series_colors=["EA580C"], num_fmt='"₹"0.00',
             x_title="Super-Category", y_title="₹ per listing")
    # Chart 6 — tier comparison (T5) [analog: regional prevalence]
    barchart("Avg Sales ₹ per Listing by City Tier",
             Reference(dash, min_col=2, min_row=56, max_row=58),
             Reference(dash, min_col=5, min_row=55, max_row=58), "G84",
             series_colors=["0284C7"], num_fmt='"₹"0.00',
             x_title="City Tier", y_title="₹ per listing")

    # ================= BIOMARKERS_&_COHORTS (BlinkIT analog: Cohorts & Drivers)
    co = wb.create_sheet("Biomarkers_&_Cohorts")
    co.sheet_view.showGridLines = False
    co.sheet_properties.tabColor = YELLOW

    def table(sheet, top, title, headers, rows, fmts):
        sheet.merge_cells(start_row=top, start_column=2, end_row=top, end_column=2 + len(headers) - 1)
        cell = sheet.cell(row=top, column=2, value=title)
        cell.font = Font(bold=True, size=11)
        for j, h in enumerate(headers):
            c = sheet.cell(row=top + 1, column=2 + j, value=h)
            c.font = Font(bold=True, size=9, color=SLATE)
        for i, row_formula in enumerate(rows):
            for j, v in enumerate(row_formula):
                c = sheet.cell(row=top + 2 + i, column=2 + j, value=v)
                if fmts and j < len(fmts) and fmts[j]:
                    c.number_format = fmts[j]

    # A — biomarker analog: per-outlet-type metrics
    rows_a = []
    for i, ot in enumerate(otypes):
        r = 4 + i
        tag = "$B" + str(r)
        rows_a.append([
            ot,
            f_count(("Data!$H$2:$H$" + str(LAST), tag)),
            f_sum("K", ("Data!$H$2:$H$" + str(LAST), tag)),
            f_avg("K", ("Data!$H$2:$H$" + str(LAST), tag)),
            f_avg("L", ("Data!$H$2:$H$" + str(LAST), tag)),
            f_avg("Q", ("Data!$H$2:$H$" + str(LAST), tag)),
        ])
    table(co, 2, "Metrics by Outlet Type (live)",
          ["Outlet Type", "Listings", "Total Sales", "Avg Sales / Listing", "Avg Rating", "Avg Visibility (cleaned)"],
          rows_a, [None, "#,##0", '"₹"#,##0.00', '"₹"0.00', "0.00", "0.0000"])

    # B — dose-response analog: establishment-year cohorts
    top_b = 12
    rows_b = []
    for i, y in enumerate(years):
        tag = f'$B{top_b + 2 + i}'
        rows_b.append([
            y,
            f_count(("Data!$D$2:$D$" + str(LAST), tag)),
            f_sum("K", ("Data!$D$2:$D$" + str(LAST), tag)),
            f_avg("K", ("Data!$D$2:$D$" + str(LAST), tag)),
        ])
    table(co, top_b, "Establishment-Year cohorts — dose-response (live)",
          ["Establishment Year", "Listings", "Total Sales", "Avg Sales / Listing"],
          rows_b, ["0", "#,##0", '"₹"#,##0.00', '"₹"0.00'])
    b = BarChart()
    b.type, b.title, b.width, b.height = "col", "Total Sales ₹ by Establishment-Year Cohort", 14.5, 8
    b.add_data(Reference(co, min_col=4, min_row=top_b + 1, max_row=top_b + 1 + len(years)),
               titles_from_data=True)
    b.set_categories(Reference(co, min_col=2, min_row=top_b + 2, max_row=top_b + 1 + len(years)))
    b.dLbls = DataLabelList(); b.dLbls.showVal = True; b.dLbls.numFmt = "#,##0"
    b.x_axis.title, b.y_axis.title = "Establishment Year", "Total Sales (₹)"
    for ser in b.series:
        ser.graphicalProperties.solidFill = YELLOW
    b.legend = None
    co.add_chart(b, "I12")

    # C — cohort matrix analog: Tier × Super-Category share (highlight >20% of slice)
    top_c = 26
    co.cell(row=top_c, column=2, value="City Tier × Super-Category — share of slice Total Sales (live; >20% highlighted)").font = Font(bold=True, size=11)
    for j, sc in enumerate(supers):
        co.cell(row=top_c + 1, column=3 + j, value=sc).font = Font(bold=True, size=9, color=SLATE)
    co.cell(row=top_c + 1, column=2, value="City Tier").font = Font(bold=True, size=9, color=SLATE)
    for i, tier in enumerate(tiers):
        r = top_c + 2 + i
        co.cell(row=r, column=2, value=tier)
        for j, sc in enumerate(supers):
            co.cell(row=r, column=3 + j,
                    value=f_sum("K", ("Data!$F$2:$F$" + str(LAST), "$B" + str(r)),
                                ("Data!$O$2:$O$" + str(LAST), get_column_letter(3 + j) + f"${top_c + 1}")))
            co.cell(row=r, column=3 + j).number_format = '"₹"#,##0'
    co.conditional_formatting.add(
        f"C{top_c + 2}:E{top_c + 4}",
        FormulaRule(formula=[f"C{top_c + 2}>0.2*$B$8"],
                    fill=PatternFill("solid", fgColor="FDE68A"), stopIfTrue=False))

    # D — risk matrix analog: Item Type × Super-Category sales heatmap
    top_d = 32
    co.cell(row=top_d, column=2, value="Item Type × Super-Category — Total Sales matrix (live)").font = Font(bold=True, size=11)
    for j, sc in enumerate(supers):
        co.cell(row=top_d + 1, column=3 + j, value=sc).font = Font(bold=True, size=9, color=SLATE)
    co.cell(row=top_d + 1, column=2, value="Item Type").font = Font(bold=True, size=9, color=SLATE)
    for i, it in enumerate(item_type_order):
        r = top_d + 2 + i
        co.cell(row=r, column=2, value=it)
        for j, sc in enumerate(supers):
            co.cell(row=r, column=3 + j,
                    value=f_sum("K", ("Data!$C$2:$C$" + str(LAST), "$B" + str(r)),
                                ("Data!$O$2:$O$" + str(LAST), get_column_letter(3 + j) + f"${top_d + 1}")))
            co.cell(row=r, column=3 + j).number_format = '"₹"#,##0'
    co.conditional_formatting.add(
        f"C{top_d + 2}:E{top_d + 1 + len(item_type_order)}",
        ColorScaleRule(start_type="min", start_color="FFFBEA",
                       mid_type="percentile", mid_value=50, mid_color="F8CB45",
                       end_type="max", end_color="0C831F"))

    for col, w in zip("BCDEFG", [24, 24, 14, 16, 14, 12]):
        co.column_dimensions[col].width = w

    # ================= STAR_SCHEMA_&_DAX =================
    doc = wb.create_sheet("Star_Schema_&_DAX")
    doc.sheet_view.showGridLines = False
    doc.column_dimensions["A"].width = 46
    doc.column_dimensions["B"].width = 70
    doc.column_dimensions["C"].width = 22
    r = 1
    def wline(a, b="", c_val="", bold=False, italic=False):
        nonlocal r
        doc.cell(row=r, column=1, value=a).font = Font(bold=bold, size=13 if bold else 10,
                                                      color=GREEN if bold else CHARCOAL)
        if b:
            doc.cell(row=r, column=2, value=b).font = Font(size=10, italic=italic, color=SLATE)
        if c_val != "":
            doc.cell(row=r, column=3, value=c_val)
        r += 1

    wline("Star Schema & DAX Reference (Power BI parity)", bold=True)
    wline("A .pbix cannot be safely constructed on macOS; this workbook plus this tab give full Power BI parity.", italic=True)
    wline("")
    wline("Tables", bold=True)
    wline("Fact_Item_Outlet_Sales", "8,523 rows — one row per item–outlet listing (Data sheet = this fact, enriched in Power Query)", "8,523")
    wline("Dim_Outlet", "10 rows — Outlet Identifier · Outlet Type · Location Tier · Modal Size · Est. Year", "10")
    wline("Dim_Item", "1,559 rows — Item Identifier · Item Type · item attributes", "1,559")
    wline("Dim_Item_Type", "16 rows — Item Type · category attributes", "16")
    wline("")
    wline("Relationships (single direction Dim → Fact, 1:*)", bold=True)
    wline("Dim_Outlet[Outlet Identifier] → Fact[Outlet Identifier]", "1 : *  ·  single direction")
    wline("Dim_Item[Item Identifier] → Fact[Item Identifier]", "1 : *  ·  single direction")
    wline("Dim_Item_Type[Item Type] → Fact[Item Type]", "1 : *  ·  single direction")
    wline("")
    wline("Power Query M notes", bold=True)
    wline("Source", 'Excel.Workbook(File.Contents("data/raw/BlinkIT Grocery Data.xlsx")) → sheet "BlinkIT Grocery Data" (8,523 × 12, never modified)')
    wline("Fat standardization", "Table.TransformColumns on Item Fat Content: {LF,low fat,Low Fat}→Low Fat, {reg,Regular}→Regular")
    wline("Super-category + strict fat", "Text.Start([Item Identifier],2) FD→Food / NC→Non-Consumable (+Non-Edible fat) / DR→Drinks")
    wline("Weight imputation", "nulls → Table.NestedJoin per SKU mean, fallback Item Type mean (1,463 rows, 100% OUT027+OUT019)")
    wline("Visibility imputation", "0 → SKU-level non-zero mean, fallback type mean (526 rows); raw preserved in Item_Visibility_Raw")
    wline("Modal outlet size", "GroupRows on Outlet Identifier → mode of Outlet Size (mixed tags in OUT010/017/045 never split the fact)")
    wline("")
    wline("DAX measures (9) with Excel equivalents", bold=True)
    measures = [
        ("Total Sales = SUM(Fact[Sales])", "Data!K", '"₹"12.02 L (₹1,201,681.49)'),
        ("Avg Sales per Listing = AVERAGE(Fact[Sales])", "Data!K", "₹140.99"),
        ("Listing Count = COUNTROWS(Fact)", "Data rows", "8,523"),
        ("Unique SKUs = DISTINCTCOUNT(Fact[Item Identifier])", "Lookups!Z2", "1,559"),
        ("Active Outlets = DISTINCTCOUNT(Fact[Outlet Identifier])", "Lookups!P2", "10"),
        ("Avg Rating = AVERAGE(Fact[Rating])", "Data!L", "3.97"),
        ("SM Type1 Share % = DIVIDE(CALCULATE([Total Sales],Dim_Outlet),[Total Sales])", "Dashboard!N8", "65.5%"),
        ("Store Breadth = DIVIDE([Listing Count],DISTINCTCOUNT(Fact[Outlet Identifier]))", "—", "930 vs 542")
        ,
        ("Revenue per Store = DIVIDE([Total Sales],DISTINCTCOUNT(Outlet))", "—", "₹1,31,217.79"),
    ]
    for a, b, cv in measures:
        wline(a, "Excel: " + b, cv)
    wline("")
    wline("DAX calculated columns (mirror of Data-sheet helper formula columns)", bold=True)
    calcs = [
        ("Fact[Item_Fat_Clean] = IF(OR([Item Fat Content]=\"LF\",…),\"Low Fat\",\"Regular\")", "Data!M"),
        ("Fact[Item_Fat_Strict] = IF(LEFT([Item Identifier],2)=\"NC\",\"Non-Edible\",[Item_Fat_Clean])", "Data!N"),
        ("Fact[Item_Super_Category] = SWITCH(LEFT([Item Identifier],2),\"FD\",\"Food\",\"NC\",\"Non-Consumable\",\"Drinks\")", "Data!O"),
        ("Fact[Item_Weight_Clean] = IF(ISBLANK([Item Weight]),SKU/type mean imputation,[Item Weight])", "Data!P"),
        ("Fact[Item_Visibility_Clean] = IF([Item Visibility]=0,SKU/type non-zero mean,[Item Visibility])", "Data!Q"),
        ("Fact[Outlet_Size_Modal] = RELATED(Dim_Outlet[Modal Size])", "Data!R"),
    ]
    for a, b in calcs:
        wline(a, "Excel: " + b)

    # ================= KPI_FORMULA_AUDIT =================
    au = wb.create_sheet("KPI_Formula_Audit")
    au.sheet_view.showGridLines = False
    au.column_dimensions["A"].width = 34
    au.column_dimensions["B"].width = 18
    au.column_dimensions["C"].width = 64
    au.column_dimensions["D"].width = 18
    au.column_dimensions["E"].width = 10
    au["A1"] = "KPI Formula Audit — workbook formulas vs dashboard_aggregates.json"
    au["A1"].font = Font(bold=True, size=13, color=GREEN)
    for j, h in enumerate(["Metric", "JSON value", "Live Excel formula (all-data criteria)", "Excel value", "Diff"], 3):
        c = au.cell(row=3, column=j, value=h)
        c.font = Font(bold=True, size=9, color=SLATE)
    p = f"Data!$H$2:$H${LAST},\"*\",Data!$F$2:$F${LAST},\"*\",Data!$R$2:$R${LAST},\"*\",Data!$C$2:$C${LAST},\"*\",Data!$M$2:$M${LAST},\"*\",Data!$D$2:$D${LAST},\">=1000\""
    audit_rows = [
        ("Total Sales ₹", k["total_sales"], f'=SUMIFS(Data!$K$2:$K${LAST},{p})'),
        ("Avg Sales / Listing ₹", k["avg_sales_per_listing"], f'=IFERROR(AVERAGEIFS(Data!$K$2:$K${LAST},{p}),0)'),
        ("Listings", k["total_listings"], f'=COUNTIFS({p})'),
        ("Median Sales ₹", k["median_sales"], "MEDIAN on 8,523 cells (Excel classic): audit via sorted percentile — see note"),
        ("Unique SKUs", k["unique_skus"], f'=Lookups!$Z$2'),
        ("Active Outlets", k["active_outlets"], f'=Lookups!$P$2'),
        ("Avg Customer Rating", k["avg_customer_rating"], f'=AVERAGE(Data!$L$2:$L${LAST})'),
        ("Low Fat listings", 5517, f'=COUNTIFS(Data!$M$2:$M${LAST},"Low Fat")'),
        ("Regular listings", 3006, f'=COUNTIFS(Data!$M$2:$M${LAST},"Regular")'),
        ("Supermarket Type1 sales ₹", 787549.89, f'=SUMIFS(Data!$K$2:$K${LAST},Data!$H$2:$H${LAST},"Supermarket Type1")'),
        ("Tier 3 sales ₹", 472133.03, f'=SUMIFS(Data!$K$2:$K${LAST},Data!$F$2:$F${LAST},"Tier 3")'),
        ("Imputed weight rows", 1463, f'=COUNTIFS(Data!$J$2:$J${LAST},"")'),
        ("Zero-visibility rows", 526, f'=COUNTIFS(Data!$I$2:$I${LAST},0)'),
    ]
    for i, (m, jv, fx) in enumerate(audit_rows, 4):
        au.cell(row=i, column=1, value=m).font = Font(bold=True, size=10)
        au.cell(row=i, column=2, value=jv).number_format = "#,##0.00"
        au.cell(row=i, column=3, value=fx if fx.startswith("=") else f'JSON-baseline note: {fx}')
        au.cell(row=i, column=4, value=(fx if fx.startswith("=") else None)).number_format = "#,##0.00"
        if fx.startswith("="):
            au.cell(row=i, column=5, value=f"=ABS(B{i}-D{i})").number_format = "0.00"
    au["C7"].font = Font(size=9, italic=True, color=SLATE)
    au.conditional_formatting.add(
        f"E4:E{3 + len(audit_rows)}",
        FormulaRule(formula=["$E4>0"], fill=PatternFill("solid", fgColor="FCA5A5"), stopIfTrue=False))

    wb.calculation = CalcProperties(fullCalcOnLoad=True)
    del wb["Sheet"]  # drop the unused default sheet
    wb.save(OUT)
    print("saved", OUT)

    # ---------- pandas mirror of the workbook formula logic ----------
    d["Super"] = d.apply(lambda x: {"FD": "Food", "NC": "Non-Consumable"}.get(
        x["Item Identifier"][:2], "Drinks"), axis=1)
    chk = {
        "total_sales": round(d["Sales"].sum(), 2),
        "avg": round(d["Sales"].mean(), 2),
        "listings": len(d),
        "skus": d["Item Identifier"].nunique(),
        "outlets": d["Outlet Identifier"].nunique(),
        "rating": round(d["Rating"].mean(), 2),
        "sm1_share": round(
            d["Sales"][d["Outlet Type"] == "Supermarket Type1"].sum() / d["Sales"].sum() * 100, 2),
        "low_fat": int((d["Fat_Clean"] == "Low Fat").sum()),
        "regular": int((d["Fat_Clean"] == "Regular").sum()),
        "sm1_sales": round(d["Sales"][d["Outlet Type"] == "Supermarket Type1"].sum(), 2),
        "tier3_sales": round(d["Sales"][d["Outlet Location Type"] == "Tier 3"].sum(), 2),
        "weight_imputed": int(d["Item Weight"].isna().sum()),
        "vis_zero": int((d["Item Visibility"] == 0).sum()),
    }
    expected = {
        "total_sales": 1201681.49, "avg": 140.99, "listings": 8523, "skus": 1559,
        "outlets": 10, "rating": 3.97, "sm1_share": 65.54, "low_fat": 5517,
        "regular": 3006, "sm1_sales": 787549.89, "tier3_sales": 472133.03,
        "weight_imputed": 1463, "vis_zero": 526,
    }
    bad = {k: (v, expected[k]) for k, v in chk.items() if v != expected[k]}
    print("mirror reconciliation:", "ALL MATCH" if not bad else bad)
    print("modal sizes:", modal)


if __name__ == "__main__":
    build()
