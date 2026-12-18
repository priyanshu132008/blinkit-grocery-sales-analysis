"""Compute every formula's value (pandas mirror) and inject cached <v> results into
dashboard/BlinkIT_Grocery_Sales_Dashboard.xlsx worksheet XML, leaving chart XML,
styles, data validations and fullCalcOnLoad untouched. Rerunnable.

Run:  python -m src.cache_excel_values
"""
import re
import shutil
import zipfile
import json  # noqa: F401
import numpy as np
import pandas as pd
from openpyxl import load_workbook

PATH = "dashboard/BlinkIT_Grocery_Sales_Dashboard.xlsx"
RAW = "data/raw/BlinkIT Grocery Data.xlsx"
XLSX = "BlinkIT_Grocery_Sales_Dashboard.xlsx"

# ---------------------------------------------------------------- mirror ---
raw = pd.read_excel(RAW, sheet_name="BlinkIT Grocery Data")
LAST = len(raw) + 1
fat = {"LF": "Low Fat", "low fat": "Low Fat", "Low Fat": "Low Fat",
       "Regular": "Regular", "reg": "Regular"}
M = raw["Item Fat Content"].map(fat)
prefix = raw["Item Identifier"].astype(str).str[:2]
N = np.where(prefix == "NC", "Non-Edible", M)
O = np.where(prefix == "FD", "Food", np.where(prefix == "NC", "Non-Consumable", "Drinks"))
P = (raw["Item Weight"]
     .fillna(raw.groupby("Item Identifier")["Item Weight"].transform("mean"))
     .fillna(raw.groupby("Item Type")["Item Weight"].transform("mean")))
v = raw["Item Visibility"].astype(float)
nz = raw.loc[v > 0]
v_map_sku = nz.groupby("Item Identifier")["Item Visibility"].mean()
v_map_type = nz.groupby("Item Type")["Item Visibility"].mean()
Q = np.where(v == 0, raw["Item Identifier"].map(v_map_sku).fillna(raw["Item Type"].map(v_map_type)), v)

otypes = sorted(raw["Outlet Type"].unique())
tiers = sorted(raw["Outlet Location Type"].unique())
sizes = ["Small", "Medium", "High"]
itypes = sorted(raw["Item Type"].unique())
years = [int(y) for y in sorted(raw["Outlet Establishment Year"].unique())]
outlets = sorted(raw["Outlet Identifier"].unique())
skus = sorted(raw["Item Identifier"].unique())
item_type_order = (raw.groupby("Item Type")["Sales"].sum()
                   .sort_values(ascending=False).index.tolist())
supers = ["Food", "Non-Consumable", "Drinks"]

size_pivot = (raw.groupby(["Outlet Identifier", "Outlet Size"]).size()
              .unstack(fill_value=0).reindex(index=outlets, columns=sizes))
modal = size_pivot.idxmax(axis=1).to_dict()

sales = raw["Sales"].astype(float)
total = float(sales.sum())
avg = float(sales.mean())
rating = float(raw["Rating"].astype(float).mean())
sm1 = float(sales[raw["Outlet Type"] == "Supermarket Type1"].sum())

V = {}  # (sheet, ref) -> ("n", float) | ("s", str)

# ---- Data sheet helper columns
for i in range(len(raw)):
    r = i + 2
    V[("Data", f"M{r}")] = ("s", str(M.iloc[i]))
    V[("Data", f"N{r}")] = ("s", str(N[i]))
    V[("Data", f"O{r}")] = ("s", str(O[i]))
    V[("Data", f"P{r}")] = ("n", float(P.iloc[i]))
    V[("Data", f"Q{r}")] = ("n", float(Q[i]))
    V[("Data", f"R{r}")] = ("s", modal[raw["Outlet Identifier"].iloc[i]])

# ---- Lookups
for j, c in enumerate(["*", "*", "*", "*", "*"], 15):
    V[("Lookups", f"B{j}")] = ("s", c)
