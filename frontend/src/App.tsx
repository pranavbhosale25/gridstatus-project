import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import Projects from "./pages/Projects";
import EditProject from "./pages/EditProject";
import RunSimulation from "./pages/RunSimulation";
import Results from "./pages/Results";
import RunHistory from "./pages/RunHistory";

const NAV_ITEMS = [
  { label: "Projects", to: "/projects", activeOn: ["/projects"] },
  { label: "Run simulation", to: "/simulate", activeOn: ["/simulate", "/runs"] },
];

function Sidebar() {
  const location = useLocation();
  return (
    <nav
      style={{
        width: 232,
        flex: "0 0 232px",
        background: "#fff",
        borderRight: "1px solid #e6e8ec",
        padding: "20px 0",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div style={{ padding: "0 20px 22px", display: "flex", gap: 10, alignItems: "center" }}>
        <div
          style={{
            width: 26,
            height: 26,
            borderRadius: 6,
            background: "#635bff",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          D
        </div>
        <span style={{ fontSize: 14, fontWeight: 600, letterSpacing: "-0.01em" }}>Dispatch</span>
      </div>
      <div style={{ padding: "0 12px", display: "flex", flexDirection: "column", gap: 2 }}>
        {NAV_ITEMS.map((item) => {
          const active = item.activeOn.some((prefix) => location.pathname.startsWith(prefix));
          return (
            <NavLink
              key={item.to}
              to={item.to}
              aria-current={active ? "page" : undefined}
              style={{
                padding: "7px 10px",
                fontSize: 13,
                borderRadius: 5,
                textDecoration: "none",
                fontWeight: active ? 600 : 500,
                color: active ? "#4b45d6" : "#3c4257",
                background: active ? "#f1f0ff" : "transparent",
              }}
            >
              {item.label}
            </NavLink>
          );
        })}
      </div>
      <div
        style={{
          marginTop: "auto",
          padding: "16px 20px 0",
          margin: "0 12px",
          borderTop: "1px solid #eff0f3",
          fontSize: 11,
          color: "#8792a2",
          lineHeight: 1.5,
        }}
      >
        CAISO SP15 · day-ahead &amp; real-time LMP
      </div>
    </nav>
  );
}

function TopBar() {
  return (
    <header
      style={{
        height: 56,
        flex: "0 0 56px",
        background: "#fff",
        borderBottom: "1px solid #e6e8ec",
        padding: "0 28px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <div style={{ fontSize: 13 }} />
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ fontSize: 12, color: "#8792a2" }}>Local workspace</span>
        <div
          style={{
            width: 26,
            height: 26,
            borderRadius: "50%",
            background: "#eceef2",
            border: "1px solid #e0e3e9",
          }}
        />
      </div>
    </header>
  );
}

export default function App() {
  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#f6f7f9" }}>
      <Sidebar />
      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <TopBar />
        <main style={{ flex: 1, padding: 28, maxWidth: 1360 }}>
          <Routes>
            <Route path="/" element={<Projects />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/new" element={<EditProject />} />
            <Route path="/projects/:id/edit" element={<EditProject />} />
            <Route path="/projects/:id/runs" element={<RunHistory />} />
            <Route path="/simulate" element={<RunSimulation />} />
            <Route path="/runs/:runId" element={<Results />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
