# Handoff: Solar + Storage Dispatch Simulator

## Overview

A web app for modeling a co-located solar + battery storage project and simulating how an
optimizer would have dispatched it against a single historical day of CAISO market prices.

The user flow is:

1. **Projects** — list of saved physical configurations.
2. **New / Edit project** — define solar array, battery, and the shared interconnection limit.
3. **Run simulation** — pick a saved project + a historical trade date, run.
4. **Results** — day-ahead vs. real-time settled revenue, price capture rate, cycles used, and a
   stacked hourly chart of price / dispatch / state-of-charge on one shared 24-hour axis.
5. **Run history** — table of prior runs for a project, drilling back into Results.

The central domain idea the UI must preserve: **the point of interconnection (POI) is a shared
constraint.** Solar export and battery discharge compete for the same export capacity. Every
screen should reinforce that, not treat the two assets as independent.

---

## About the Design Files

`Dispatch Simulator.dc.html` in this bundle is a **design reference created in HTML** — a
prototype that shows intended look, layout, copy, and behavior. It is **not production code to
copy directly.** All data in it is hardcoded fixture data.

The task is to **recreate these designs in the target codebase's existing environment** (React,
Vue, SvelteKit, etc.) using its established component library, routing, styling approach, and
data-fetching patterns. If no environment exists yet, pick the framework most appropriate for
the project and implement there.

The prototype is a single file containing all five screens behind a local `screen` state
variable, purely so the whole flow can be clicked through in one page. **In a real app these
should be five routes**, not one stateful component. Suggested routes:

| Screen | Suggested route |
|---|---|
| Projects | `/projects` |
| New / Edit project | `/projects/new`, `/projects/:id/edit` |
| Run simulation | `/simulate` |
| Results | `/runs/:runId` |
| Run history | `/projects/:id/runs` |

The prototype opens the file directly in a browser; it has no build step, no backend, and no
real market data.

## Fidelity

**High-fidelity.** Colors, typography, spacing, border treatments, and interaction states are
final and intended to be matched closely. Exact values are in **Design Tokens** below.

Two caveats:

- The visual language is a **neutral, data-dense product UI** (light gray canvas, white cards,
  indigo accent, tabular numerals) — deliberately *not* the Nucor Buildings Group brand system.
  This was the explicit instruction for these mocks. If this app later needs to live inside a
  Nucor-branded product surface, the layout and information architecture carry over unchanged;
  swap the accent color and type family to the brand tokens then. Don't do that unprompted.
- If the target codebase already has a design system, **prefer its primitives** (buttons,
  inputs, tables, badges) over reimplementing these styles, as long as the resulting density,
  hierarchy, and chart layout are preserved. Density matters more than exact hex values here.

---

## Screens / Views

### Global shell

Present on every screen.

**Layout:** `display: flex`, `min-height: 100vh`, page background `#f6f7f9`.

**Sidebar** — `width: 232px`, `flex: 0 0 232px`, background `#ffffff`, right border
`1px solid #e6e8ec`, `padding: 20px 0`, `display: flex; flex-direction: column`.

- Logo lockup: `padding: 0 20px 22px`, flex row, `gap: 10px`.
  - Mark: `26×26px`, `border-radius: 6px`, background `#635bff`, centered white `13px/700` letter "D".
  - Wordmark: "Dispatch", `14px/600`, `letter-spacing: -0.01em`.
- Nav list: `padding: 0 12px`, flex column, `gap: 2px`. Three items: **Projects**,
  **Run simulation**, **Run history**.
  - Item: full-width left-aligned `<button>`, `padding: 7px 10px`, `font-size: 13px`,
    `border-radius: 5px`, no border, `transition: background 140ms ease`.
  - Inactive: `font-weight: 500`, color `#3c4257`, transparent background.
  - Active: `font-weight: 600`, color `#4b45d6`, background `#f1f0ff`.
  - Hover (inactive): background `#f2f3f6`.
  - Active mapping: `Projects` is active on both Projects and Edit; `Run simulation` is active
    on both Run and Results; `Run history` on History.
- Footer note pinned with `margin-top: auto`: `padding: 16px 20px 0`, top border
  `1px solid #eff0f3` (inset by `margin: 0 12px`), text `11px`, `#8792a2`, `line-height: 1.5`:
  "CAISO SP15 · day-ahead & real-time LMP".

**Top bar** — `height: 56px`, `flex: 0 0 56px`, background `#ffffff`, bottom border
`1px solid #e6e8ec`, `padding: 0 28px`, flex row, `align-items: center`,
`justify-content: space-between`.

- Left: breadcrumb, `font-size: 13px`. Root segment `#697386`; separator "/" in `#c5cbd6`;
  leaf segment `#1a1f36`, `font-weight: 500`. Leaf is omitted on Projects.
  - Projects → `Projects`
  - Edit → `Projects / New project`
  - Run → `Simulate / New run`
  - Results → `Simulate / Apr 14, 2024`
  - History → `Run history / Example Solar + Storage — SP15`
