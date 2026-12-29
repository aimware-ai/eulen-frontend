import { createRootRoute } from "@tanstack/react-router";
import { ErrorScreen, NotFoundScreen } from "../../../src/features/shell/fallbacks";
import { Admin } from "../shell/Admin";

export const Route = createRootRoute({
  component: Admin,
  errorComponent: ErrorScreen,
  notFoundComponent: NotFoundScreen,
});
