import { createFileRoute } from "@tanstack/react-router";
import { Announcements } from "../announcements/Announcements";

export const Route = createFileRoute("/announcements")({ component: Announcements });
