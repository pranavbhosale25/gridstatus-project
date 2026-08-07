import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@mantine/core";
import { api, ProjectConfig } from "../api";

function formatSolar(p: ProjectConfig) {
  return `${(p.solar.nameplate_kw / 1000).toFixed(1)} MW DC`;
}

function formatBattery(p: ProjectConfig) {
  if (!p.battery) return "—";
  return `${(p.battery.power_kw / 1000).toFixed(1)} MW / ${(p.battery.capacity_kwh / 1000).toFixed(1)} MWh`;
}

export default function Projects() {
  const navigate = useNavigate();
  const { data: projects, isLoading } = useQuery({
    queryKey: ["project-configs"],
    queryFn: api.listProjectConfigs,
  });

  if (isLoading) return null;

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          marginBottom: 20,
        }}
      >
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.015em", margin: "0 0 4px" }}>
            Projects
          </h1>
          <p style={{ fontSize: 13, color: "#697386", margin: 0 }}>
            Saved solar + storage configurations available for simulation.
          </p>
        </div>
        <Button onClick={() => navigate("/projects/new")}>New project</Button>
      </div>

      {!projects || projects.length === 0 ? (
        <EmptyState onCreate={() => navigate("/projects/new")} />
      ) : (
        <div
          style={{
            background: "#fff",
            border: "1px solid #e6e8ec",
            borderRadius: 8,
            boxShadow: "0 1px 2px rgba(26,31,54,0.04)",
            overflow: "hidden",
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: "#fafbfc" }}>
                {["Project", "Solar", "Battery", "POI limit", "Last run", ""].map((col) => (
                  <th
                    key={col}
                    style={{
                      padding: "10px 16px",
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: "0.04em",
                      textTransform: "uppercase",
                      color: "#8792a2",
                      borderBottom: "1px solid #e6e8ec",
                      textAlign: "left",
                    }}
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => (
                <tr key={p.id} style={{ borderBottom: "1px solid #f0f1f4" }}>
                  <td style={{ padding: "13px 16px" }}>
                    <div style={{ fontWeight: 500, color: "#1a1f36" }}>{p.name}</div>
                  </td>
                  <td
                    style={{
                      padding: "13px 16px",
                      color: "#3c4257",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {formatSolar(p)}
                  </td>
                  <td
                    style={{
                      padding: "13px 16px",
                      color: "#3c4257",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {formatBattery(p)}
                  </td>
                  <td
                    style={{
                      padding: "13px 16px",
                      color: "#3c4257",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {p.poi_limit_kw.toLocaleString()} kW
                  </td>
                  <td
                    style={{
                      padding: "13px 16px",
                      color: "#697386",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    —
                  </td>
                  <td style={{ padding: "13px 16px", textAlign: "right", whiteSpace: "nowrap" }}>
                    <Button
                      size="xs"
                      variant="default"
                      mr={6}
                      onClick={() => navigate(`/simulate?project=${p.id}`)}
                    >
                      Run
                    </Button>
                    <Button
                      size="xs"
                      variant="subtle"
                      onClick={() => navigate(`/projects/${p.id}/edit`)}
                    >
                      Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #e6e8ec",
        borderRadius: 8,
        boxShadow: "0 1px 2px rgba(26,31,54,0.04)",
        padding: "56px 24px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
      }}
    >
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 9,
          background: "#f2f1ff",
          border: "1px solid #e4e2ff",
          marginBottom: 16,
        }}
      />
      <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>No projects yet</div>
      <p style={{ fontSize: 13, color: "#697386", maxWidth: 380, lineHeight: 1.6, marginBottom: 18 }}>
        Define a solar array, a battery, and the interconnection limit they share. Then simulate
        any historical CAISO day against it.
      </p>
      <Button onClick={onCreate}>Create your first project</Button>
    </div>
  );
}
