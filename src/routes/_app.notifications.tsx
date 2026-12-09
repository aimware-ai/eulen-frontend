import { createFileRoute } from "@tanstack/react-router";
import { NotificationsScreen } from "../features/notifications/NotificationsScreen";

/** The student's notifications, newest first (27-notifications.md §3). */
export const Route = createFileRoute("/_app/notifications")({
  component: NotificationsScreen,
});
