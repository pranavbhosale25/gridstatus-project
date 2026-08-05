# Solar + battery dispatch simulator — project handoff

Take-home project for a Grid Status technical interview. This file is the
single source of truth for scope, architecture, and decisions already made.
Read it fully before writing code. If something here seems wrong or you find
a better approach, flag it and ask rather than silently deviating — several
of these choices were made deliberately for interview-discussion reasons, not
just convenience.

## 1. What this project is

A fullstack web app that simulates a solar + battery storage project against
real day-ahead CAISO electricity prices, using a linear-programming optimizer
to decide the battery's charge/discharge schedule and how solar generation is
allocated (direct export vs. battery charging vs. curtailment) for a chosen
day. The user configures a hypothetical project (solar array + battery specs),
picks a date, runs a simulation, and sees the resulting dispatch schedule and
revenue.

**This is not** a general energy-market platform. It's intentionally narrow:
one market (CAISO), one asset pairing (solar + battery), one time
resolution (hourly, one day at a time).

## 2. Why this scope, and what the interview cares about

This is a take-home for Grid Status, a company that builds tooling around
ISO/RTO market data. The project should demonstrate:
- Comfort with a real, non-trivial technical decision (the joint
  optimization, not two independent simulations glued together)
- Clean data modeling and a sensible API surface
- Judgment about what to build now vs. defer (explicit MVP vs. stretch split)
- Working, real integration with actual grid data (not just fabricated demo
  numbers) for at least the price side

Favor a smaller, well-reasoned build over a sprawling one. Every design
choice should be something the author can defend in a 60-minute
conversation — if you make a simplifying assumption, note it in code
comments and in the README, don't bury it.

## 3. Scope boundaries

**In scope:**
- CAISO day-ahead hourly LMP, real data via the `gridstatus` open-source
  Python package (see §7)
- Solar generation profile: **stubbed for now** (see §7) — pregenerated
  dummy data, clean interface boundary for a later real API swap
- Joint LP optimizer: solar allocation (export / charge / curtail) +
  battery charge/discharge, coupled through a shared point-of-interconnection
  (POI) export limit
- Editable project configs (solar + battery specs), persisted
- Run a simulation for a given date, persist the result, view it again later
- **Day-ahead vs. real-time settlement comparison**: the dispatch schedule
  is decided against day-ahead LMP, then re-priced (not re-optimized)
  against real-time LMP for the same hours, mirroring how a real asset
  gets trued up in the two-settlement system (see §6, §7)
- Dashboard: price chart (DA + RT), dispatch schedule, SOC trace, revenue
  summary showing day-ahead vs. actual-settled figures side by side
- Basic automated tests, focused on the optimizer (highest-risk logic)

**Explicitly out of scope for MVP (stretch only, see §12):**
- Real solar irradiance data (NREL or similar) — stub stays until stretch phase
- Battery degradation cost modeling
- Full re-optimization against real-time perfect foresight — the core RT
  comparison only re-prices the existing day-ahead schedule, which needs
  no new optimizer logic; re-solving against RT prices is a separate,
  optional stretch item (see §12)
- On-site load / net metering / demand charges (considered and deliberately
  cut — see §13)
- Rolling-horizon / imperfect-foresight optimization (day-ahead LMP is known
  in full before the operating day, so a single full-day LP is legitimate,
  not a simplification — see §6)
- Multi-day or multi-node simulations
- Auth / multi-user support — this is a single-user demo tool

## 4. Architecture & stack

- **Backend:** FastAPI + Uvicorn, Python 3.11+
- **Database:** PostgreSQL via SQLAlchemy, Alembic for migrations
- **Optimizer:** PuLP (bundled CBC solver, no external solver install needed)
- **Frontend:** React + TypeScript, Vite, Mantine for UI components,
  ECharts for the price/dispatch/SOC charts
- **Data fetch:** `gridstatus` (open source, no API key) for CAISO LMP
- **Package management:** uv (Python), npm (frontend)
- **Testing:** pytest (backend), Vitest (frontend) — minimal but real,
  see §10

This mirrors Grid Status's own stack reasonably closely (FastAPI + Postgres
backend, React + Mantine + ECharts frontend). That's deliberate — it's a
fullstack app either way, and matching gives the reviewers a stack they can
evaluate on familiar footing.

## 5. Data model

