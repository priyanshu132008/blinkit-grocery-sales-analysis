"""Engine-verify the workbook: recalculate every formula with the `formulas` engine
and count error values (#REF!, #DIV/0!, #VALUE!, #NAME?, #N/A).
Run:  python -m src.verify_excel_formulas
"""
import warnings

warnings.filterwarnings("ignore")
import formulas

XL = formulas.ExcelModel().loads("dashboard/BlinkIT_Grocery_Sales_Dashboard.xlsx").finish()
sol = XL.calculate()
errors = {"#REF!", "#DIV/0!", "#VALUE!", "#NAME?", "#N/A"}


def err(v):
    s = str(v)
    return any(e in s for e in errors)


bad = []
checked = 0
for k, cell in sol.items():
    val = getattr(cell, "value", None)
    if val is None:
        continue
    try:
        arr = val
    except Exception:
        continue
    checked += 1
    if err(arr):
        bad.append((k, str(arr)[:60]))
print("engine nodes checked:", checked)
print("error values:", len(bad))
for b in bad[:40]:
    print("  ", b)
