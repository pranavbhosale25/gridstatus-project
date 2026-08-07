const BASE_URL = "http://localhost:8000";

export interface SolarAsset {
  nameplate_kw: number;
  dc_ac_ratio: number;
  tracking_type: "fixed" | "single_axis";
  latitude: number;
  longitude: number;
}

export interface BatteryAsset {
  power_kw: number;
  capacity_kwh: number;
  round_trip_efficiency: number;
  soc_min_kwh: number;
  soc_max_kwh: number;
  soc_start_kwh: number;
  allow_grid_charging: boolean;
}

export interface ProjectConfigIn {
  name: string;
  poi_limit_kw: number;
  solar: SolarAsset;
  battery: BatteryAsset | null;
}

export interface ProjectConfig extends ProjectConfigIn {
  id: string;
  created_at: string;
  updated_at: string;
}

export interface ScenarioRunIn {
  project_config_id: string;
  sim_date: string; // YYYY-MM-DD
  node?: string;
}

export interface ScenarioSummary {
  id: string;
  project_config_id: string;
  market: string;
  node: string;
  sim_date: string;
  status: "complete" | "failed";
  day_ahead_revenue: number | null;
  actual_settled_revenue: number | null;
  price_capture_rate: number | null;
  cycles_used: number | null;
  created_at: string;
}

export interface HourlyResult {
  hour: number;
  da_lmp: number;
  rt_lmp: number | null;
  solar_gen_kw: number;
  export_direct_kw: number;
  charge_from_solar_kw: number;
  charge_from_grid_kw: number;
  discharge_kw: number;
  curtail_kw: number;
  soc_kwh: number;
  day_ahead_revenue: number;
  actual_revenue: number | null;
}

export interface ScenarioDetail extends ScenarioSummary {
  project: ProjectConfig;
  hourly: HourlyResult[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.detail ?? `Request failed: ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  listProjectConfigs: () => request<ProjectConfig[]>("/project-configs"),
  getProjectConfig: (id: string) => request<ProjectConfig>(`/project-configs/${id}`),
  createProjectConfig: (body: ProjectConfigIn) =>
    request<ProjectConfig>("/project-configs", { method: "POST", body: JSON.stringify(body) }),
  updateProjectConfig: (id: string, body: ProjectConfigIn) =>
    request<ProjectConfig>(`/project-configs/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteProjectConfig: (id: string) =>
    request<void>(`/project-configs/${id}`, { method: "DELETE" }),

  runScenario: (body: ScenarioRunIn) =>
    request<ScenarioDetail>("/scenarios", { method: "POST", body: JSON.stringify(body) }),
  listScenarios: (projectConfigId?: string) =>
    request<ScenarioSummary[]>(
      `/scenarios${projectConfigId ? `?project_config_id=${projectConfigId}` : ""}`,
    ),
  getScenario: (id: string) => request<ScenarioDetail>(`/scenarios/${id}`),
  deleteScenario: (id: string) => request<void>(`/scenarios/${id}`, { method: "DELETE" }),
};
