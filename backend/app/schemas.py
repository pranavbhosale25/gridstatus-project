from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

DEFAULT_NODE = "TH_SP15_GEN-APND"


class SolarAssetIn(BaseModel):
    nameplate_kw: float = Field(gt=0)
    dc_ac_ratio: float = Field(gt=0)
    tracking_type: str  # 'fixed' | 'single_axis'
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class BatteryAssetIn(BaseModel):
    power_kw: float = Field(gt=0)
    capacity_kwh: float = Field(gt=0)
    round_trip_efficiency: float = Field(gt=0, le=1)  # fraction, e.g. 0.87
    soc_min_kwh: float = Field(ge=0)
    soc_max_kwh: float = Field(gt=0)
    soc_start_kwh: float = Field(ge=0)
    allow_grid_charging: bool = True

    @model_validator(mode="after")
    def check_soc_order(self):
        if not (self.soc_min_kwh <= self.soc_start_kwh <= self.soc_max_kwh):
            raise ValueError("SOC must satisfy min <= start <= max")
        if self.soc_max_kwh > self.capacity_kwh:
            raise ValueError("soc_max_kwh cannot exceed capacity_kwh")
        return self


class ProjectConfigIn(BaseModel):
    name: str = Field(min_length=1)
    poi_limit_kw: float = Field(gt=0)
    solar: SolarAssetIn
    battery: BatteryAssetIn | None = None  # a project may be solar-only


class SolarAssetOut(SolarAssetIn):
    model_config = ConfigDict(from_attributes=True)


class BatteryAssetOut(BaseModel):
    # Not subclassing BatteryAssetIn so ORM reads skip the input validator.
    model_config = ConfigDict(from_attributes=True)
    power_kw: float
    capacity_kwh: float
    round_trip_efficiency: float
    soc_min_kwh: float
    soc_max_kwh: float
    soc_start_kwh: float
    allow_grid_charging: bool


class ProjectConfigOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    name: str
    poi_limit_kw: float
    solar: SolarAssetOut
    battery: BatteryAssetOut | None
    created_at: datetime
    updated_at: datetime


class ScenarioRunIn(BaseModel):
    project_config_id: UUID
    sim_date: date
    node: str = DEFAULT_NODE


class ScenarioSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    project_config_id: UUID
    market: str
    node: str
    sim_date: date
    status: str
    day_ahead_revenue: float | None
    actual_settled_revenue: float | None
    price_capture_rate: float | None
    cycles_used: float | None
    created_at: datetime


class HourlyResultOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    hour: int
    da_lmp: float
    rt_lmp: float | None
    solar_gen_kw: float
    export_direct_kw: float
    charge_from_solar_kw: float
    charge_from_grid_kw: float
    discharge_kw: float
    curtail_kw: float
    soc_kwh: float
    day_ahead_revenue: float
    actual_revenue: float | None


class ScenarioDetailOut(ScenarioSummaryOut):
    project: ProjectConfigOut
    hourly: list[HourlyResultOut]
