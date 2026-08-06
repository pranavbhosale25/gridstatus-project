from app.optimizer import (
    BatteryConfig,
    ProjectConfig,
    settle_against_real_time,
    solve_dispatch,
)


def make_config(poi_limit_kw=4000.0, allow_grid_charging=True):
    return ProjectConfig(
        poi_limit_kw=poi_limit_kw,
        battery=BatteryConfig(
            power_max_kw=2000.0,
            energy_capacity_kwh=8000.0,
            round_trip_efficiency=0.87,
            soc_min_kwh=800.0,
            soc_max_kwh=7600.0,
            soc_start_kwh=1600.0,
            allow_grid_charging=allow_grid_charging,
        ),
    )


# A daytime solar bell curve so allocation and POI constraints are exercised.
SOLAR = [0, 0, 0, 0, 0, 0, 150, 900, 2200, 3600, 4000, 4000,
         4000, 3600, 2200, 3500, 2100, 800, 100, 0, 0, 0, 0, 0]
FLAT_PRICE = [30.0] * 24


def test_energy_conservation():
    result = solve_dispatch(FLAT_PRICE, SOLAR, make_config())
    for h in result["hourly"]:
        allocated = h["export_direct"] + h["charge_from_solar"] + h["curtail"]
        assert abs(allocated - SOLAR[h["hour"]]) < 1e-4


def test_poi_never_violated():
    result = solve_dispatch(FLAT_PRICE, SOLAR, make_config(poi_limit_kw=4000.0))
    for h in result["hourly"]:
        assert h["export_direct"] + h["discharge"] <= 4000.0 + 1e-4


def test_soc_within_bounds():
    result = solve_dispatch(FLAT_PRICE, SOLAR, make_config())
    for h in result["hourly"]:
        assert 800.0 - 1e-4 <= h["soc"] <= 7600.0 + 1e-4


def test_charge_low_discharge_high():
    # Cheap overnight, expensive evening. With grid charging allowed the
    # battery should fill from the grid in a cheap hour and empty in a dear one.
    prices = [10.0] * 24
    prices[19] = 200.0
    no_solar = [0.0] * 24
    result = solve_dispatch(prices, no_solar, make_config())
    hourly = {h["hour"]: h for h in result["hourly"]}
    assert result["status"] == "Optimal"
    assert hourly[19]["discharge"] > 1000.0
    charge_before_peak = sum(
        hourly[h]["charge_from_grid"] for h in range(19)
    )
    assert charge_before_peak > 1000.0


def test_no_grid_charging_stays_solar_only():
    result = solve_dispatch(FLAT_PRICE, SOLAR, make_config(allow_grid_charging=False))
    for h in result["hourly"]:
        assert h["charge_from_grid"] == 0


def test_settle_reprices_same_schedule():
    schedule = [
        {"export_direct": 1000.0, "discharge": 0.0},
        {"export_direct": 0.0, "discharge": 500.0},
    ]
    settled = settle_against_real_time(schedule, rt_lmp=[20.0, 40.0])
    assert settled["actual_revenue_by_hour"] == [20000.0, 20000.0]
    assert settled["actual_settled_revenue"] == 40000.0
