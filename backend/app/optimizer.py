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


def solve_dispatch(
    hourly_lmp: list[float], hourly_solar_kw: list[float], config: ProjectConfig
) -> dict:
    """Single 24-hour LP. Valid as one full-day solve (not a simplification)
    because day-ahead LMP is known in full before the operating day."""
    hours = range(len(hourly_lmp))
    prob = pulp.LpProblem("solar_battery_dispatch", pulp.LpMaximize)

    export_direct = pulp.LpVariable.dicts("export_direct", hours, lowBound=0)
    charge_from_solar = pulp.LpVariable.dicts("charge_from_solar", hours, lowBound=0)
    curtail = pulp.LpVariable.dicts("curtail", hours, lowBound=0)
    discharge = pulp.LpVariable.dicts("discharge", hours, lowBound=0)
    soc = pulp.LpVariable.dicts(
        "soc",
        hours,
        lowBound=config.battery.soc_min_kwh,
        upBound=config.battery.soc_max_kwh,
    )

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
        # Solar is fully allocated: exported, stored, or curtailed.
        prob += export_direct[h] + charge_from_solar[h] + curtail[h] == hourly_solar_kw[h]
        # Shared POI constraint -- the coupling mechanism. Solar export and
        # battery discharge compete for the same interconnection capacity.
        prob += export_direct[h] + discharge[h] <= config.poi_limit_kw
        total_charge = charge_from_solar[h] + charge_from_grid[h]
        prob += total_charge <= config.battery.power_max_kw
        prob += discharge[h] <= config.battery.power_max_kw
        # SOC dynamics with round-trip efficiency applied on charge and
        # discharge -- this is what makes simultaneous charge/discharge
        # unprofitable, so no explicit mutual-exclusion constraint is needed.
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
                "charge_from_grid": charge_from_grid[h].value()
                if config.battery.allow_grid_charging
                else 0,
                "curtail": curtail[h].value(),
                "discharge": discharge[h].value(),
                "soc": soc[h].value(),
                "revenue": hourly_lmp[h] * (export_direct[h].value() + discharge[h].value()),
            }
            for h in hours
        ],
        "total_revenue": pulp.value(prob.objective),
    }


def settle_against_real_time(
    hourly_schedule: list[dict], rt_lmp: list[float]
) -> dict:
    """Re-prices an already-solved day-ahead schedule against real-time LMP.
    Does not re-optimize -- the physical dispatch (export_direct, discharge
    per hour) is fixed; only the price used to value it changes. Mirrors the
    two-settlement true-up a real asset is subject to."""
    actual_revenue_by_hour = [
        rt_lmp[h] * (hour["export_direct"] + hour["discharge"])
        for h, hour in enumerate(hourly_schedule)
    ]
    return {
        "actual_revenue_by_hour": actual_revenue_by_hour,
        "actual_settled_revenue": sum(actual_revenue_by_hour),
    }
