from dataclasses import dataclass
from datetime import date

from gridstatus import CAISO, Markets

# The gridstatus method/column names in the handoff §7 are stale for this
# version (0.36.0). Confirmed via a live smoke test: the real API is
# get_lmp(market=Markets.*) and BOTH day-ahead and real-time expose the price
# in a single "LMP" column (no "MW"/"PRC" split). See README.


def get_day_ahead_lmp(sim_date: date, node: str = "TH_SP15_GEN-APND") -> list[float]:
    df = CAISO().get_lmp(sim_date, market=Markets.DAY_AHEAD_HOURLY, locations=[node])
    df = df.sort_values("Interval Start")
    return df["LMP"].tolist()


def get_real_time_lmp(sim_date: date, node: str = "TH_SP15_GEN-APND") -> list[float]:
    # Real-time is 15-minute (RTPD); average to hourly for comparability with
    # the hourly day-ahead schedule. This smooths intra-hour volatility a real
    # asset would be exposed to -- a stated simplification (handoff §7, §13).
    df = CAISO().get_lmp(sim_date, market=Markets.REAL_TIME_15_MIN, locations=[node])
    hourly = df.groupby(df["Interval Start"].dt.hour)["LMP"].mean().sort_index()
    return hourly.tolist()


@dataclass
class SolarConfig:
    nameplate_kw: float
    dc_ac_ratio: float
    tracking_type: str
    latitude: float
    longitude: float


# Fixed clear-day DC capacity factors, hour 0-23. Bell-shaped, peaking at solar
# noon. Reused for every date -- this is the stub's whole point.
_DC_CAPACITY_FACTOR = [
    0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.05, 0.18, 0.44, 0.72, 0.92, 1.0,
    1.0, 0.95, 0.80, 0.60, 0.38, 0.16, 0.03, 0.0, 0.0, 0.0, 0.0, 0.0,
]


def get_solar_profile(sim_date: date, config: SolarConfig) -> list[float]:
    """STUB -- returns 24 hourly kW values from a fixed bell curve scaled to
    nameplate and clipped at the inverter AC rating (nameplate / dc_ac_ratio),
    which produces the midday clipping a DC-oversized array shows. Ignores
    sim_date, latitude/longitude, and tracking_type entirely for now.

    TODO: replace internals with a real irradiance API (e.g. NREL PVWatts/NSRDB)
    keyed on sim_date + latitude/longitude/tracking_type. Keep this signature
    stable so callers never change when the real implementation lands.
    """
    ac_limit_kw = config.nameplate_kw / config.dc_ac_ratio
    return [min(cf * config.nameplate_kw, ac_limit_kw) for cf in _DC_CAPACITY_FACTOR]