- Right: `12px` `#8792a2` text "Local workspace" + a `26×26px` circle avatar placeholder,
  background `#eceef2`, border `1px solid #e0e3e9`, `gap: 10px`.

**Content area** — `flex: 1`, `padding: 28px`, `max-width: 1360px`.

---

### 1. Projects

**Purpose:** see saved configurations, run one, or create a new one.

**Header row:** flex, `align-items: flex-end`, `justify-content: space-between`,
`margin-bottom: 20px`.

- `<h1>` "Projects" — `20px/600`, `letter-spacing: -0.015em`, `margin: 0 0 4px`.
- Subtitle — `13px`, `#697386`: "Saved solar + storage configurations available for simulation."
- Primary button "New project" (right) — see **Button: primary** in tokens. Navigates to Edit.

**Table card:** background `#fff`, border `1px solid #e6e8ec`, `border-radius: 8px`,
`box-shadow: 0 1px 2px rgba(26,31,54,0.04)`, `overflow: hidden`.
Table `width: 100%`, `border-collapse: collapse`, `font-size: 13px`.

- Header row: background `#fafbfc`, cells `padding: 10px 16px`, `11px/600`,
  `letter-spacing: 0.04em`, `text-transform: uppercase`, color `#8792a2`,
  bottom border `1px solid #e6e8ec`. Columns: **Project, Solar, Battery, POI limit, Last run**,
  plus an unlabeled actions column.
- Body row: bottom border `1px solid #f0f1f4`, hover background `#fafbfc`,
  cells `padding: 13px 16px`.
  - Project cell: name `font-weight: 500` `#1a1f36`; below it the pricing node,
    `12px` `#8792a2`, `margin-top: 2px`.
  - Numeric cells: `#3c4257`, `font-variant-numeric: tabular-nums`.
  - Last run: `#697386`, tabular nums.
  - Actions cell: `text-align: right`, `white-space: nowrap`. Secondary "Run" button
    (`margin-right: 6px`) → Run screen; borderless text button "Edit"
    (`12px/500`, `#635bff`, underline on hover) → Edit screen.

**Fixture rows:**

| Project | Node | Solar | Battery | POI limit | Last run |
|---|---|---|---|---|---|
| Example Solar + Storage — SP15 | TH_SP15_GEN-APND | 5.0 MW DC | 2.0 MW / 8.0 MWh | 4,000 kW | Apr 14, 2024 |
| Kern County Phase II | TH_SP15_GEN-APND | 12.5 MW DC | 5.0 MW / 20.0 MWh | 10,000 kW | Apr 09, 2024 |
| Tehachapi Ridge | TH_NP15_GEN-APND | 8.0 MW DC | 3.0 MW / 12.0 MWh | 6,000 kW | Mar 28, 2024 |
| Coalinga West (solar only) | TH_ZP26_GEN-APND | 20.0 MW DC | — | 16,000 kW | Never |

Note the last row: **a project may have no battery.** Solar-only must render (em dash in the
battery column) and must still simulate.

**Empty state** (replaces the table when there are no projects): same card shell,
`padding: 56px 24px`, flex column, centered.

- Icon plate `44×44px`, `border-radius: 9px`, background `#f2f1ff`, border `1px solid #e4e2ff`,
  `margin-bottom: 16px`; inside, a 20px stroke icon (`#635bff`, `stroke-width: 1.6`) of a rising
  line over a baseline.
- Title `15px/600`, `margin-bottom: 6px`: "No projects yet".
- Body `13px` `#697386`, `max-width: 380px`, `line-height: 1.6`, `margin-bottom: 18px`:
  "Define a solar array, a battery, and the interconnection limit they share. Then simulate any
  historical CAISO day against it."
- Primary button: "Create your first project" → Edit.

---

### 2. New / Edit project

**Purpose:** define the two physical assets and their shared export limit.

Container `max-width: 820px`. Header: `<h1>` "New project" + subtitle "Two physical assets, one
interconnection point." (When editing an existing project the title becomes the project name and
the primary action reads "Save changes".)

All cards use the standard card shell; sections are separated by `margin-bottom: 16px`.

**Card A — Project name.** `padding: 20px 22px`. Label + full-width text input.
Value: "Example Solar + Storage — SP15".

**Card B — Solar.**

- Card header: `padding: 14px 22px`, bottom border `1px solid #eff0f3`, flex row `gap: 10px`.
  Title "Solar" `14px/600` + neutral chip "Generation asset" (see **Chip: neutral**).
- Body: `padding: 20px 22px`, `display: grid`, `grid-template-columns: 1fr 1fr`,
  `gap: 16px 20px`.
  - **Nameplate capacity** — input + suffix addon `kW DC`. Value `5,000`.
  - **DC/AC ratio** — plain input, value `1.25`. Helper text below (`11px`, `#8792a2`,
    `margin-top: 5px`): "Inverter AC rating 4,000 kW — midday clipping expected."
    This helper is **derived**: `nameplate / ratio`, rounded. Recompute live on input.
  - **Tracking type** — 2-up segmented control, container `1px solid #dfe3e9`,
    `border-radius: 5px`, `overflow: hidden`. Each segment `flex: 1`, `padding: 7px 10px`,
    `font-size: 12px`, centered. Unselected: `#697386` on `#fff`. Selected: `font-weight: 500`,
    `#fff` on `#635bff`. Options: "Fixed tilt", "Single-axis" (Single-axis selected).
  - **Latitude / Longitude** — nested `1fr 1fr` grid, `gap: 12px`. Values `34.9592`, `-117.4102`.

