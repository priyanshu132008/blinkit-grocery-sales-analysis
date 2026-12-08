
---

#### File 2: `CONTEXT.md`
```markdown
# CONTEXT.md — SapphireIQ Business Requirements & Dataset Specification

## Business Context & Persona
- **Analyst:** Ram (Data Analyst at Sapphire IQ)
- **Audience:** Sapphire IQ Management (both technical and non-technical stakeholders)
- **Domain:** Retail & Grocery Sales Analytics (BlinkIT)
- **Core Goal:** Clean, explore, and analyze BlinkIT grocery sales data across products, categories, outlets, and locations to uncover performance drivers and deliver actionable business recommendations.

## Mandatory Objectives & Tasks Checklist

### Objective 1: Understand the Business and Its Sales Performance
- **Task 1.1:** Understand what types of products BlinkIT is selling (`16` `Item Type` categories, `1,559` unique SKUs, `FD`/`NC`/`DR` super-categories, `Low Fat` vs `Regular` mix).
- **Task 1.2:** Understand the different types and locations of BlinkIT outlets (`10` outlets across `4` `Outlet Type`s, `3` `Outlet Location Type` tiers, `3` `Outlet Size`s, and establishment years `2011–2022`).
- **Task 1.3:** Understand how much BlinkIT is selling overall (`Total Sales = 1,201,681.49`, `Average Sales = 140.99`, `8,523` item-outlet records, distribution spread & percentiles).
- **Task 1.4:** Understand overall customer rating and product performance (`Average Rating = 3.97`, rating distribution `1.0–5.0`, rating comparison across categories and outlets).

### Objective 2: Make Sure the Available Information Is Reliable
- **Task 2.1:** Identify missing values (`1,463` missing `Item Weight` values isolated to `OUT027` and `OUT019`) and apply defensible SKU-based imputation.
- **Task 2.2:** Check for duplicate records (`0` exact row duplicates, `0` duplicate `(Item Identifier, Outlet Identifier)` keys).
- **Task 2.3:** Detect unusually high or low values (`526` zero-visibility records `Item Visibility == 0`, visibility right-tail outliers up to `0.3284`, sales range `31.29–266.89`).
- **Task 2.4:** Standardize inconsistent labels (`Item Fat Content`: `LF`/`low fat` -> `Low Fat`, `reg` -> `Regular`; plus `Non-Edible` tagging for `NC` items).

### Objective 3: Find Out What Is Driving Better Sales Performance
- **Task 3.1:** Identify which product categories (`Item Type`) and fat-content/super-category segments sell more (total sales vs. average sales per SKU). Top categories by total sales: `Fruits and Vegetables` (`178,124.08`), `Snack Foods` (`175,433.92`), `Household` (`135,976.53`), `Frozen Foods` (`118,558.88`), `Dairy` (`101,276.46`). Lowest: `Seafood` (`9,077.87`), `Breakfast` (`15,596.70`), `Starchy Foods` (`21,880.03`).
- **Task 3.2:** Identify which outlet types, tiers, sizes, and establishment cohorts perform better (`Supermarket Type1` generates `65.54%` of total sales at `787,549.89`; `Tier 3` leads total sales at `472,133.03` due to store count while `Tier 2` has highest average sales `141.17`).
- **Task 3.3:** Quantify relationships between `Item Visibility`, `Item Weight`, `Rating`, `Outlet Age` (`2026 - Outlet Establishment Year`), outlet characteristics, and `Sales` (Pearson/Spearman correlations, binned comparisons, and statistical takeaways).
- **Task 3.4:** Benchmark top-performing vs. bottom-performing products (`1,559` SKUs) and outlets (`OUT035` top at `133,103.91` vs. `OUT019` lowest at `73,807.58` and `OUT010` at `78,131.57`) to explain performance gaps.

### Objective 4: Help Management Make Better Business Decisions
- **Task 4.1:** Pinpoint top revenue-contributing products and categories.
- **Task 4.2:** Pinpoint top-performing outlets and geographic tiers.
- **Task 4.3:** Highlight underperforming SKUs, low-volume categories, zero-visibility listings, and lagging outlets (`Grocery Store` format `OUT010` and `OUT019`).
- **Task 4.4:** Deliver concrete, quantified business recommendations for assortment optimization, shelf visibility hygiene, outlet expansion, and inventory planning.

## Dataset Schema (`BlinkIT Grocery Data.xlsx`)
| Column | Type | Notes |
| :--- | :--- | :--- |
| `Item Fat Content` | string | Raw: `Low Fat`, `low fat`, `LF`, `Regular`, `reg` |
| `Item Identifier` | string | `1,559` unique SKUs; prefixes `FD` (Food), `NC` (Non-Consumable), `DR` (Drinks) |
| `Item Type` | string | `16` product categories |
| `Outlet Establishment Year` | int | Range `2011`–`2022` |
| `Outlet Identifier` | string | `10` unique stores (`OUT010`..`OUT049`) |
| `Outlet Location Type` | string | `Tier 1`, `Tier 2`, `Tier 3` |
| `Outlet Size` | string | `Small`, `Medium`, `High` |
| `Outlet Type` | string | `Supermarket Type1`, `Supermarket Type2`, `Supermarket Type3`, `Grocery Store` |
| `Item Visibility` | float | Shelf display share (`0.0` to `0.328391`; `526` zeros) |
| `Item Weight` | float | Product weight (`4.555` to `21.35`; `1,463` nulls in `OUT019`/`OUT027`) |
| `Sales` | float | Item-outlet sales value (`31.29` to `266.8884`; sum `1,201,681.49`) |
| `Rating` | float | Customer rating (`1.0` to `5.0`; mean `3.97`) |
