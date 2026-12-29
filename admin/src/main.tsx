import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { I18nProvider } from "../../src/lib/i18n/I18nProvider";
import { MESSAGES } from "../../src/lib/i18n/messages";
import { configureLogging } from "../../src/lib/log/log";
import { applyReducedMotion } from "../../src/lib/motion/reduced-motion";
import { SoundProvider } from "../../src/lib/sound/sound";
import { ADMIN_MESSAGES } from "./lib/messages";
import { createQueryClient } from "./lib/queries";
import { createAdminRouter } from "./router";
import "../../src/styles/fonts.css";
import "../../src/styles/tokens.css";
import "../../src/styles/scroll.css";
import "../../src/styles/text-direction.css";
import "../../src/styles/visually-hidden.css";

// The admin reports nothing outside: what staff see on it is people's accounts.
configureLogging({ production: import.meta.env.PROD });
applyReducedMotion();

/*
 * The shared components say their own few words ("Close", "Next month") from the app's catalog, so the
 * admin's words are laid over the whole of it: no shared part can then be missing its words here, now or
 * when one gains some. Staff read the admin in English (docs/design/56-admin.md §8).
 */
const messages = { ...MESSAGES.en, ...ADMIN_MESSAGES };

const container = document.getElementById("root");
if (!container) throw new Error("index.html must contain the #root element the admin mounts into.");

createRoot(container).render(
  <StrictMode>
    <I18nProvider locale="en" messages={messages}>
      <SoundProvider>
        <QueryClientProvider client={createQueryClient()}>
          <RouterProvider router={createAdminRouter()} />
        </QueryClientProvider>
      </SoundProvider>
    </I18nProvider>
  </StrictMode>,
);