**Card C — Battery.** Same header pattern; title "Battery" + chip "Storage asset".
Body is the same 2-column grid.

- **Power rating** — input + `kW` addon. Value `2,000`.
- **Energy capacity** — input + `kWh` addon. Value `8,000`.
- **Round-trip efficiency** — input + `%` addon. Value `87`.
- **State of charge** — a nested `1fr 1fr 1fr` grid, `gap: 8px`. Three inputs with centered
  `11px` `#8792a2` captions beneath (`margin-top: 4px`): **Min** `10%`, **Max** `95%`,
  **Start** `20%`.
- **Grid-charging toggle row** — `grid-column: 1 / -1`, flex row, space-between,
  `padding: 12px 14px`, border `1px solid #eff0f3`, background `#fafbfc`, `border-radius: 6px`.
  - Label `13px/500`: "Allow charging from the grid".
  - Sub `12px` `#8792a2` `margin-top: 2px`: "Off — the battery may only charge from on-site
    solar." This sub-copy **changes with the toggle**; when on, describe that the battery may
    also charge from the grid.
  - Switch (off): track `36×20px`, `border-radius: 10px`, background `#dfe3e9`,
    `flex: 0 0 36px`; knob `16×16px` circle, `#fff`, `top: 2px; left: 2px`,
    `box-shadow: 0 1px 2px rgba(26,31,54,0.2)`. On: track `#635bff`, knob translated to
    `left: 18px`, 160ms ease.

**Card D — Point of interconnection.** Deliberately visually distinct — this is the
constraint that couples the two assets, not a third asset.

- Background `#f7f6ff`, border `1px solid #ddd9ff`, `border-radius: 8px`, `padding: 18px 22px`,
  `margin-bottom: 20px`.
- Title row: "Point of interconnection" `14px/600` + accent chip "Shared constraint"
  (see **Chip: accent**).
- Body copy `12px` `#5b6478`, `line-height: 1.6`, `max-width: 560px`, `margin-bottom: 14px`:
  "The combined limit on what this project can send to the grid at once. Solar export and
  battery discharge are scheduled against this number together, not separately."
- Control row: flex, `align-items: center`, `gap: 18px`, `flex-wrap: wrap`.
  - Input `width: 120px` + `kW` addon; borders `#cfc9ff`, addon background `#fff`.
    Value `4,000`.
  - Derived math strip, `12px` `#5b6478`, tabular nums, `gap: 12px`, operators in `#b9b4e8`:
    `Solar AC 4,000 kW` `+` `Battery 2,000 kW` `=` **`6,000 kW installed`** `→`
    **`4,000 kW exportable`** (final value `font-weight: 600`, `#4b45d6`; "installed" in
    `#1a1f36`). Recompute live from the inputs above.

**Footer actions:** flex row, `justify-content: flex-end`, `gap: 10px` — secondary "Cancel"
and primary "Save project". Both return to Projects in the prototype; in the real app, Save
should persist and then navigate.

---

### 3. Run simulation

**Purpose:** choose a project and a historical trade date, then run.

Container `max-width: 560px`. Header: `<h1>` "Run simulation" + subtitle "Dispatch a saved
project against a historical CAISO day."

Single card, `padding: 22px`.

- **Project** — full-width `<select>`, `margin-bottom: 16px`. Options are the saved project
  names.
- **Trade date** — full-width date input, value `2024-04-14`, `margin-bottom: 20px`. Helper
  `11px` `#8792a2` `margin-top: 6px`: "Day-ahead and real-time LMPs available 2019-01-01 through
  yesterday." Use a real date picker in the implementation; bound the range to available data.
- **Action row** — top border `1px solid #eff0f3`, `padding-top: 16px`, flex space-between,
  `min-height: 40px`.
  - Idle left slot: `12px` `#8792a2`: "24 hourly intervals · MILP dispatch".
  - Loading left slot (replaces it): `14×14px` spinner — `border: 2px solid #ddd9ff`,
    `border-top-color: #635bff`, `border-radius: 50%`, `animation: spin 700ms linear infinite` —
    plus `13px` `#697386` label "Fetching CAISO prices · optimizing dispatch…".
  - Right: primary button. Idle label "Run simulation". While loading: label "Running…",
    background and border `#a29cff`, `cursor: default`, clicks ignored.

**Behavior:** clicking Run sets `loading`, then after the request resolves navigates to Results.
The prototype fakes this with a 1100ms timeout; replace with the real request. Add an error
state — the prototype does not have one. Recommended: keep the user on this screen, show an
inline error in the left slot in `#a4234a` with a retry affordance, restore the idle button.

---

