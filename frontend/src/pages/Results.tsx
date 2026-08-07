import { CSSProperties, ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@mantine/core";
import { api } from "../api";
import DispatchChart from "../components/DispatchChart";

function fmtUsd(n: number) {
  return n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export default function Results() {
  const { runId } = useParams();
  const navigate = useNavigate();
  const { data: scenario, isLoading } = useQuery({
    queryKey: ["scenarios", runId],
    queryFn: () => api.getScenario(runId!),
  });

  if (isLoading || !scenario) return null;

  const hasSettlement = scenario.actual_settled_revenue !== null;
  const dayAheadRevenue = scenario.day_ahead_revenue ?? 0;
  const settledRevenue = scenario.actual_settled_revenue;
  const delta = hasSettlement ? settledRevenue! - dayAheadRevenue : null;
  const deltaPct = hasSettlement && dayAheadRevenue !== 0 ? (delta! / dayAheadRevenue) * 100 : null;

  const worstHour = hasSettlement
    ? scenario.hourly.reduce(
        (worst, h) =>
          h.rt_lmp !== null && Math.abs(h.rt_lmp - h.da_lmp) > Math.abs(worst.rt_lmp! - worst.da_lmp)
            ? h
            : worst,
        scenario.hourly.find((h) => h.rt_lmp !== null) ?? scenario.hourly[0],
      )
    : null;

  const solarGeneratedKwh = scenario.hourly.reduce((sum, h) => sum + h.solar_gen_kw, 0);
  const exportedKwh = scenario.hourly.reduce((sum, h) => sum + h.export_direct_kw, 0);
  const storedKwh = scenario.hourly.reduce((sum, h) => sum + h.charge_from_solar_kw, 0);
  const curtailedKwh = scenario.hourly.reduce((sum, h) => sum + h.curtail_kw, 0);

  const project = scenario.project;

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 20,
          marginBottom: 18,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 5 }}>
            <h1 style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.015em", margin: 0 }}>
              {project.name}
            </h1>
            <span
              style={{
                fontSize: 11,
                fontWeight: 500,
                color: hasSettlement ? "#197a4b" : "#5b6478",
                background: hasSettlement ? "#e6f5ec" : "#f2f3f6",
                borderRadius: 10,
                padding: "3px 9px",
              }}
            >
              {hasSettlement ? "Settled" : "Day-ahead only"}
            </span>
          </div>
          <p style={{ fontSize: 13, color: "#697386", margin: 0, fontVariantNumeric: "tabular-nums" }}>
            {scenario.sim_date} · {(project.solar.nameplate_kw / 1000).toFixed(1)} MW DC solar
            {project.battery &&
              ` · ${(project.battery.power_kw / 1000).toFixed(1)} MW / ${(project.battery.capacity_kwh / 1000).toFixed(1)} MWh battery`}{" "}
            · {project.poi_limit_kw.toLocaleString()} kW POI
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Button size="xs" variant="default" onClick={() => navigate(`/projects/${project.id}/runs`)}>
            Run history
          </Button>
          <Button
            size="xs"
            variant="default"
            onClick={() => navigate(`/simulate?project=${project.id}`)}
          >
            Re-run
          </Button>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1.6fr 1fr 1fr",
          gap: 16,
          marginBottom: 16,
        }}
      >
        <div style={cardStyle()}>
          <Eyebrow>Day-ahead schedule vs. real-time settlement</Eyebrow>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 20, marginBottom: 14 }}>
            <KpiValue label="Day-ahead revenue" value={fmtUsd(dayAheadRevenue)} />
            {hasSettlement && (
              <>
                <span style={{ fontSize: 20, color: "#c5cbd6", paddingBottom: 3 }}>→</span>
                <KpiValue label="Actual settled" value={fmtUsd(settledRevenue!)} />
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: delta! >= 0 ? "#197a4b" : "#a4234a",
                    background: delta! >= 0 ? "#e6f5ec" : "#fdecef",
                    borderRadius: 10,
                    padding: "3px 9px",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {delta! >= 0 ? "+" : "−"}
                  {fmtUsd(Math.abs(delta!))} · {deltaPct! >= 0 ? "+" : "−"}
                  {Math.abs(deltaPct!).toFixed(1)}%
                </span>
              </>
            )}
          </div>
          {hasSettlement && worstHour && (
            <p style={{ fontSize: 11, color: "#8792a2", marginTop: 12, lineHeight: 1.5 }}>
              Real-time prices diverged most from day-ahead during hour ending{" "}
              {String(worstHour.hour).padStart(2, "0")}:00 (DA ${worstHour.da_lmp.toFixed(2)} vs. RT $
              {worstHour.rt_lmp!.toFixed(2)}).
            </p>
          )}
          {!hasSettlement && (
            <p style={{ fontSize: 11, color: "#8792a2", marginTop: 12, lineHeight: 1.5 }}>
              Real-time settlement data hasn't posted for this run yet.
            </p>
          )}
        </div>

        <div style={{ ...cardStyle(), display: "flex", flexDirection: "column" }}>
          <Eyebrow>Price capture rate</Eyebrow>
          <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1 }}>
            {scenario.price_capture_rate !== null
              ? `${(scenario.price_capture_rate * 100).toFixed(0)}%`
              : "—"}
          </div>
          <p style={{ fontSize: 11, color: "#8792a2", marginTop: "auto", paddingTop: 14 }}>
            Above 100% means energy was moved into higher-priced hours than the flat average.
          </p>
        </div>

        <div style={{ ...cardStyle(), display: "flex", flexDirection: "column" }}>
          <Eyebrow>Cycles used</Eyebrow>
          <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1 }}>
            {scenario.cycles_used !== null ? scenario.cycles_used.toFixed(2) : "—"}
          </div>
        </div>
      </div>

      <div style={cardStyle()}>
        <Eyebrow>Hourly price and dispatch</Eyebrow>
        <DispatchChart
          hourly={scenario.hourly}
          poiLimitKw={project.poi_limit_kw}
          socMaxKwh={project.battery?.soc_max_kwh ?? 1}
        />
        <div
          style={{
            borderTop: "1px solid #eff0f3",
            paddingTop: 14,
            display: "flex",
            gap: 28,
            flexWrap: "wrap",
            fontSize: 12,
            color: "#5b6478",
          }}
        >
          <FooterStat label="Solar generated" value={`${solarGeneratedKwh.toLocaleString()} kWh`} />
          <FooterStat label="Exported directly" value={`${exportedKwh.toLocaleString()} kWh`} />
          <FooterStat label="Stored" value={`${storedKwh.toLocaleString()} kWh`} />
          <FooterStat label="Curtailed" value={`${curtailedKwh.toLocaleString()} kWh`} />
        </div>
      </div>
    </div>
  );
}

function cardStyle(): CSSProperties {
  return {
    background: "#fff",
    border: "1px solid #e6e8ec",
    borderRadius: 8,
    boxShadow: "0 1px 2px rgba(26,31,54,0.04)",
    padding: "18px 20px",
  };
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        fontSize: 11,
        fontWeight: 600,
        letterSpacing: "0.04em",
        textTransform: "uppercase",
        color: "#8792a2",
        marginBottom: 14,
      }}
    >
      {children}
    </div>
  );
}

function KpiValue({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 12, color: "#697386" }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}>
        {value}
      </div>
    </div>
  );
}

function FooterStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span style={{ color: "#8792a2" }}>{label} </span>
      <span style={{ fontWeight: 600, color: "#1a1f36", fontVariantNumeric: "tabular-nums" }}>{value}</span>
    </div>
  );
}
