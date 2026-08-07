import { CSSProperties, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, NumberInput, Switch, TextInput } from "@mantine/core";
import { api, BatteryAsset, ProjectConfigIn, SolarAsset } from "../api";

const DEFAULT_SOLAR: SolarAsset = {
  nameplate_kw: 5000,
  dc_ac_ratio: 1.25,
  tracking_type: "single_axis",
  latitude: 34.9592,
  longitude: -117.4102,
};

const DEFAULT_BATTERY: BatteryAsset = {
  power_kw: 2000,
  capacity_kwh: 8000,
  round_trip_efficiency: 0.87,
  soc_min_kwh: 800,
  soc_max_kwh: 7600,
  soc_start_kwh: 1600,
  allow_grid_charging: true,
};

function cardStyle(): CSSProperties {
  return {
    background: "#fff",
    border: "1px solid #e6e8ec",
    borderRadius: 8,
    boxShadow: "0 1px 2px rgba(26,31,54,0.04)",
    marginBottom: 16,
  };
}

export default function EditProject() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isEditing = Boolean(id);

  const { data: existing } = useQuery({
    queryKey: ["project-configs", id],
    queryFn: () => api.getProjectConfig(id!),
    enabled: isEditing,
  });

  const [name, setName] = useState("Example Solar + Storage — SP15");
  const [poiLimitKw, setPoiLimitKw] = useState(4000);
  const [solar, setSolar] = useState<SolarAsset>(DEFAULT_SOLAR);
  const [hasBattery, setHasBattery] = useState(true);
  const [battery, setBattery] = useState<BatteryAsset>(DEFAULT_BATTERY);

  useEffect(() => {
    if (!existing) return;
    setName(existing.name);
    setPoiLimitKw(existing.poi_limit_kw);
    setSolar(existing.solar);
    setHasBattery(existing.battery !== null);
    if (existing.battery) setBattery(existing.battery);
  }, [existing]);

  const saveMutation = useMutation({
    mutationFn: (body: ProjectConfigIn) =>
      isEditing ? api.updateProjectConfig(id!, body) : api.createProjectConfig(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-configs"] });
      navigate("/projects");
    },
  });

  const inverterAcKw = solar.dc_ac_ratio > 0 ? Math.round(solar.nameplate_kw / solar.dc_ac_ratio) : 0;
  const installedKw = inverterAcKw + (hasBattery ? battery.power_kw : 0);
  const exportableKw = Math.min(installedKw, poiLimitKw);

  function handleSave() {
    saveMutation.mutate({
      name,
      poi_limit_kw: poiLimitKw,
      solar,
      battery: hasBattery ? battery : null,
    });
  }

  return (
    <div style={{ maxWidth: 820 }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.015em", margin: "0 0 4px" }}>
          {isEditing ? name : "New project"}
        </h1>
        <p style={{ fontSize: 13, color: "#697386", margin: 0 }}>
          Two physical assets, one interconnection point.
        </p>
      </div>

      <div style={{ ...cardStyle(), padding: "20px 22px" }}>
        <TextInput label="Project name" value={name} onChange={(e) => setName(e.currentTarget.value)} />
      </div>

      <div style={cardStyle()}>
        <div
          style={{
            padding: "14px 22px",
            borderBottom: "1px solid #eff0f3",
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <span style={{ fontSize: 14, fontWeight: 600 }}>Solar</span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 500,
              color: "#5b6478",
              background: "#f2f3f6",
              borderRadius: 10,
              padding: "2px 8px",
            }}
          >
            Generation asset
          </span>
        </div>
        <div
          style={{
            padding: "20px 22px",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "16px 20px",
          }}
        >
          <div>
            <NumberInput
              label="Nameplate capacity"
              suffix=" kW DC"
              value={solar.nameplate_kw}
              onChange={(v) => setSolar({ ...solar, nameplate_kw: Number(v) || 0 })}
            />
          </div>
          <div>
            <NumberInput
              label="DC/AC ratio"
              value={solar.dc_ac_ratio}
              step={0.05}
              onChange={(v) => setSolar({ ...solar, dc_ac_ratio: Number(v) || 0 })}
            />
            <p style={{ fontSize: 11, color: "#8792a2", marginTop: 5 }}>
              Inverter AC rating {inverterAcKw.toLocaleString()} kW — midday clipping expected.
            </p>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 6 }}>
              Tracking type
            </label>
            <div role="radiogroup" style={{ display: "flex", border: "1px solid #dfe3e9", borderRadius: 5, overflow: "hidden" }}>
              {(["fixed", "single_axis"] as const).map((t) => {
                const selected = solar.tracking_type === t;
                return (
                  <button
                    key={t}
                    role="radio"
                    aria-checked={selected}
                    type="button"
                    onClick={() => setSolar({ ...solar, tracking_type: t })}
                    style={{
                      flex: 1,
                      padding: "7px 10px",
                      fontSize: 12,
                      textAlign: "center",
                      border: "none",
                      cursor: "pointer",
                      fontWeight: selected ? 500 : 400,
                      color: selected ? "#fff" : "#697386",
                      background: selected ? "#635bff" : "#fff",
                    }}
                  >
                    {t === "fixed" ? "Fixed tilt" : "Single-axis"}
                  </button>
                );
              })}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <NumberInput
              label="Latitude"
              value={solar.latitude}
              onChange={(v) => setSolar({ ...solar, latitude: Number(v) || 0 })}
            />
            <NumberInput
              label="Longitude"
              value={solar.longitude}
              onChange={(v) => setSolar({ ...solar, longitude: Number(v) || 0 })}
            />
          </div>
        </div>
      </div>

      <div style={cardStyle()}>
        <div
          style={{
            padding: "14px 22px",
            borderBottom: "1px solid #eff0f3",
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <span style={{ fontSize: 14, fontWeight: 600 }}>Battery</span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 500,
              color: "#5b6478",
              background: "#f2f3f6",
              borderRadius: 10,
              padding: "2px 8px",
            }}
          >
            Storage asset
          </span>
          <Switch
            ml="auto"
            checked={hasBattery}
            onChange={(e) => setHasBattery(e.currentTarget.checked)}
            label="Include battery"
          />
        </div>
        {hasBattery && (
          <div
            style={{
              padding: "20px 22px",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "16px 20px",
            }}
          >
            <NumberInput
              label="Power rating"
              suffix=" kW"
              value={battery.power_kw}
              onChange={(v) => setBattery({ ...battery, power_kw: Number(v) || 0 })}
            />
            <NumberInput
              label="Energy capacity"
              suffix=" kWh"
              value={battery.capacity_kwh}
              onChange={(v) => setBattery({ ...battery, capacity_kwh: Number(v) || 0 })}
            />
            <NumberInput
              label="Round-trip efficiency"
              suffix=" %"
              value={Math.round(battery.round_trip_efficiency * 100)}
              onChange={(v) => setBattery({ ...battery, round_trip_efficiency: (Number(v) || 0) / 100 })}
            />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              {(
                [
                  ["Min", "soc_min_kwh"],
                  ["Max", "soc_max_kwh"],
                  ["Start", "soc_start_kwh"],
                ] as const
              ).map(([label, field]) => (
                <div key={field}>
                  <NumberInput
                    value={battery[field]}
                    onChange={(v) => setBattery({ ...battery, [field]: Number(v) || 0 })}
                  />
                  <p style={{ fontSize: 11, color: "#8792a2", textAlign: "center", marginTop: 4 }}>
                    {label}
                  </p>
                </div>
              ))}
            </div>
            <div
              style={{
                gridColumn: "1 / -1",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "12px 14px",
                border: "1px solid #eff0f3",
                background: "#fafbfc",
                borderRadius: 6,
              }}
            >
              <div>
                <div style={{ fontSize: 13, fontWeight: 500 }}>Allow charging from the grid</div>
                <div style={{ fontSize: 12, color: "#8792a2", marginTop: 2 }}>
                  {battery.allow_grid_charging
                    ? "On — the battery may also charge from the grid."
                    : "Off — the battery may only charge from on-site solar."}
                </div>
              </div>
              <Switch
                checked={battery.allow_grid_charging}
                onChange={(e) =>
                  setBattery({ ...battery, allow_grid_charging: e.currentTarget.checked })
                }
              />
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          background: "#f7f6ff",
          border: "1px solid #ddd9ff",
          borderRadius: 8,
          padding: "18px 22px",
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Point of interconnection</span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 500,
              color: "#4b45d6",
              background: "#ece9ff",
              borderRadius: 10,
              padding: "2px 8px",
            }}
          >
            Shared constraint
          </span>
        </div>
        <p style={{ fontSize: 12, color: "#5b6478", lineHeight: 1.6, maxWidth: 560, marginBottom: 14 }}>
          The combined limit on what this project can send to the grid at once. Solar export and
          battery discharge are scheduled against this number together, not separately.
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
          <NumberInput
            w={120}
            suffix=" kW"
            value={poiLimitKw}
            onChange={(v) => setPoiLimitKw(Number(v) || 0)}
          />
          <div style={{ fontSize: 12, color: "#5b6478", display: "flex", gap: 12, alignItems: "center" }}>
            <span>Solar AC {inverterAcKw.toLocaleString()} kW</span>
            <span style={{ color: "#b9b4e8" }}>+</span>
            <span>Battery {hasBattery ? battery.power_kw.toLocaleString() : 0} kW</span>
            <span style={{ color: "#b9b4e8" }}>=</span>
            <span style={{ fontWeight: 600, color: "#1a1f36" }}>{installedKw.toLocaleString()} kW installed</span>
            <span style={{ color: "#b9b4e8" }}>→</span>
            <span style={{ fontWeight: 600, color: "#4b45d6" }}>{exportableKw.toLocaleString()} kW exportable</span>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
        <Button variant="default" onClick={() => navigate("/projects")}>
          Cancel
        </Button>
        <Button onClick={handleSave} loading={saveMutation.isPending}>
          {isEditing ? "Save changes" : "Save project"}
        </Button>
      </div>
    </div>
  );
}