### 4. Results

**Purpose:** understand what the optimizer did and what it earned.

**Header:** flex row, `align-items: flex-start`, space-between, `gap: 20px`,
`margin-bottom: 18px`.

- Title row `gap: 10px`, `margin-bottom: 5px`: `<h1>` project name + success badge "Settled"
  (see **Badge: success**).
- Subtitle `13px` `#697386`, tabular nums: "Sun, April 14 2024 · 5,000 kW DC solar ·
  2,000 kW / 8,000 kWh battery · 4,000 kW POI".
- Right: two secondary buttons (`padding: 7px 12px`, `font-size: 12px`), `gap: 8px` —
  "Run history" → History, "Re-run" → Run.

**KPI row:** `display: grid`, `grid-template-columns: 1.6fr 1fr 1fr`, `gap: 16px`,
`margin-bottom: 16px`. Each is a standard card, `padding: 18px 20px`. Each opens with an
eyebrow: `11px/600`, `letter-spacing: 0.04em`, uppercase, `#8792a2`, `margin-bottom: 14px`.

**KPI 1 — "Day-ahead schedule vs. real-time settlement"** (the wide one).

- Comparison row: flex, `align-items: flex-end`, `gap: 20px`, `margin-bottom: 14px`.
  - "Day-ahead revenue" `12px` `#697386` over `$14,280` — `26px/600`,
    `letter-spacing: -0.02em`, `line-height: 1.1`, tabular nums.
  - Arrow "→" `20px` `#c5cbd6`, `padding-bottom: 3px`.
  - "Actual settled" over `$13,540`, same treatment.
  - Delta pill: `12px/600`, `#a4234a` on `#fdecef`, `border-radius: 10px`, `padding: 3px 9px`,
    tabular nums: `−$740 · −5.2%`. Positive deltas use `#197a4b` on `#e6f5ec`.
- Two comparison bars, flex column `gap: 7px`. Each: `58px` `11px` `#8792a2` label +
  a `flex: 1` `8px`-tall track, background `#f2f3f6`, `border-radius: 2px`. Fill
  `border-radius: 2px`. DA row: 100% wide, `#635bff`. Settled row: `94.8%` (settled ÷ DA),
  `#9d97ff`.
- Footnote `11px` `#8792a2`, `margin-top: 12px`, `line-height: 1.5`: "Real-time prices came in
  below the day-ahead award during the 18:00 discharge hour, so the position settled short."
  This is generated commentary — derive it from the largest per-hour delta.

**KPI 2 — "Price capture rate".** Flex column. Value `118%` — `30px/600`,
`letter-spacing: -0.02em`, `line-height: 1`. Sub `12px` `#697386`, `margin-top: 8px`, tabular
nums: "$36.10/MWh realized vs. $30.58/MWh simple day average". Footnote pinned with
`margin-top: auto; padding-top: 14px`, `11px` `#8792a2`: "Above 100% means energy was moved into
higher-priced hours than the flat average."

**KPI 3 — "Cycles used".** Same structure. Value `0.6`. Sub: "4,800 kWh in · 4,176 kWh out ·
87% RTE". Footnote: "One partial cycle: charged midday, discharged into the evening peak."

**Chart card** — the centerpiece. Standard card, `overflow: hidden`.

- Card header `padding: 14px 20px`, bottom border `1px solid #eff0f3`, flex space-between,
  `flex-wrap: wrap`, `gap: 12px`.
  - Left: "Hourly price and dispatch" `14px/600`; sub `12px` `#8792a2` `margin-top: 2px`:
    "Shared 24-hour axis — read straight down from a price to what the optimizer did at that
    hour."
  - Right: legend, flex row `gap: 14px`, `flex-wrap: wrap`, `11px` `#5b6478`; each entry is a
    swatch + label with `gap: 6px`. Line swatches are `14×2px`; series swatches are `9×9px`
    with `border-radius: 2px`. A `1px × 12px` `#e6e8ec` divider separates the price series from
    the dispatch series.
    - Day-ahead LMP — `2px` solid `#635bff` line
    - Real-time LMP — `2px` dashed `#697386` line
    - Solar exported — `#635bff`
    - Solar → battery — `#b7b2ff`
    - Curtailed — `#e4e7ec` fill with `1px solid #d3d8e0`
    - Battery discharge — `#0f9b8e`
