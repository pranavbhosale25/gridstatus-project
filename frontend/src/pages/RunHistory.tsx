import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@mantine/core";
import { api } from "../api";

function fmtUsd(n: number | null) {
  if (n === null) return "—";
  return n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export default function RunHistory() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data: project } = useQuery({
    queryKey: ["project-configs", id],
    queryFn: () => api.getProjectConfig(id!),
  });
  const { data: scenarios, isLoading } = useQuery({
    queryKey: ["scenarios", { project: id }],
    queryFn: () => api.listScenarios(id),
  });

  if (isLoading || !project) return null;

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
            Run history
          </h1>
          <p style={{ fontSize: 13, color: "#697386", margin: 0 }}>
            {project.name} · {scenarios?.length ?? 0} runs
          </p>
        </div>
        <Button onClick={() => navigate(`/simulate?project=${project.id}`)}>New run</Button>
      </div>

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
              {["Trade date", "Day-ahead", "Settled", "Δ", "Capture", "Cycles", "Status", ""].map(
                (col, i) => (
                  <th
                    key={col || i}
                    style={{
                      padding: "10px 16px",
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: "0.04em",
                      textTransform: "uppercase",
                      color: "#8792a2",
                      borderBottom: "1px solid #e6e8ec",
                      textAlign: i > 0 && i < 6 ? "right" : "left",
                    }}
                  >
                    {col}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {(scenarios ?? []).map((s, i) => {
              const hasSettlement = s.actual_settled_revenue !== null && s.day_ahead_revenue !== null;
              const delta = hasSettlement ? s.actual_settled_revenue! - s.day_ahead_revenue! : null;
              return (
                <tr
                  key={s.id}
                  style={{
                    borderBottom: "1px solid #f0f1f4",
                    background: i === 0 ? "#fbfaff" : undefined,
                  }}
                >
                  <td style={{ padding: "12px 16px", fontWeight: 500 }}>{s.sim_date}</td>
                  <td style={{ padding: "12px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                    {fmtUsd(s.day_ahead_revenue)}
                  </td>
                  <td style={{ padding: "12px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                    {fmtUsd(s.actual_settled_revenue)}
                  </td>
                  <td
                    style={{
                      padding: "12px 16px",
                      textAlign: "right",
                      fontWeight: 500,
                      fontVariantNumeric: "tabular-nums",
                      color: delta === null ? "#8792a2" : delta >= 0 ? "#197a4b" : "#a4234a",
                    }}
                  >
                    {delta === null ? "—" : `${delta >= 0 ? "+" : "−"}${fmtUsd(Math.abs(delta))}`}
                  </td>
                  <td style={{ padding: "12px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                    {s.price_capture_rate !== null ? `${(s.price_capture_rate * 100).toFixed(0)}%` : "—"}
                  </td>
                  <td style={{ padding: "12px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                    {s.cycles_used !== null ? s.cycles_used.toFixed(1) : "—"}
                  </td>
                  <td style={{ padding: "12px 16px" }}>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 500,
                        borderRadius: 10,
                        padding: "3px 9px",
                        color: hasSettlement ? "#197a4b" : "#5b6478",
                        background: hasSettlement ? "#e6f5ec" : "#f2f3f6",
                      }}
                    >
                      {hasSettlement ? "Settled" : "Day-ahead only"}
                    </span>
                  </td>
                  <td style={{ padding: "12px 16px", textAlign: "right" }}>
                    <Button size="xs" variant="subtle" onClick={() => navigate(`/runs/${s.id}`)}>
                      View
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
