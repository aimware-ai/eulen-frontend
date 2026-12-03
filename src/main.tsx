import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { configureLogging } from "./lib/log/log";
import { applyReducedMotion } from "./lib/motion/reduced-motion";
import { createAppRouter } from "./router";

configureLogging({ production: import.meta.env.PROD });

const container = document.getElementById("root");
if (!container) {
  throw new Error("index.html must contain the #root element the app mounts into.");
}

// Before the first render, so nothing moves that the "Reduce motion" setting would hold still.
applyReducedMotion();

createRoot(container).render(
  <StrictMode>
    <RouterProvider router={createAppRouter()} />
  </StrictMode>,
);
