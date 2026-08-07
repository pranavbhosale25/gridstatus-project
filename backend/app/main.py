from statistics import mean
from uuid import UUID

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.orm import Session

from .data import SolarConfig, get_day_ahead_lmp, get_real_time_lmp, get_solar_profile
from .db import get_db
from .models import (
    BatteryAsset,
    ProjectConfig,
    Scenario,
    ScenarioHourlyResult,
    SolarAsset,
)
from .optimizer import (
    BatteryConfig,
    ProjectConfig as OptProjectConfig,
    settle_against_real_time,
    solve_dispatch,
)
from .schemas import (
    ProjectConfigIn,
    ProjectConfigOut,
    ScenarioDetailOut,
    ScenarioRunIn,
    ScenarioSummaryOut,
)

app = FastAPI(title="Dispatch Simulator")

app.add_middleware(
    CORSMiddleware,
    # The Vite dev/preview server can be reached under any of these hosts on
    # :5173 (localhost, loopback IP, or the bind-all address Vite advertises).
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://0.0.0.0:5173",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_project_or_404(db: Session, project_id: UUID) -> ProjectConfig:
    project = db.get(ProjectConfig, project_id)
    if project is None:
        raise HTTPException(404, "Project config not found")
    return project


@app.post("/project-configs", response_model=ProjectConfigOut)
def create_project_config(body: ProjectConfigIn, db: Session = Depends(get_db)):
    # Nested payload in, normalized child tables out -- one form, one submit,
    # but the DB stays composed per asset type (handoff §5, §8).
    project = ProjectConfig(name=body.name, poi_limit_kw=body.poi_limit_kw)
    project.solar = SolarAsset(**body.solar.model_dump())
    if body.battery is not None:
        project.battery = BatteryAsset(**body.battery.model_dump())
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@app.get("/project-configs", response_model=list[ProjectConfigOut])
def list_project_configs(db: Session = Depends(get_db)):
    return db.scalars(select(ProjectConfig).order_by(ProjectConfig.created_at)).all()


@app.get("/project-configs/{project_id}", response_model=ProjectConfigOut)
def read_project_config(project_id: UUID, db: Session = Depends(get_db)):
    return get_project_or_404(db, project_id)


@app.put("/project-configs/{project_id}", response_model=ProjectConfigOut)
def update_project_config(
    project_id: UUID, body: ProjectConfigIn, db: Session = Depends(get_db)
):
    project = get_project_or_404(db, project_id)
    project.name = body.name
    project.poi_limit_kw = body.poi_limit_kw
    for field, value in body.solar.model_dump().items():
        setattr(project.solar, field, value)
    if body.battery is None:
        project.battery = None
    elif project.battery is None:
        project.battery = BatteryAsset(**body.battery.model_dump())
    else:
        for field, value in body.battery.model_dump().items():
            setattr(project.battery, field, value)
    db.commit()
    db.refresh(project)
    return project


@app.delete("/project-configs/{project_id}", status_code=204)
def delete_project_config(project_id: UUID, db: Session = Depends(get_db)):
    db.delete(get_project_or_404(db, project_id))
    db.commit()


def _battery_config(project: ProjectConfig) -> BatteryConfig:
    # Solar-only projects get a zero-capacity battery so the optimizer needs no
    # special-casing: charge/discharge are forced to 0 and SOC stays flat.
    if project.battery is None:
        return BatteryConfig(0, 0, 1.0, 0, 0, 0, allow_grid_charging=False)
    b = project.battery
    return BatteryConfig(
        power_max_kw=float(b.power_kw),
        energy_capacity_kwh=float(b.capacity_kwh),
        round_trip_efficiency=float(b.round_trip_efficiency),
        soc_min_kwh=float(b.soc_min_kwh),
        soc_max_kwh=float(b.soc_max_kwh),
        soc_start_kwh=float(b.soc_start_kwh),
        allow_grid_charging=b.allow_grid_charging,
    )


@app.post("/scenarios", response_model=ScenarioDetailOut)
def run_scenario(body: ScenarioRunIn, db: Session = Depends(get_db)):
    project = get_project_or_404(db, body.project_config_id)

    da_lmp = get_day_ahead_lmp(body.sim_date, body.node)
    rt_lmp = get_real_time_lmp(body.sim_date, body.node)
    solar = get_solar_profile(
        body.sim_date,
        SolarConfig(
            nameplate_kw=float(project.solar.nameplate_kw),
            dc_ac_ratio=float(project.solar.dc_ac_ratio),
            tracking_type=project.solar.tracking_type,
            latitude=float(project.solar.latitude),
            longitude=float(project.solar.longitude),
        ),
    )

    opt_config = OptProjectConfig(
        poi_limit_kw=float(project.poi_limit_kw), battery=_battery_config(project)
    )
    result = solve_dispatch(da_lmp, solar, opt_config)

    if result["status"] != "Optimal":
        scenario = Scenario(
            project_config_id=project.id,
            market="CAISO",
            node=body.node,
            sim_date=body.sim_date,
            status="failed",
        )
        db.add(scenario)
        db.commit()
        raise HTTPException(422, f"Optimization {result['status']}")

    settled = settle_against_real_time(result["hourly"], rt_lmp)  # gross injection value at RT

    # LMP is $/MWh but dispatch is kW; over a 1-hour interval kW == kWh, so
    # dividing by 1000 converts to MWh and revenue comes out in real dollars.
    hourly = result["hourly"]
    injection_kwh = [h["export_direct"] + h["discharge"] for h in hourly]
    grid_charge_kwh = [h["charge_from_grid"] for h in hourly]
    injection_mwh = sum(injection_kwh) / 1000

    # Net wholesale revenue: value of injections minus the cost of charging from
    # the grid, priced at DA (= the optimizer's objective) and re-priced at RT
    # for settlement. Same physical schedule, two price sets -- not re-optimized.
    da_injection_revenue = sum(da_lmp[i] * injection_kwh[i] for i in range(24)) / 1000
    day_ahead_revenue = da_injection_revenue - sum(
        da_lmp[i] * grid_charge_kwh[i] for i in range(24)
    ) / 1000
    actual_settled_revenue = settled["actual_settled_revenue"] / 1000 - sum(
        rt_lmp[i] * grid_charge_kwh[i] for i in range(24)
    ) / 1000

    # Capture rate is a gross-injection metric: how well-timed injections were
    # versus a flat day-ahead average (handoff §9).
    avg_da_lmp = mean(da_lmp)
    price_capture_rate = (
        (da_injection_revenue / injection_mwh) / avg_da_lmp
        if injection_mwh > 0 and avg_da_lmp > 0
        else None
    )
    capacity = opt_config.battery.energy_capacity_kwh
    discharge_kwh = sum(h["discharge"] for h in hourly)
    cycles_used = discharge_kwh / capacity if capacity > 0 else 0.0

    scenario = Scenario(
        project_config_id=project.id,
        market="CAISO",
        node=body.node,
        sim_date=body.sim_date,
        status="complete",
        day_ahead_revenue=day_ahead_revenue,
        actual_settled_revenue=actual_settled_revenue,
        price_capture_rate=price_capture_rate,
        cycles_used=cycles_used,
    )
    scenario.hourly = [
        ScenarioHourlyResult(
            hour=h["hour"],
            da_lmp=da_lmp[i],
            rt_lmp=rt_lmp[i],
            solar_gen_kw=solar[i],
            export_direct_kw=h["export_direct"],
            charge_from_solar_kw=h["charge_from_solar"],
            charge_from_grid_kw=h["charge_from_grid"],
            discharge_kw=h["discharge"],
            curtail_kw=h["curtail"],
            soc_kwh=h["soc"],
            day_ahead_revenue=da_lmp[i] * (injection_kwh[i] - grid_charge_kwh[i]) / 1000,
            actual_revenue=rt_lmp[i] * (injection_kwh[i] - grid_charge_kwh[i]) / 1000,
        )
        for i, h in enumerate(result["hourly"])
    ]
    db.add(scenario)
    db.commit()
    db.refresh(scenario)
    return scenario


@app.get("/scenarios", response_model=list[ScenarioSummaryOut])
def list_scenarios(project_config_id: UUID | None = None, db: Session = Depends(get_db)):
    query = select(Scenario).order_by(Scenario.created_at.desc())
    if project_config_id is not None:
        query = query.where(Scenario.project_config_id == project_config_id)
    return db.scalars(query).all()


@app.get("/scenarios/{scenario_id}", response_model=ScenarioDetailOut)
def read_scenario(scenario_id: UUID, db: Session = Depends(get_db)):
    scenario = db.get(Scenario, scenario_id)
    if scenario is None:
        raise HTTPException(404, "Scenario not found")
    return scenario


@app.delete("/scenarios/{scenario_id}", status_code=204)
def delete_scenario(scenario_id: UUID, db: Session = Depends(get_db)):
    scenario = db.get(Scenario, scenario_id)
    if scenario is None:
        raise HTTPException(404, "Scenario not found")
    db.delete(scenario)
    db.commit()
