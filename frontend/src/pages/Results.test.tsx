import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { MantineProvider } from "@mantine/core";
import { describe, expect, it, vi } from "vitest";
import Results from "./Results";
import { api, ScenarioDetail } from "../api";

const SAMPLE_SCENARIO: ScenarioDetail = {
  id: "scenario-1",
  project_config_id: "project-1",
  market: "CAISO",
  node: "TH_SP15_GEN-APND",
  sim_date: "2024-04-14",
  status: "complete",
  day_ahead_revenue: 14280,
  actual_settled_revenue: 13540,
  price_capture_rate: 1.18,
  cycles_used: 0.6,
  created_at: "2024-04-15T00:00:00Z",
  project: {
    id: "project-1",
    name: "Example Solar + Storage — SP15",
    poi_limit_kw: 4000,
    solar: {
      nameplate_kw: 5000,
      dc_ac_ratio: 1.25,
      tracking_type: "single_axis",
      latitude: 34.9592,
      longitude: -117.4102,
    },
    battery: {
      power_kw: 2000,
      capacity_kwh: 8000,
      round_trip_efficiency: 0.87,
      soc_min_kwh: 800,
      soc_max_kwh: 7600,
      soc_start_kwh: 1600,
      allow_grid_charging: false,
    },
    created_at: "2024-04-01T00:00:00Z",
    updated_at: "2024-04-01T00:00:00Z",
  },
  hourly: Array.from({ length: 24 }, (_, hour) => ({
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
  })),
};

describe("Results", () => {
  it("renders the day-ahead vs. settled revenue KPI card from sample data", async () => {
    vi.spyOn(api, "getScenario").mockResolvedValue(SAMPLE_SCENARIO);
    const queryClient = new QueryClient();

    render(
      <MantineProvider>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={["/runs/scenario-1"]}>
            <Routes>
              <Route path="/runs/:runId" element={<Results />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>,
    );

    expect(await screen.findByText("Example Solar + Storage — SP15")).toBeInTheDocument();
    expect(await screen.findByText("$14,280")).toBeInTheDocument();
    expect(await screen.findByText("$13,540")).toBeInTheDocument();
  });
});