- Chart body `padding: 8px 20px 18px`. **One `<svg viewBox="0 0 1200 620" width="100%">`**
  containing three vertically stacked panels that share a single x-axis. Keeping them in one
  SVG is the point: the reader must be able to trace a vertical line from a price to the
  dispatch and SOC at that hour. Do not split into three separate charts.

  **Geometry** (all in viewBox units):
  - Plot area x: left `56`, right `1184`, width `1128`. Slot width `1128 / 24 = 47`.
    Hour *i* is centered at `56 + (i + 0.5) × 47`.
  - Faint vertical guides `#f0f1f4` at every 3rd hour, `y1 = 24` → `y2 = 562`, spanning all
    three panels.
  - Evening-peak highlight band: `#f6f5ff` rect covering hours 17–19
    (x = center(17) − 23.5, width = 141), `y = 24`, `height = 538`, with an
    `11px/500` `#8b86c9` centered label "Evening peak" at `y = 18`.

  **Panel 1 — Locational marginal price.** Panel title `12px/600` `#3c4257` at
  `(56, 42)`; unit label `11px` `#8792a2`, right-anchored at `(1184, 42)`: "$/MWh".
  - Domain −25 → 100 $/MWh mapped to y `210` → `52` (top `52`, height `158`).
  - Gridlines + right-anchored `11px` `#8792a2` labels at x `48`: `$100` (y 52), `$75` (83.6),
    `$50` (115.2), `$25` (146.8), `$0` (178.4), `−25` (210). The `$0` line is
    `#dfe3e9`; the rest are `#f0f1f4`. **Zero must be visually distinct** — negative prices are
    the story of this day.
  - Real-time series: polyline, `#697386`, `stroke-width: 1.75`, `stroke-dasharray: 4 3`,
    `stroke-linejoin: round`, no fill. Drawn *under* the day-ahead line.
  - Day-ahead series: polyline, `#635bff`, `stroke-width: 2.25`, round joins, no fill.
  - Annotation `11px/500` `#a4234a` near the bottom-left of the negative region:
    "Negative prices 11:00–14:00".

  **Panel 2 — Dispatch.** Title "Dispatch" at `(56, 252)`; unit "kW" right-anchored at
  `(1184, 252)`.
  - Domain 0 → 4,400 kW mapped to baseline y `430` → top y `262` (height `168`).
  - Gridlines/labels: `4,000` (y 277.3), `2,000` (353.6), `0` (430, `#dfe3e9`).
  - **Stacked columns**, one per hour, width `round(47 × 0.52) = 24`, centered on the hour,
    `rx: 1`. Stacked upward from the baseline in this order: solar exported (`#635bff`),
    solar → battery (`#b7b2ff`), curtailed (a 45°-rotated 6×6 hatch pattern: `#f1f3f6` ground
    with a `2px` `#cfd5de` line). Battery discharge (`#0f9b8e`) stacks last, on top.
  - POI limit rule: horizontal line at the 4,000 kW y (`277.3`) across the plot,
    `#635bff`, `stroke-width: 1`, `stroke-dasharray: 3 3`, `opacity: 0.7`, with a right-anchored
    `11px` `#635bff` label 6px above it: "POI export limit 4,000 kW". Should be derived from the
    project's POI value, and toggleable.

  **Panel 3 — State of charge.** Title at `(56, 472)`.
  - Domain 0–100% mapped to baseline y `552` → top y `482` (height `70`).
  - Gridlines/labels: `100%` (482), `50%` (517), `0%` (552, `#dfe3e9`).
  - Filled area `#eef0f4` under the line (path closed down to the baseline), then the line
    itself: `#5b6478`, `stroke-width: 2`, round joins.

  **Shared x-axis.** Baseline `1px #dfe3e9` from `(56, 562)` to `(1184, 562)`. Hour labels
  `11px` `#8792a2`, centered at each 3rd hour's center x, `y = 580`: `00:00 03:00 06:00 09:00
  12:00 15:00 18:00 21:00`. Axis caption `11px` `#a3acb9` centered at `(620, 602)`:
  "Hour ending (PPT)".

- Chart footer: top border `1px solid #eff0f3`, `padding: 14px 20px`, flex row `gap: 28px`,
  `flex-wrap: wrap`, `12px` `#5b6478`. Each item is a `#8792a2` label + a `600` `#1a1f36`
  tabular-nums value: Solar generated **32,950 kWh**; Exported directly **17,350 kWh**; Stored
  **4,800 kWh**; Curtailed **11,200 kWh** *(negative-price hours)*.

**Fixture time series** (24 hourly values, index 0 = hour ending 00:00). These exist so the
chart tells a coherent story; replace with real data.

```
dayAheadLmp  [ 32, 30, 28, 27, 26, 28, 35, 42, 30, 18,  5, -8,-15,-12, -2, 15, 45, 78, 92, 65, 48, 40, 36, 33]
realTimeLmp  [ 30, 31, 27, 29, 24, 30, 33, 45, 28, 15,  2, -5,-20, -8,  3, 20, 55, 95, 85, 60, 50, 38, 34, 31]
solarExport  [  0,  0,  0,  0,  0,  0,150,900,2200,3600,4000, 0,  0,  0,  0,3500,2100,800,100, 0,  0,  0,  0,  0]
solarToBatt  [  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,1600,1600,1600, 0,  0,  0,  0,  0,  0,  0,  0,  0,  0]
curtailed    [  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,2400,2400,2400,4000, 0,  0,  0,  0,  0,  0,  0,  0,  0]
battDischarge[  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,  0,2000,2000,176, 0,  0,  0,  0]
stateOfCharge[ 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20,38.7,57.3,76, 76, 76, 76,49.2,22.4,20, 20, 20, 20, 20]
```

Prices are $/MWh, power values kW, SOC in %.

