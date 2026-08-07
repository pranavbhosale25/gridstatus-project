import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MantineProvider, createTheme } from "@mantine/core";
import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";
import App from "./App";

const theme = createTheme({
  primaryColor: "indigo",
  colors: {
    indigo: [
      "#f1f0ff",
      "#e4e2ff",
      "#cfc9ff",
      "#b7b2ff",
      "#9d97ff",
      "#7f78f5",
      "#635bff",
      "#574fe6",
      "#4b45d6",
      "#3f39b8",
    ],
  },
  fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
  defaultRadius: "sm",
});

const queryClient = new QueryClient();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <MantineProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </MantineProvider>
  </React.StrictMode>,
);