**Composition model, not a wide nullable-column table.** A project is a
set of assets (currently solar + battery, wind or others later) plus
project-level fields like the shared POI limit. Each asset type gets its
own table rather than adding more nullable columns to one giant
`project_configs` row — see §13 for why this was chosen over a single
wide table or a JSONB blob.

```
project_configs
  id                  uuid PK
  name                text
  poi_limit_kw        numeric        -- shared export limit, project-level (see §6)
  created_at          timestamptz
  updated_at          timestamptz

solar_assets
  id                  uuid PK
  project_config_id   uuid FK -> project_configs.id, ON DELETE CASCADE, UNIQUE
  nameplate_kw        numeric        -- DC nameplate capacity
  dc_ac_ratio         numeric        -- drives inverter clipping
  tracking_type       text            -- 'fixed' | 'single_axis'
  latitude            numeric
  longitude           numeric

battery_assets
  id                    uuid PK
  project_config_id     uuid FK -> project_configs.id, ON DELETE CASCADE, UNIQUE
  power_kw              numeric      -- charge/discharge power limit
  capacity_kwh          numeric      -- energy capacity
  round_trip_efficiency numeric      -- e.g. 0.85
  soc_min_kwh           numeric
  soc_max_kwh           numeric
  soc_start_kwh         numeric
  allow_grid_charging   boolean      -- lives here, meaningless without a battery

-- future asset types (e.g. wind_assets) are additive: a new table,
-- zero migration risk to existing tables or rows.

scenarios
  id                     uuid PK
  project_config_id      uuid FK -> project_configs.id, ON DELETE CASCADE
  market                 text          -- 'CAISO' for MVP
  node                   text          -- default 'TH_SP15_GEN-APND', see §7
  sim_date               date
  status                 text          -- 'complete' | 'failed'
  day_ahead_revenue      numeric       -- schedule revenue, priced at DA LMP
  actual_settled_revenue numeric       -- same schedule, re-priced at RT LMP
  rt_perfect_foresight_revenue numeric -- nullable; only if the optional
                                       -- RT re-optimization stretch is built
  price_capture_rate     numeric       -- realized $/MWh vs. simple avg DA LMP
  cycles_used            numeric
  created_at             timestamptz

scenario_hourly_results
  scenario_id          uuid FK -> scenarios.id, ON DELETE CASCADE
  hour                 smallint       -- 0-23, NOT a timestamp
  da_lmp               numeric        -- day-ahead LMP, drives the optimizer
  rt_lmp               numeric        -- real-time LMP, hourly-averaged (see §7)
  solar_gen_kw         numeric
  export_direct_kw     numeric
  charge_from_solar_kw numeric
  charge_from_grid_kw  numeric
  discharge_kw         numeric
  curtail_kw           numeric
  soc_kwh              numeric
  day_ahead_revenue    numeric        -- dispatch * da_lmp
  actual_revenue       numeric        -- same dispatch * rt_lmp
  PRIMARY KEY (scenario_id, hour)
```

`(scenario_id, hour)` as a composite primary key is deliberate — it's
already unique, documents the "one row per scenario per hour" shape in the
schema itself, and gives an efficient lookup path for chart rendering.
Summary fields on `scenarios` are denormalized so a scenario list view
doesn't need to aggregate hourly rows every time. The `UNIQUE` constraint
on each asset table's `project_config_id` encodes "at most one of this
asset type per project" for now — drop it later if multiple arrays per
project is ever needed, nothing else changes.

## 6. Core domain logic: the dispatch optimizer

A working reference implementation already exists — adapt this rather than
rewriting from scratch. Under the composition data model (§5), build
`ProjectConfig`/`BatteryConfig` by loading the project's `battery_assets`
row and `project_configs.poi_limit_kw`. Note `solar_assets` does **not**
feed this optimizer directly — it feeds `get_solar_profile` (§7), which
produces the plain `hourly_solar_kw` list the optimizer actually takes as
input. The optimizer itself doesn't need to know anything about solar
hardware specs, only the resulting generation curve.
Decision variables per hour: `export_direct`,
`charge_from_solar`, `charge_from_grid` (if allowed), `curtail`,
`discharge`, `soc`. Key constraints:

- Solar allocation: `export_direct + charge_from_solar + curtail == solar_gen`
- **Shared POI constraint (the coupling mechanism):**
  `export_direct + discharge <= poi_limit_kw`
