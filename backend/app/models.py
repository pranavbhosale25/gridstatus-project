import uuid
from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Numeric,
    SmallInteger,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


class ProjectConfig(Base):
    __tablename__ = "project_configs"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String)
    poi_limit_kw: Mapped[float] = mapped_column(Numeric)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Composition model (handoff §5): assets live in their own tables, not
    # nullable columns here. Battery is optional -- a project can be solar-only.
    solar: Mapped["SolarAsset"] = relationship(
        back_populates="project", cascade="all, delete-orphan", uselist=False
    )
    battery: Mapped["BatteryAsset | None"] = relationship(
        back_populates="project", cascade="all, delete-orphan", uselist=False
    )
    scenarios: Mapped[list["Scenario"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )


class SolarAsset(Base):
    __tablename__ = "solar_assets"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    project_config_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("project_configs.id", ondelete="CASCADE"), unique=True
    )
    nameplate_kw: Mapped[float] = mapped_column(Numeric)
    dc_ac_ratio: Mapped[float] = mapped_column(Numeric)
    tracking_type: Mapped[str] = mapped_column(String)  # 'fixed' | 'single_axis'
    latitude: Mapped[float] = mapped_column(Numeric)
    longitude: Mapped[float] = mapped_column(Numeric)

    project: Mapped[ProjectConfig] = relationship(back_populates="solar")


class BatteryAsset(Base):
    __tablename__ = "battery_assets"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    project_config_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("project_configs.id", ondelete="CASCADE"), unique=True
    )
    power_kw: Mapped[float] = mapped_column(Numeric)
    capacity_kwh: Mapped[float] = mapped_column(Numeric)
    round_trip_efficiency: Mapped[float] = mapped_column(Numeric)
    soc_min_kwh: Mapped[float] = mapped_column(Numeric)
    soc_max_kwh: Mapped[float] = mapped_column(Numeric)
    soc_start_kwh: Mapped[float] = mapped_column(Numeric)
    allow_grid_charging: Mapped[bool] = mapped_column(Boolean)

    project: Mapped[ProjectConfig] = relationship(back_populates="battery")


class Scenario(Base):
    __tablename__ = "scenarios"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    project_config_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("project_configs.id", ondelete="CASCADE")
    )
    market: Mapped[str] = mapped_column(String)
    node: Mapped[str] = mapped_column(String)
    sim_date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String)  # 'complete' | 'failed'
    day_ahead_revenue: Mapped[float | None] = mapped_column(Numeric)
    actual_settled_revenue: Mapped[float | None] = mapped_column(Numeric)
    rt_perfect_foresight_revenue: Mapped[float | None] = mapped_column(Numeric)
    price_capture_rate: Mapped[float | None] = mapped_column(Numeric)
    cycles_used: Mapped[float | None] = mapped_column(Numeric)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    project: Mapped[ProjectConfig] = relationship(back_populates="scenarios")
    hourly: Mapped[list["ScenarioHourlyResult"]] = relationship(
        back_populates="scenario",
        cascade="all, delete-orphan",
        order_by="ScenarioHourlyResult.hour",
    )


class ScenarioHourlyResult(Base):
    __tablename__ = "scenario_hourly_results"

    # Composite PK (handoff §5): already unique, documents "one row per
    # scenario per hour", and is an efficient lookup path for chart rendering.
    scenario_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("scenarios.id", ondelete="CASCADE"), primary_key=True
    )
    hour: Mapped[int] = mapped_column(SmallInteger, primary_key=True)  # 0-23
    da_lmp: Mapped[float] = mapped_column(Numeric)
    rt_lmp: Mapped[float | None] = mapped_column(Numeric)
    solar_gen_kw: Mapped[float] = mapped_column(Numeric)
    export_direct_kw: Mapped[float] = mapped_column(Numeric)
    charge_from_solar_kw: Mapped[float] = mapped_column(Numeric)
    charge_from_grid_kw: Mapped[float] = mapped_column(Numeric)
    discharge_kw: Mapped[float] = mapped_column(Numeric)
    curtail_kw: Mapped[float] = mapped_column(Numeric)
    soc_kwh: Mapped[float] = mapped_column(Numeric)
    day_ahead_revenue: Mapped[float] = mapped_column(Numeric)
    actual_revenue: Mapped[float | None] = mapped_column(Numeric)

    scenario: Mapped[Scenario] = relationship(back_populates="hourly")
