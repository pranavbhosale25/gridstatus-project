import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import DispatchChart from "./DispatchChart";
import { HourlyResult } from "../api";

function makeHour(hour: number): HourlyResult {
  return {
    hour,
    da_lmp: 30,
    rt_lmp: 28,
    solar_gen_kw: 1000,
    export_direct_kw: 800,
    charge_from_solar_kw: 200,
    charge_from_grid_kw: 0,
    discharge_kw: 0,
    curtail_kw: 0,
    soc_kwh: 4000,
    day_ahead_revenue: 24,
    actual_revenue: 22.4,
  };
}

describe("DispatchChart", () => {
  it("renders without crashing given a full day of hourly data", () => {
    const hourly = Array.from({ length: 24 }, (_, h) => makeHour(h));
    const { container } = render(
      <DispatchChart hourly={hourly} poiLimitKw={4000} socMaxKwh={7600} />,
    );
    expect(container.querySelector("canvas") ?? container.firstChild).toBeTruthy();
  });
});