V[("Lookups", "B20")] = ("s", ">=1000")
for i, o in enumerate(outlets, 2):
    V[("Lookups", f"J{i}")] = ("n", int(size_pivot.loc[o, "Small"]))
    V[("Lookups", f"K{i}")] = ("n", int(size_pivot.loc[o, "Medium"]))
    V[("Lookups", f"L{i}")] = ("n", int(size_pivot.loc[o, "High"]))
    V[("Lookups", f"I{i}")] = ("s", modal[o])
    V[("Lookups", f"O{i}")] = ("n", 1)  # with default slicers every outlet is in slice
V[("Lookups", "P2")] = ("n", len(outlets))
for i in range(len(skus)):
    V[("Lookups", f"Y{i + 2}")] = ("n", 1)
V[("Lookups", "Z2")] = ("n", len(skus))

# ---- Dashboard KPI cards (default slicers = All)
V[("Dashboard", "B8")] = ("n", total)
V[("Dashboard", "B9")] = ("n", total)
V[("Dashboard", "D8")] = ("n", avg)
V[("Dashboard", "F8")] = ("n", float(len(raw)))
V[("Dashboard", "H8")] = ("n", float(len(skus)))
V[("Dashboard", "J8")] = ("n", float(len(outlets)))
V[("Dashboard", "L8")] = ("n", rating)
V[("Dashboard", "N8")] = ("n", sm1 / total)
# T1 outlet type
for i, ot in enumerate(otypes, 14):
    s = float(sales[raw["Outlet Type"] == ot].sum())
    V[("Dashboard", f"C{i}")] = ("n", s)
    V[("Dashboard", f"D{i}")] = ("n", s / total)
# T2 size x tier counts
for i, sz in enumerate(sizes, 23):
    for j, t in enumerate(tiers):
        n = int(((raw["Outlet Type"] != "×") & pd.Series(raw["Outlet Size"] == sz,
                index=raw.index) & pd.Series(raw["Outlet Location Type"] == t,
                index=raw.index)).sum())
        V[("Dashboard", f"{chr(ord('C') + j)}{i}")] = ("n", float(n))
# T3 item types
for i, it in enumerate(item_type_order, 30):
    V[("Dashboard", f"C{i}")] = ("n", float(sales[raw["Item Type"] == it].sum()))
# T4 super categories
for i, sc in enumerate(supers, 49):
    mask = O == sc
    V[("Dashboard", f"C{i}")] = ("n", float(mask.sum()))
    V[("Dashboard", f"D{i}")] = ("n", float(sales[mask].sum()))
    V[("Dashboard", f"E{i}")] = ("n", float(sales[mask].mean()))
# T5 tiers
for i, t in enumerate(tiers, 56):
    mask = raw["Outlet Location Type"] == t
    V[("Dashboard", f"C{i}")] = ("n", float(mask.sum()))
    V[("Dashboard", f"D{i}")] = ("n", float(mask.sum()) / float(len(raw)))
    V[("Dashboard", f"E{i}")] = ("n", float(sales[mask].mean()))

# ---- Outlets_&_Categories
co = "Outlets_&_Categories"
for i, ot in enumerate(otypes, 4):
    mask = raw["Outlet Type"] == ot
    V[(co, f"C{i}")] = ("n", float(mask.sum()))
    V[(co, f"D{i}")] = ("n", float(sales[mask].sum()))
    V[(co, f"E{i}")] = ("n", float(sales[mask].mean()))
    V[(co, f"F{i}")] = ("n", float(raw.loc[mask, "Rating"].astype(float).mean()))
    V[(co, f"G{i}")] = ("n", float(Q[mask].mean()))
for i, y in enumerate(years, 14):
    mask = raw["Outlet Establishment Year"].astype(int) == y
    V[(co, f"C{i}")] = ("n", float(mask.sum()))
    V[(co, f"D{i}")] = ("n", float(sales[mask].sum()))
    V[(co, f"E{i}")] = ("n", float(sales[mask].mean()))
for i, t in enumerate(tiers, 28):
    for j, sc in enumerate(supers):
        val = float(sales[(raw["Outlet Location Type"] == t) & (O == sc)].sum())
        V[(co, f"{chr(ord('C') + j)}{i}")] = ("n", val)