**Chart implementation note:** hand-rolled SVG in the prototype only because it needed zero
dependencies. Use the codebase's charting library if it can produce this shared-axis composite
(most can — a stacked bar chart, a line chart, and an area chart sharing one x scale). If it
can't, hand-rolled SVG with a scale helper is fine. Either way: **add hover interaction the
prototype lacks** — a vertical crosshair snapped to the hovered hour with a tooltip listing that
hour's DA price, RT price, and each dispatch component. That is the single highest-value
addition to this screen.

---

### 5. Run history

**Purpose:** compare runs of one project over time and reopen any of them.

Header: `<h1>` "Run history" + subtitle "Example Solar + Storage — SP15 · 6 runs". Right:
primary button "New run" → Run screen.

Table card, same shell and header styling as Projects. Columns: **Trade date** (left), then
right-aligned **Day-ahead, Settled, Δ, Capture, Cycles**, then **Status** (left), then an
unlabeled actions column. Rows: bottom border `1px solid #f0f1f4`, hover `#fafbfc`, cells
`padding: 12px 16px`. Trade date `font-weight: 500`. All numbers tabular nums.

- Δ cell: `font-weight: 500`; `#197a4b` when positive (`+` prefix), `#a4234a` when negative
  (`−` prefix), `#8792a2` for an em dash.
- Status: badge, `11px/500`, `border-radius: 10px`, `padding: 3px 9px`. "Settled" = `#197a4b`
  on `#e6f5ec`. "Day-ahead only" = `#5b6478` on `#f2f3f6`.
- Actions: borderless text button "View" → Results.
- **The most recent run's row is tinted** `#fbfaff` to mark it as current.

**Fixture rows:**

| Trade date | Day-ahead | Settled | Δ | Capture | Cycles | Status |
|---|---|---|---|---|---|---|
| Apr 14, 2024 | $14,280 | $13,540 | −$740 | 118% | 0.6 | Settled |
| Apr 13, 2024 | $12,905 | $13,410 | +$505 | 112% | 0.7 | Settled |
| Apr 12, 2024 | $11,640 | $11,220 | −$420 | 104% | 0.5 | Settled |
| Mar 28, 2024 | $16,110 | $17,395 | +$1,285 | 131% | 1.0 | Settled |
| Mar 27, 2024 | $9,870 | $9,870 | — | 99% | 0.4 | Day-ahead only |
| Feb 02, 2024 | $7,415 | $7,102 | −$313 | 96% | 0.3 | Settled |

Note the "Day-ahead only" row: real-time settlement data can be **absent**. Δ renders as an
em dash and Results must degrade gracefully — hide the settled figure, the delta pill, and the
real-time series rather than showing zeros.

---

## Interactions & Behavior

**Navigation**

| Trigger | Result |
|---|---|
| Sidebar nav item | Go to that screen |
| Projects → "New project" / empty-state CTA | Edit |
| Projects row → "Run" | Run |
| Projects row → "Edit" | Edit |
| Edit → "Cancel" | Back to Projects (discard) |
| Edit → "Save project" | Persist, then Projects |
| Run → "Run simulation" | Loading, then Results |
| Results → "Run history" | History |
| Results → "Re-run" | Run, prefilled with this project/date |
| History → "View" | Results for that run |
| History → "New run" | Run |

**Transitions.** Everything is fast and restrained: `background 140ms ease` on nav items,
`background 160ms ease` on buttons. No page transitions, no slide-ins. Only the run spinner
animates continuously (`spin 700ms linear infinite`).

**Loading.** Only the Run action has a loading state, described above. Results is rendered from
already-fetched data. If the real fetch is slow, add skeletons to the KPI cards and chart card
matching their final dimensions rather than a centered spinner.

**Errors.** Not designed in the prototype. Needed for a real build:
- Run fails / market data unavailable for the date → inline error on the Run screen.
- Infeasible configuration (e.g. POI limit of 0, battery max SOC below min SOC) → block Save
  with a field-level error.
- Results for a run whose real-time data hasn't posted → the "Day-ahead only" degradation
  described above.

**Form validation** (the prototype's inputs are unvalidated; implement these):
- All numeric fields: positive, required. Nameplate, power, energy > 0.
- DC/AC ratio: typically 1.0–1.6; warn outside that, don't block.
- Round-trip efficiency: 0 < x ≤ 100.
- SOC: `0 ≤ min < start ≤ max ≤ 100`.
- POI limit: > 0. Warn — don't block — when it exceeds solar AC + battery power (no constraint
  is actually binding) or falls below either asset alone (permanent clipping).
- Latitude −90…90, longitude −180…180.
- Trade date: within available market data, not in the future.

**Derived values that must recompute live**
- Inverter AC rating = nameplate ÷ DC/AC ratio → the Solar helper text.
- Installed = solar AC + battery power; exportable = min(installed, POI) → the POI math strip.
- Grid-charging sub-copy follows the toggle.