- Battery power limits, SOC bounds, SOC dynamics with round-trip efficiency

Objective: maximize `Σ [lmp * (export_direct + discharge) - lmp * charge_from_grid]`

Solved as a single LP across all 24 hours at once — this is valid (not a
simplification) because day-ahead LMP is fully known before the operating
day. Negative prices, curtailment-vs-storage tradeoffs, and
charge/discharge mutual exclusivity all fall out of the LP naturally; no
special-case branching logic is needed for any of them.

Reference implementation (adapt into `app/optimizer.py` or similar):

```python
from dataclasses import dataclass
import pulp

@dataclass
class BatteryConfig:
    power_max_kw: float
    energy_capacity_kwh: float
    round_trip_efficiency: float
    soc_min_kwh: float
    soc_max_kwh: float
    soc_start_kwh: float
    allow_grid_charging: bool = True

@dataclass
class ProjectConfig:
    poi_limit_kw: float
    battery: BatteryConfig

def solve_dispatch(hourly_lmp: list[float], hourly_solar_kw: list[float], config: ProjectConfig):
    hours = range(len(hourly_lmp))
    prob = pulp.LpProblem("solar_battery_dispatch", pulp.LpMaximize)

    export_direct = pulp.LpVariable.dicts("export_direct", hours, lowBound=0)
    charge_from_solar = pulp.LpVariable.dicts("charge_from_solar", hours, lowBound=0)
    curtail = pulp.LpVariable.dicts("curtail", hours, lowBound=0)
    discharge = pulp.LpVariable.dicts("discharge", hours, lowBound=0)
    soc = pulp.LpVariable.dicts("soc", hours, lowBound=config.battery.soc_min_kwh, upBound=config.battery.soc_max_kwh)

    if config.battery.allow_grid_charging:
        charge_from_grid = pulp.LpVariable.dicts("charge_from_grid", hours, lowBound=0)
    else:
        charge_from_grid = {h: 0 for h in hours}

    eff = config.battery.round_trip_efficiency

    prob += pulp.lpSum(
        hourly_lmp[h] * (export_direct[h] + discharge[h])
        - (hourly_lmp[h] * charge_from_grid[h] if config.battery.allow_grid_charging else 0)
        for h in hours
    )

    for h in hours:
        prob += export_direct[h] + charge_from_solar[h] + curtail[h] == hourly_solar_kw[h]
        prob += export_direct[h] + discharge[h] <= config.poi_limit_kw
        total_charge = charge_from_solar[h] + charge_from_grid[h]
        prob += total_charge <= config.battery.power_max_kw
        prob += discharge[h] <= config.battery.power_max_kw
        prev_soc = config.battery.soc_start_kwh if h == 0 else soc[h - 1]
        prob += soc[h] == prev_soc + eff * total_charge - discharge[h] / eff

    prob.solve(pulp.PULP_CBC_CMD(msg=False))

    return {
        "status": pulp.LpStatus[prob.status],
        "hourly": [
            {
                "hour": h,
                "export_direct": export_direct[h].value(),
                "charge_from_solar": charge_from_solar[h].value(),
                "charge_from_grid": charge_from_grid[h].value() if config.battery.allow_grid_charging else 0,
                "curtail": curtail[h].value(),
                "discharge": discharge[h].value(),
                "soc": soc[h].value(),
                "revenue": hourly_lmp[h] * (export_direct[h].value() + discharge[h].value()),
            }
            for h in hours
        ],
        "total_revenue": pulp.value(prob.objective),
    }
```

Solves in well under a second at this scale (~120 variables) — no need for
a background job queue; call it synchronously inside the FastAPI request
handler.

### Day-ahead vs. real-time settlement

This mirrors the two-settlement system real generation/storage assets are
subject to: a schedule is cleared against day-ahead prices, then trued up
against real-time prices for the same hours. **This needs no new optimizer
logic** — the dispatch schedule is decided once, against day-ahead LMP
only; real-time settlement just re-prices that same schedule with a
different price array:

```python
def settle_against_real_time(hourly_schedule: list[dict], rt_lmp: list[float]) -> dict:
    """
    Re-prices an already-solved day-ahead schedule against real-time LMP.
    Does not re-optimize -- the physical dispatch (export_direct, discharge
    per hour) is fixed; only the price used to value it changes.
    """
    actual_revenue_by_hour = [
        rt_lmp[h] * (hour["export_direct"] + hour["discharge"])
        for h, hour in enumerate(hourly_schedule)
    ]
    return {
        "actual_revenue_by_hour": actual_revenue_by_hour,
        "actual_settled_revenue": sum(actual_revenue_by_hour),
    }
```

