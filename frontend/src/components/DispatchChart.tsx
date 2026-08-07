import ReactECharts from "echarts-for-react";
import { HourlyResult } from "../api";

const HOUR_LABELS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`);

export default function DispatchChart({
  hourly,
  poiLimitKw,
  socMaxKwh,
}: {
  hourly: HourlyResult[];
  poiLimitKw: number;
  socMaxKwh: number;
}) {
  const hasRt = hourly.some((h) => h.rt_lmp !== null);

  const option = {
    animation: false,
    grid: [
      { left: 56, right: 56, top: 30, height: 130 },
      { left: 56, right: 56, top: 210, height: 130 },
      { left: 56, right: 56, top: 390, height: 70 },
    ],
    axisPointer: {
      link: [{ xAxisIndex: "all" }],
      label: { backgroundColor: "#697386" },
    },
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "cross" },
      confine: true,
    },
    legend: {
      top: 0,
      textStyle: { fontSize: 11, color: "#5b6478" },
      data: [
        "Day-ahead LMP",
        ...(hasRt ? ["Real-time LMP"] : []),
        "Solar exported",
        "Solar → battery",
        "Curtailed",
        "Battery discharge",
      ],
    },
    xAxis: [
      { type: "category", data: HOUR_LABELS, gridIndex: 0, axisLabel: { show: false }, axisTick: { show: false } },
      { type: "category", data: HOUR_LABELS, gridIndex: 1, axisLabel: { show: false }, axisTick: { show: false } },
      {
        type: "category",
        data: HOUR_LABELS,
        gridIndex: 2,
        axisLabel: { fontSize: 11, color: "#8792a2", interval: 2 },
        axisLine: { lineStyle: { color: "#dfe3e9" } },
      },
    ],
    yAxis: [
      {
        type: "value",
        gridIndex: 0,
        name: "$/MWh",
        nameTextStyle: { fontSize: 11, color: "#8792a2" },
        axisLabel: { fontSize: 11, color: "#8792a2" },
        splitLine: { lineStyle: { color: "#f0f1f4" } },
      },
      {
        type: "value",
        gridIndex: 1,
        name: "kW",
        nameTextStyle: { fontSize: 11, color: "#8792a2" },
        axisLabel: { fontSize: 11, color: "#8792a2" },
        splitLine: { lineStyle: { color: "#f0f1f4" } },
      },
      {
        type: "value",
        gridIndex: 2,
        name: "SOC %",
        min: 0,
        max: 100,
        nameTextStyle: { fontSize: 11, color: "#8792a2" },
        axisLabel: { fontSize: 11, color: "#8792a2" },
        splitLine: { lineStyle: { color: "#f0f1f4" } },
      },
    ],
    series: [
      {
        name: "Day-ahead LMP",
        type: "line",
        xAxisIndex: 0,
        yAxisIndex: 0,
        data: hourly.map((h) => h.da_lmp),
        color: "#635bff",
        lineStyle: { width: 2.25 },
        symbol: "none",
      },
      ...(hasRt
        ? [
            {
              name: "Real-time LMP",
              type: "line",
              xAxisIndex: 0,
              yAxisIndex: 0,
              data: hourly.map((h) => h.rt_lmp),
              color: "#697386",
              lineStyle: { width: 1.75, type: "dashed" },
              symbol: "none",
            },
          ]
        : []),
      {
        name: "Solar exported",
        type: "bar",
        stack: "dispatch",
        xAxisIndex: 1,
        yAxisIndex: 1,
        data: hourly.map((h) => h.export_direct_kw),
        color: "#635bff",
        barMaxWidth: 24,
      },
      {
        name: "Solar → battery",
        type: "bar",
        stack: "dispatch",
        xAxisIndex: 1,
        yAxisIndex: 1,
        data: hourly.map((h) => h.charge_from_solar_kw),
        color: "#b7b2ff",
        barMaxWidth: 24,
      },
      {
        name: "Curtailed",
        type: "bar",
        stack: "dispatch",
        xAxisIndex: 1,
        yAxisIndex: 1,
        data: hourly.map((h) => h.curtail_kw),
        color: "#e4e7ec",
        barMaxWidth: 24,
      },
      {
        name: "Battery discharge",
        type: "bar",
        stack: "dispatch",
        xAxisIndex: 1,
        yAxisIndex: 1,
        data: hourly.map((h) => h.discharge_kw),
        color: "#0f9b8e",
        barMaxWidth: 24,
      },
      {
        name: "POI export limit",
        type: "line",
        xAxisIndex: 1,
        yAxisIndex: 1,
        data: hourly.map(() => poiLimitKw),
        color: "#635bff",
        lineStyle: { width: 1, type: "dashed", opacity: 0.7 },
        symbol: "none",
        silent: true,
        tooltip: { show: false },
      },
      {
        name: "State of charge",
        type: "line",
        xAxisIndex: 2,
        yAxisIndex: 2,
        data: hourly.map((h) => (h.soc_kwh / socMaxKwh) * 100),
        color: "#5b6478",
        lineStyle: { width: 2 },
        areaStyle: { color: "#eef0f4" },
        symbol: "none",
      },
    ],
  };

  return <ReactECharts option={option} style={{ height: 500, width: "100%" }} />;
}