**Responsive.** The prototype is desktop-only (~1440px). This is a dense analyst tool; desktop
is the right primary target. If tablet is required: collapse the sidebar to icons below
~1100px, drop the Results KPI grid to one column below ~900px, and let the chart card scroll
horizontally at a min-width rather than compressing the 24-hour axis. The tables need a
horizontal scroll container below ~800px.

**Accessibility**
- Nav items are real `<button>`s (or links once routed); the active one should carry
  `aria-current="page"`.
- The grid-charging switch needs `role="switch"` + `aria-checked`, and the segmented control
  `role="radiogroup"`; both are div-based in the prototype and need real semantics.
- The chart needs a text alternative — a caption or a visually-hidden data table of the hourly
  values. Color alone distinguishes the dispatch series; the crosshair tooltip plus the hatch
  fill on "Curtailed" help, but consider a pattern for one more series.
- Check the `#8792a2`-on-white pairs used at 11px; keep them for de-emphasized metadata only,
  never for essential information.

---

## State Management

Prototype state (a single component, for click-through only):

- `screen: 'list' | 'edit' | 'run' | 'results' | 'history'` — replace with routing.
- `loading: boolean` — the Run action's in-flight flag.

Real application state:

- **Projects** — collection of configurations; CRUD. Each: `id`, `name`, `pricingNode`,
  `solar { nameplateKwDc, dcAcRatio, tracking, latitude, longitude }`,
  `battery { powerKw, energyKwh, roundTripEfficiencyPct, socMinPct, socMaxPct, socStartPct,
  allowGridCharging } | null`, `poiLimitKw`.
- **Edit form** — local draft, dirty tracking, validation errors, derived values. Warn on
  navigate-away when dirty.
- **Run request** — `{ projectId, tradeDate }` + status `idle | loading | error`.
- **Run result** — the returned artifact: revenue totals (day-ahead, settled, delta), capture
  rate, cycles, the seven hourly series, and the energy summary. Cache by run id; Results and
  History read from the same store.
- **Run history** — list per project, sorted newest first.

**Data fetching.** Two server-side pieces the UI assumes exist: historical CAISO day-ahead and
real-time LMPs for a pricing node and date, and the dispatch optimization itself (the UI labels
it "MILP dispatch"). Both should run server-side; runs are worth persisting so History can be
listed without re-solving. If a solve can exceed a few seconds, make it a job with a polled
status and give the Run screen a real progress state instead of the indefinite spinner.

---

## Design Tokens

**Color**

| Role | Hex |
|---|---|
| Page background | `#f6f7f9` |
| Surface / card | `#ffffff` |
| Surface subtle (table header, inset rows) | `#fafbfc` |
| Row hover | `#fafbfc` |
| Current-row tint | `#fbfaff` |
| Border, strong (card, header, input-adjacent) | `#e6e8ec` |
| Border, input | `#dfe3e9` |
| Border, hairline (internal dividers, row rules) | `#eff0f3` / `#f0f1f4` |
| Text primary | `#1a1f36` |
| Text secondary | `#3c4257` |
| Text tertiary | `#697386` |
| Text muted / metadata | `#8792a2` |
| Text on tinted surfaces | `#5b6478` |
| Divider glyph / arrow | `#c5cbd6` |
| Axis caption | `#a3acb9` |
| Accent (primary) | `#635bff` |
| Accent hover | `#574fe6` |
| Accent border | `#5850e8` |
| Accent text / active nav | `#4b45d6` |
| Accent disabled / in-flight | `#a29cff` |
| Accent surface (POI card, active nav) | `#f7f6ff` / `#f1f0ff` / `#f2f1ff` |
| Accent border, soft | `#ddd9ff` / `#cfc9ff` / `#e4e2ff` |
| Accent series, light | `#9d97ff` / `#b7b2ff` |
| Accent peak band | `#f6f5ff` |
| Accent band label | `#8b86c9` |
| Success text | `#197a4b` |
| Success surface | `#e6f5ec` |
| Negative text | `#a4234a` |
| Negative surface | `#fdecef` |
| Chart teal (battery discharge) | `#0f9b8e` |
| Chart neutral (curtail fill / hatch) | `#e4e7ec` / `#f1f3f6` / `#cfd5de` / `#d3d8e0` |
| Chart gridline | `#f0f1f4` |
| Chart axis / zero line | `#dfe3e9` |
| SOC area fill | `#eef0f4` |
| Neutral chip surface | `#f2f3f6` |
| Avatar placeholder | `#eceef2` on `#e0e3e9` |

**Typography.** Inter (400/500/600/700) via Google Fonts; fallback
`system-ui, -apple-system, "Segoe UI", sans-serif`. `-webkit-font-smoothing: antialiased`.

| Use | Size / weight | Notes |
|---|---|---|
| Page title (h1) | 20px / 600 | `letter-spacing: -0.015em` |
| KPI value, large | 26px / 600 | `letter-spacing: -0.02em`, `line-height: 1.1` |
| KPI value, standalone | 30px / 600 | `letter-spacing: -0.02em`, `line-height: 1` |
| Card / section title | 14px / 600 | |
| Empty-state title | 15px / 600 | |
| Body, table cell, input | 13px / 400 | |
| Button | 13px / 500 | 12px on compact buttons |
| Field label | 12px / 600 | |
| Secondary / sub copy | 12px / 400 | `line-height: 1.6` where multiline |
| Helper, footnote, legend, axis | 11px / 400 | `line-height: 1.5` where multiline |
| Eyebrow, table header | 11px / 600 | uppercase, `letter-spacing: 0.04em` |
| Chip / badge | 11px / 500 | |

