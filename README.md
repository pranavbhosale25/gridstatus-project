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

The backend fetches from CAISO OASIS at simulation time, so it needs internet
access either way.

### With Docker (recommended — one command)

Requires only Docker. Brings up Postgres, runs the migrations, and serves the
backend and frontend:

```bash
docker compose up --build
```

Then open http://localhost:5173 (API docs at http://localhost:8000/docs). Stop
with `Ctrl-C`; `docker compose down` removes the containers (add `-v` to also
drop the database volume).

### Without Docker

Requires PostgreSQL, Python 3.11+, and Node 18+.

#### Backend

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

#### Frontend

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

## Known simplifications


- **Real-time LMP is averaged from 15-minute (RTPD) to hourly**, for
  comparability with the hourly day-ahead schedule. 
- **No battery degradation / per-cycle cost.** 
- **No end-of-day SOC constraint** — a single day may finish empty; a rolling /
  multi-day model would tie end-of-day SOC back to the start.
- **Single node (SP15), single market (CAISO), one day at a time**

