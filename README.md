# Solar + Battery Dispatch Simulator

Simulates a co-located solar + battery storage project against a single
historical day of real CAISO day-ahead prices. A linear program decides the
battery's charge/discharge schedule and how solar is allocated (export vs.
charge vs. curtail), coupled through a shared point-of-interconnection (POI)
export limit. The schedule is priced against day-ahead LMP, then re-priced
against real-time LMP to mirror the two-settlement true-up a real asset is
subject to. You configure a project (solar array + battery), pick a date, run
a simulation, and see the dispatch, state-of-charge trace, and revenue.

## Stack

- **Backend:** FastAPI, SQLAlchemy + Alembic (PostgreSQL), PuLP (CBC solver)
- **Frontend:** React + TypeScript (Vite), Mantine, ECharts, TanStack Query
- **Data:** `gridstatus` for CAISO LMP (real, no API key); solar is stubbed

## Running it locally

Requires PostgreSQL, Python 3.11+, and Node 18+. The backend fetches from
CAISO OASIS at simulation time, so it needs internet access.

### Backend

```bash
# 1. PostgreSQL (macOS / Homebrew shown; any Postgres works)
brew install postgresql@16 && brew services start postgresql@16
createdb dispatch

# 2. Python env + deps
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt

# 3. Migrate and run
.venv/bin/alembic upgrade head
.venv/bin/uvicorn app.main:app --port 8000    # API docs at /docs
```

The DB URL defaults to `postgresql+psycopg:///dispatch` (local peer auth, no
credentials). Override with the `DATABASE_URL` environment variable.

### Frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173, expects the backend on :8000
```

### Tests

```bash
cd backend  && .venv/bin/python -m pytest tests/ -q   # optimizer + API
cd frontend && npm test                               # component render tests
```

## What's real vs. stubbed

- **Real:** CAISO day-ahead and real-time (15-minute RTPD) LMP, pulled live
  from CAISO OASIS via `gridstatus` for the `TH_SP15_GEN-APND` trading hub.
  Real-time is aggregated to hourly means (see below).
- **Stubbed:** the solar generation profile. `get_solar_profile` in
  [`backend/app/data.py`](backend/app/data.py) returns a fixed clear-day bell
  curve scaled to nameplate and clipped at the inverter AC rating. It ignores
  the date and lat/long. The function signature is the real API boundary — a
  real irradiance source (e.g. NREL PVWatts/NSRDB) can be swapped in behind it
  without touching any caller. It is marked `STUB` in the code.

## Key design decisions

- **The POI export limit is the coupling mechanism.** Solar export and battery
  discharge compete for the same interconnection capacity
  (`export_direct + discharge <= poi_limit_kw`). Without it, solar and battery
  would be two independent problems sharing a UI. This is the single most
  important modeling choice — it's what makes the optimization *joint*.
- **A full day is solved as one LP**, not a rolling horizon. Day-ahead LMP is
  known in full before the operating day, so a single 24-hour LP is the correct
  model for this price signal, not a simplification. Negative prices,
  curtailment-vs-storage tradeoffs, and charge/discharge exclusivity all fall
  out of the LP naturally.
- **Day-ahead vs. real-time settlement re-prices, it does not re-optimize.**
  The physical dispatch is decided once against day-ahead prices (as a real
  asset's would be); real-time settlement values that *same* fixed schedule at
  real-time prices. A perfect-foresight re-optimization against RT prices is a
  deliberately separate stretch item.
- **Revenue is net of grid charging.** Both day-ahead and settled revenue are
  the value of injections (`export + discharge`) minus the cost of charging
  from the grid, priced at DA and RT respectively. This equals the optimizer's
  objective and keeps the DA-vs-settled comparison apples-to-apples. Price
  capture rate stays a gross-injection metric (realized $/MWh on injections vs.
  the simple day-ahead average).
- **Composition data model (table per asset type).** `solar_assets` and
  `battery_assets` are separate tables FK'd to `project_configs`, rather than
  one wide nullable table or a JSONB blob, so a future asset type (wind, etc.)
  is purely additive. The API accepts/returns one nested JSON payload while the
  DB stays normalized underneath. The battery is optional — a solar-only
  project simulates via a zero-capacity battery config, so the optimizer needs
  no special-casing.
- **Wholesale-only scope.** On-site load / net metering was deliberately cut;
  it would require picking a customer archetype and add a second price model.

## Known limitations

- **Real-time LMP is averaged to hourly.** RTPD is natively 15-minute; we
  average to hourly for comparability with the hourly day-ahead schedule. This
  smooths over the intra-hour volatility a real asset would actually be exposed
  to — a stated simplification, not an oversight.
- **No battery degradation / per-cycle cost.** Because cycling is free in the
  model, on negative-price days the LP will cycle the battery purely to harvest
  round-trip losses as paid consumption (and will sell down its starting charge
  to re-buy it at negative prices). This is economically correct *for this
  model* but not for a real asset; a per-cycle cost term (a stretch item) would
  suppress it.
- **No end-of-day SOC constraint.** A single day may finish empty; a rolling /
  multi-day model would constrain end SOC to start SOC.
- **`gridstatus` API note:** the method/column names differ from what an older
  reference assumed. Confirmed against `gridstatus` 0.36.0 via a smoke test:
  use `CAISO().get_lmp(date, market=Markets.DAY_AHEAD_HOURLY | REAL_TIME_15_MIN,
  locations=[node])`; the price column is `LMP` for both markets.
- Single node (SP15), single market (CAISO), one day at a time, single-user
  (no auth). All deliberate for this demo.

## What I'd build next

- **Deploy** it (frontend on Vercel/Cloudflare, backend + Postgres on Render),
  or ship a `docker-compose` for one-command local bring-up.
- **Real-time perfect-foresight re-optimization** — a second `solve_dispatch`
  call on RT prices for a three-way revenue comparison (day-ahead schedule,
  actual settled, and the RT ceiling).
- **Swap the solar stub** for a real irradiance API keyed on date + location.
- **Battery degradation cost** term in the objective.
- **Node selector** across CAISO hubs, and a **wind** asset type to exercise
  the composition model.