**All numeric values use `font-variant-numeric: tabular-nums`.** This is not optional — columns
of figures must align. The body sets `font-feature-settings: "tnum" 0` and opts in per element.

**Spacing.** 2 / 4 / 6 / 8 / 10 / 12 / 14 / 16 / 18 / 20 / 22 / 28px. Content padding `28px`;
card padding `18px 20px` to `20px 22px`; card header `14px 20–22px`; grid gaps `16px 20px`;
section spacing `16px`; table cell padding `12–13px 16px` (header `10px 16px`).

**Radius.** Cards `8px`. Inputs, buttons, segmented control `5px`. Toggle-row inset `6px`.
Logo mark `6px`, empty-state icon plate `9px`. Chips, badges, pills `10px`. Bar tracks and
chart bars `1–2px`.

**Shadow.** Cards `0 1px 2px rgba(26,31,54,0.04)`. Primary button
`0 1px 1px rgba(26,31,54,0.08)`. Input inset `inset 0 1px 1px rgba(26,31,54,0.04)`. Toggle knob
`0 1px 2px rgba(26,31,54,0.2)`. Nothing heavier anywhere.

**Component recipes**

- **Card:** `#fff`, `1px solid #e6e8ec`, `border-radius: 8px`,
  `box-shadow: 0 1px 2px rgba(26,31,54,0.04)`.
- **Button: primary** — `#635bff` bg, `1px solid #5850e8`, `#fff` text, `border-radius: 5px`,
  `padding: 8px 14px`, `13px/500`, `box-shadow: 0 1px 1px rgba(26,31,54,0.08)`,
  `transition: background 160ms ease`; hover `#574fe6`.
- **Button: secondary** — `#fff` bg, `1px solid #dfe3e9`, `#3c4257` text, same radius/padding;
  hover `#f6f7f9`. Compact variant: `padding: 5–7px 10–12px`, `font-size: 12px`.
- **Button: text** — transparent, no border, `padding: 4–5px 6px`, `12px/500`, `#635bff`;
  underline on hover.
- **Input** — `padding: 8px 11px`, `13px`, `1px solid #dfe3e9`, `border-radius: 5px`, `#fff`,
  `box-shadow: inset 0 1px 1px rgba(26,31,54,0.04)`. Focus (not shown in the prototype — add
  it): `2px` accent ring or `border-color: #635bff` plus a `3px` `#635bff` @ 12% halo.
- **Input with unit addon** — flex; input `flex: 1; min-width: 0`,
  `border-radius: 5px 0 0 5px`, `border-right: none`; addon `padding: 8px 11px`, `12px`,
  `#697386`, `#fafbfc` bg, `1px solid #dfe3e9`, `border-radius: 0 5px 5px 0`.
- **Chip: neutral** — `11px/500`, `#5b6478` on `#f2f3f6`, `border-radius: 10px`,
  `padding: 2px 8px`.
- **Chip: accent** — same metrics, `#4b45d6` on `#ece9ff`.
- **Badge: success** — `11px/500`, `#197a4b` on `#e6f5ec`, `border-radius: 10px`,
  `padding: 3px 9px`.
- **Pill: negative** — `12px/600`, `#a4234a` on `#fdecef`, `border-radius: 10px`,
  `padding: 3px 9px`.

**Keyframes**

```css
@keyframes spin { to { transform: rotate(360deg); } }
```

---

## Assets

**None.** No images, photography, or icon libraries. Everything is CSS, type, and inline SVG:

- The logo is a rounded square with the letter "D" — a placeholder. Substitute the real product
  mark.
- The empty-state icon is a hand-written 20px inline SVG (rising line + baseline). Replace with
  the equivalent from the codebase's icon set (Lucide `trending-up` or similar).
- The chart is entirely inline SVG with one `<pattern>` (the curtailment hatch).
- Inter is loaded from Google Fonts. Self-host or use the codebase's existing font pipeline.

The one non-CSS glyph is the "→" arrow character in the revenue comparison and the POI math
strip; "−" is a true minus sign (U+2212), and "—" an em dash, both used deliberately for
numeric alignment. Preserve those characters.

---

## Files

- `Dispatch Simulator.dc.html` — the full prototype: all five screens, the shell, and the chart.
  Open it directly in a browser; use the sidebar to move between screens.
- `README.md` — this document.

Screenshots of each screen accompany this bundle separately.

The prototype file is authored in a component format specific to the design tool it came from
(a template plus a logic class). **Read it for markup, styles, copy, geometry, and fixture
data; do not try to run its runtime in your project.** Every value you need is also documented
above, and this README is intended to be sufficient on its own.