for i, it in enumerate(item_type_order, 34):
    for j, sc in enumerate(supers):
        val = float(sales[(raw["Item Type"] == it) & (O == sc)].sum())
        V[(co, f"{chr(ord('C') + j)}{i}")] = ("n", val)

# ---- KPI_Formula_Audit (all-data criteria) + diffs
D = {
    "D4": ("n", total), "D5": ("n", avg), "D6": ("n", float(len(raw))),
    "D8": ("n", float(len(skus))), "D9": ("n", float(len(outlets))),
    "D10": ("n", rating), "D11": ("n", float((M == "Low Fat").sum())),
    "D12": ("n", float((M == "Regular").sum())), "D13": ("n", sm1),
    "D14": ("n", float(sales[raw["Outlet Location Type"] == "Tier 3"].sum())),
    "D15": ("n", float(raw["Item Weight"].isna().sum())),
    "D16": ("n", float((v == 0).sum())),
}
for ref, val in D.items():
    V[("KPI_Formula_Audit", ref)] = val
for i in range(4, 17):
    if i != 7:  # row 7 = Median baseline note (no live formula)
        V[("KPI_Formula_Audit", f"E{i}")] = ("n", 0.0)

# ------------------------------------------------- enumerate & cross-check --
wb = load_workbook(PATH)  # formulas view
missing = []
count = 0
for ws in wb.worksheets:
    for row in ws.iter_rows():
        for cell in row:
            if isinstance(cell.value, str) and cell.value.startswith("="):
                count += 1
                if (ws.title, cell.coordinate) not in V:
                    missing.append((ws.title, cell.coordinate, cell.value[:60]))
if missing:
    print("MISSING mirror values:", len(missing))
    for m in missing[:30]:
        print("  ", m)
    raise SystemExit(1)
print(f"all {count} formula cells mirrored")

# ------------------------------------------------------- inject <v> into XML --
zin = zipfile.ZipFile(PATH)
sheet_targets = {}
wbxml = zin.read("xl/workbook.xml").decode()
rels = zin.read("xl/_rels/workbook.xml.rels").decode()
rid_target = {}
for attrs in re.findall(r"<Relationship\b([^>]*)?/>", rels):
    rid = re.search(r'Id="([^"]+)"', attrs)
    tgt = re.search(r'Target="([^"]+)"', attrs)
    if rid and tgt:
        rid_target[rid.group(1)] = tgt.group(1)
for name, rid in re.findall(r'<sheet name="([^"]+)"[^>]*r:id="([^"]+)"', wbxml):
    tgt = rid_target[rid].lstrip("/")
    if not tgt.startswith("xl/"):
        tgt = "xl/" + tgt
    sheet_targets[name.replace("&amp;", "&")] = tgt

def inject(xml, sheet):
    def sub(m):
        ref, attrs = m.group(1), m.group(2)
        val = V.get((sheet, ref))
        if val is None:
            return m.group(0)
        kind, v = val
        if kind == "n" and v != v:
            raise ValueError(f"NaN mirror value for {sheet}!{ref} — fix the mirror")
        attrs = re.sub(r'\s*t="[^"]*"', "", attrs)
        if kind == "n":
            vtxt = ("%.10f" % v).rstrip("0").rstrip(".") if abs(v) < 1e15 else str(v)
            return f'<c r="{ref}"{attrs}><f>{m.group(3)}</f><v>{vtxt}</v></c>'
        return f'<c r="{ref}"{attrs} t="str"><f>{m.group(3)}</f><v>{v}</v></c>'
    # <v> may be absent, empty (<v/>) or populated (re-run on cached file)
    return re.sub(r'<c r="([A-Z]+\d+)"([^>]*)><f[^>]*>(.*?)</f>(?:<v\s*/>|<v>[^<]*</v>)?</c>',
                  sub, xml, flags=re.S)

tmp = PATH + ".tmp"
with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        data = zin.read(item.filename)
        for sheet, target in sheet_targets.items():
            if item.filename == target:
                data = inject(data.decode(), sheet).encode()
                break
        zout.writestr(item, data)
zin.close()
shutil.move(tmp, PATH)
print("cached values injected")