Call this immediately after `solve_dispatch` using the same hourly
schedule, store both `day_ahead_revenue` and `actual_settled_revenue` on
the `scenarios` row (§5), and both `day_ahead_revenue`/`actual_revenue`
per hour on `scenario_hourly_results`.

**Optional stretch only** (do not build unless Phase 1 and the above are
fully done, see §12): a real-time perfect-foresight ceiling, computed by
calling `solve_dispatch` a *second* time with `rt_lmp` in place of
`hourly_lmp` — same function, no new code, just a second call with
different inputs. This answers "what if the asset had instead bid
optimally against real-time prices," a distinct question from the
settlement number above.

## 7. External data integration

**LMP (real data):** Use the `gridstatus` package (`pip install gridstatus`,
no API key needed, pulls directly from CAISO OASIS). Confirmed against
the library's own source/docs — these method names and the node
identifier are real, not guessed:

```python
from gridstatus import CAISO

def get_day_ahead_lmp(sim_date, node: str = "TH_SP15_GEN-APND") -> list[float]:
    caiso = CAISO()
    df = caiso.get_lmp_day_ahead_hourly(sim_date)
    # filter df["Location"] == node, sort by df["Time"], return 24 values

def get_real_time_lmp(sim_date, node: str = "TH_SP15_GEN-APND") -> list[float]:
    caiso = CAISO()
    df = caiso.get_lmp_real_time_15_min(sim_date)
    # filter df["Location"] == node, aggregate to 24 hourly means -- see note below
```

`TH_SP15_GEN-APND` is confirmed as one of CAISO's three built-in trading
hub locations in the library (`TH_NP15_GEN-APND`, `TH_SP15_GEN-APND`,
`TH_ZP26_GEN-APND`) — safe to hardcode as the MVP default.

**Explicit simplification:** real-time LMP here is 15-minute (RTPD), but
the rest of the project is hourly. Aggregate to an hourly mean before
comparing against the day-ahead schedule. State this plainly in the
README — an hourly average smooths over the intra-hour volatility a real
asset would actually be exposed to, so it understates real-time
settlement's real complexity. That's a fine, defensible MVP
simplification, just don't present it as if it weren't one (see §13).

**One real gotcha to watch for:** the price column name differs between
these two calls — day-ahead/HASP responses use `"MW"` as the price
column, while the real-time 15-minute (RTPD) response uses `"PRC"`.
Don't assume a consistent column name across both DataFrames; check the
actual columns returned (`df.columns`) before writing the parsing logic.

**Recommended first Phase 1 task, before building anything on top of
this:** do a throwaway smoke-test fetch of both datasets for one real
past date and print the result. CAISO OASIS generally retains years of
history for both DAM and RTPD, so historical depth itself isn't expected
to be a practical constraint — but confirming the actual shape of the
response (columns, timezone handling, row count) against real data
up front is cheap insurance against a wrong assumption propagating
through the rest of the ingestion + optimizer + storage pipeline.

**Solar (stubbed, per explicit decision):** Build this as a clean interface
boundary now, not an afterthought:

```python
def get_solar_profile(sim_date, config: "SolarConfig") -> list[float]:
    """
    STUB. Returns 24 hourly kW values from pregenerated dummy data (e.g. a
    fixed bell-curve-shaped list), scaled to config.nameplate_kw and
    clipped by config.dc_ac_ratio. Ignores sim_date entirely for now.

    `SolarConfig` here mirrors the `solar_assets` row shape (§5) --
    nameplate_kw, dc_ac_ratio, tracking_type, latitude, longitude -- and
    is local to this ingestion module. It is intentionally separate from
    the optimizer's own dataclasses (§6), which never need solar hardware
    specs, only the resulting generation curve this function produces.

    TODO: replace internals with a real irradiance API call (e.g. NREL
    PVWatts/NSRDB) keyed on sim_date + config.latitude/longitude/tracking_type.
    Keep this exact signature stable — callers should never need to change
    when the real implementation lands.
    """
    ...
```

