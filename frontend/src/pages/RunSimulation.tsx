import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button, Select } from "@mantine/core";
import { DateInput } from "@mantine/dates";
import { api } from "../api";

export default function RunSimulation() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data: projects } = useQuery({
    queryKey: ["project-configs"],
    queryFn: api.listProjectConfigs,
  });

  const [projectId, setProjectId] = useState<string | null>(searchParams.get("project"));
  const [tradeDate, setTradeDate] = useState<Date | null>(new Date("2024-04-14"));
  const [error, setError] = useState<string | null>(null);

  const runMutation = useMutation({
    mutationFn: api.runScenario,
    onSuccess: (scenario) => navigate(`/runs/${scenario.id}`),
    onError: (err: Error) => setError(err.message),
  });

  function handleRun() {
    if (!projectId || !tradeDate) return;
    setError(null);
    runMutation.mutate({
      project_config_id: projectId,
      sim_date: tradeDate.toISOString().slice(0, 10),
    });
  }

  return (
    <div style={{ maxWidth: 560 }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.015em", margin: "0 0 4px" }}>
          Run simulation
        </h1>
        <p style={{ fontSize: 13, color: "#697386", margin: 0 }}>
          Dispatch a saved project against a historical CAISO day.
        </p>
      </div>

      <div
        style={{
          background: "#fff",
          border: "1px solid #e6e8ec",
          borderRadius: 8,
          boxShadow: "0 1px 2px rgba(26,31,54,0.04)",
          padding: 22,
        }}
      >
        <Select
          label="Project"
          mb={16}
          value={projectId}
          onChange={setProjectId}
          data={(projects ?? []).map((p) => ({ value: p.id, label: p.name }))}
        />
        <DateInput
          label="Trade date"
          mb={4}
          value={tradeDate}
          onChange={setTradeDate}
          maxDate={new Date(Date.now() - 24 * 60 * 60 * 1000)}
          minDate={new Date("2019-01-01")}
        />
        <p style={{ fontSize: 11, color: "#8792a2", marginTop: 6, marginBottom: 20 }}>
          Day-ahead and real-time LMPs available 2019-01-01 through yesterday.
        </p>

        <div
          style={{
            borderTop: "1px solid #eff0f3",
            paddingTop: 16,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            minHeight: 40,
          }}
        >
          <div style={{ fontSize: error ? 13 : 12, color: error ? "#a4234a" : "#8792a2" }}>
            {error
              ? error
              : runMutation.isPending
                ? "Fetching CAISO prices · optimizing dispatch…"
                : "24 hourly intervals · MILP dispatch"}
          </div>
          <Button onClick={handleRun} loading={runMutation.isPending} disabled={!projectId || !tradeDate}>
            {runMutation.isPending ? "Running…" : "Run simulation"}
          </Button>
        </div>
      </div>
    </div>
  );
}
