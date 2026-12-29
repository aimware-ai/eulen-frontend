import { createFileRoute, redirect } from "@tanstack/react-router";

/** The admin opens on accounts, the place staff come for most, keeping what a refused sign-in said. */
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/accounts", search: true, replace: true });
  },
});