Put a clear `# STUB —` comment marker at the top of this function and in the
README, so it's unmistakable which half of the ingestion layer is real and
which is a placeholder.

## 8. API surface (draft — adjust as needed)

```
POST   /project-configs           create
GET    /project-configs           list
GET    /project-configs/{id}      read
PUT    /project-configs/{id}      update
DELETE /project-configs/{id}      delete

POST   /scenarios                 run a simulation (project_config_id, date)
GET    /scenarios                 list past scenarios
GET    /scenarios/{id}             read scenario + hourly results
DELETE /scenarios/{id}             delete
```

**API shape doesn't have to mirror the DB shape.** Even though the
composition model (§5) splits solar/battery into separate tables,
`POST`/`GET`/`PUT /project-configs` should still accept and return one
nested JSON payload — `{"name": ..., "poi_limit_kw": ..., "solar": {...},
"battery": {...}}` — with a Pydantic model per asset type
(`SolarAssetIn`, `BatteryAssetIn`) nested inside the request/response
model. The endpoint handler writes to the appropriate child tables in one
transaction. This keeps the frontend form simple (one form, one submit)
while the DB stays normalized underneath — worth calling out explicitly as
a deliberate choice if asked about it.

`POST /scenarios` does the real work: fetch day-ahead LMP, fetch real-time
LMP, call the solar stub, run `solve_dispatch`, run
`settle_against_real_time` on the result (§6), persist the scenario +
hourly rows (including both DA and RT figures), return the result.

## 9. Frontend requirements

- **Config page:** form to create/edit a project config (solar + battery
  fields from §5). List of saved configs.
- **Run simulation page:** pick a saved config + a date, submit, show
  loading state, land on the results view.
- **Results view:**
  - Price chart: day-ahead LMP and real-time (hourly-averaged) LMP
    overlaid, by hour
  - Dispatch chart: stacked/overlaid export / charge / discharge / curtail
    by hour, on the same time axis as price
  - SOC trace over the day
  - Summary card: **day-ahead revenue vs. actual settled revenue** shown
    side by side (the RT comparison, §6), plus price capture rate
    (realized $/MWh vs. simple average DA LMP) and cycles used
  - List of past scenarios for a given config, so results persist and are
    revisitable

## 10. Testing

Keep this genuinely minimal but real — a proper test file structure, not
just placeholder files:

- **Backend (`tests/` next to `app/`, pytest):**
  - `test_optimizer.py` — the highest-value tests. At minimum: energy
    conservation holds (solar allocation sums correctly), the POI
    constraint is never violated in the output, SOC never exceeds its
    bounds, and a simple known-price scenario produces the expected
    charge-low/discharge-high behavior.
  - One smoke test per API endpoint (happy path only) is enough for MVP.
- **Frontend (`*.test.tsx` alongside components, Vitest):**
  - One or two component render tests (e.g. the summary card renders
    given a sample scenario result) to establish the pattern, not full
    coverage.

Don't chase coverage percentage — the point is a real, extensible test
setup and a couple of tests that would actually catch a broken constraint.

## 11. Deployment plan

Try for a live demo link; fall back to local-only if it eats too much time
— local with a clear README is a completely acceptable outcome, so don't
let this become a time sink.

