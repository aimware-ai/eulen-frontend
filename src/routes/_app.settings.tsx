import { createFileRoute } from "@tanstack/react-router";
import { SettingsScreen } from "../features/shell/SettingsScreen";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsScreen,
});
