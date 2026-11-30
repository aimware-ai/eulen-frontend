import { createFileRoute, redirect } from "@tanstack/react-router";

/** The Toast preview moved into the design playground; links to its old address still arrive there. */
export const Route = createFileRoute("/preview/toast")({
  beforeLoad: () => {
    if (import.meta.env.VITE_DESIGN_PREVIEW === "true") {
      // TanStack Router's redirects are thrown by design.
      // oxlint-disable-next-line typescript/only-throw-error
      throw redirect({ to: "/preview", hash: "toast" });
    }
  },
  component: () => null,
});