**Preferred path (mirrors Grid Status's own split):**
- Frontend: Vercel or Cloudflare Pages (static Vite build) — should be
  close to zero-friction
- Backend + Postgres: Render (matches Grid Status's own backend hosting).
  Check current free-tier database retention/limits at deploy time —
  these terms change and shouldn't be assumed from memory.

**Fallback:** `docker-compose.yml` with backend + Postgres + frontend
build, documented run steps in the README. This is a fine outcome on its
own — flag it as intentional in the README rather than apologizing for it.

## 12. Phased build plan

**Phase 1 — MVP (build this first, get it fully working end to end):**
1. Smoke-test `gridstatus` against a real past date for both
   `get_lmp_day_ahead_hourly` and `get_lmp_real_time_15_min` (§7) —
   confirm columns/timezone/shape before building anything on top
2. DB schema + migrations — `project_configs`, `solar_assets`,
   `battery_assets`, `scenarios`, `scenario_hourly_results` (§5)
3. Optimizer module (§6) — adapt the reference implementation, add the
   optimizer unit tests early since they'll catch modeling bugs fast
4. Day-ahead LMP fetch via `gridstatus` for CAISO (§7)
5. Real-time LMP fetch + hourly aggregation, and the
   `settle_against_real_time` step (§6, §7) — cheap, high-signal, include
   in MVP rather than deferring
6. Solar stub (§7)
7. API endpoints, nested project-config payload (§8)
8. Frontend: config CRUD + run simulation + results view with DA/RT
   charts and settlement comparison (§9)
9. Basic test structure in place (§10)
10. README

**Phase 2 — stretch, only after Phase 1 fully works:**
- Attempt deployment (§11) if not already done inline
- Real-time perfect-foresight re-optimization (second `solve_dispatch`
  call against RT prices) for a three-way revenue comparison (§6)
- Swap solar stub for a real irradiance API
- Add DC/AC clipping visualization, tracking-type effect on generation shape
- Degradation cost term in the objective
- Additional optimizer edge-case tests (negative price hours, POI binding
  vs. non-binding scenarios)
- Node selector (multiple CAISO nodes) instead of hardcoded default
- A new asset type (e.g. wind) as a demonstration that the composition
  model (§5) actually scales the way it's designed to

Do not start Phase 2 items until Phase 1 is genuinely complete and
demoable — a smaller finished thing beats a larger unfinished one, per the
take-home brief itself.

## 13. Assumptions & decisions log (don't relitigate without discussion)

- **On-site load / net metering was considered and cut.** It would require
  picking a customer archetype (residential net-metering vs. C&I demand
  charges), which are genuinely different pricing models, and adds a
  second price input plus a third dataset dependency. Wholesale-only
  arbitrage stays as the full scope.
- **POI export limit is a required feature, not optional.** Without it,
  solar and battery dispatch are two independent problems sharing a UI,
  not a real joint optimization. This is the single most important
  modeling decision in the project — don't simplify it away.
- **Grid charging is togglable per project config** (`allow_grid_charging`),
  defaulting to allowed. Both configurations are realistic; make it a
  visible config option rather than hardcoding one.
- **Battery degradation cost is out of MVP scope** — a flat $/cycle term
  would be a reasonable stretch addition, SOC-dependent degradation is not
  worth the complexity here.
- **A full day is solved as a single LP**, not a rolling horizon — this is
  because day-ahead LMP is known in full before the operating day starts,
  so it's not a simplifying assumption, it's the correct model for this
  specific price signal. (A rolling horizon would matter for real-time LMP,
  which is out of scope.)
- **Data model uses a composition model (table-per-asset-type)** —
  `solar_assets`/`battery_assets` as separate tables FK'd to
  `project_configs` — rather than one wide table with nullable columns per
  asset type, or a JSONB blob. This was chosen specifically so adding a
  future asset type (wind, etc.) never touches existing tables and never
  produces null churn on unrelated columns. A JSONB `asset_configs` column
  was considered and is a reasonable fallback if time-constrained, but the
  composition model is the intended design — don't collapse back to a
  single table without discussion.
- **Real-time settlement re-prices the existing day-ahead schedule; it
  does not re-optimize.** This is deliberate — the physical dispatch
  decision was already made against day-ahead prices (as any real asset's
  would be), and real-time settlement is about what that fixed schedule
  is actually worth once true-up prices are known, not a second
  optimization problem. A second, *optional* re-optimization against
  real-time prices (the "perfect foresight" ceiling) is a distinct,
  separate stretch feature — don't conflate the two.
- **Real-time LMP (15-minute RTPD) is aggregated to hourly averages**
  for comparability with the hourly day-ahead schedule. This is a stated
  simplification, not an oversight — it understates real intra-hour
  volatility, and that tradeoff should be named explicitly rather than
  left implicit.

## 14. README requirements (final deliverable, per the take-home brief)

The take-home explicitly asks for a short README covering what the
reviewer should know. Include:
- One-paragraph project summary
- How to run it (local instructions always; deployed link if it exists)
- What's real vs. stubbed (be explicit about the solar data placeholder —
  don't let a reviewer mistake it for real irradiance data)
- Key design decisions and why (the POI constraint, wholesale-only scope,
  CAISO/SP15 choice, day-ahead-as-single-LP reasoning, the composition
  data model, and the day-ahead/real-time settlement comparison including
  the hourly-aggregation simplification)
- What you'd build next given more time (map to §12 Phase 2)
- Any known limitations