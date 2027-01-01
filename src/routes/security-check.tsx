import { createFileRoute } from "@tanstack/react-router";
import { SecurityCheckScreen } from "../features/auth/SecurityCheckScreen";

/** The security check the iOS app opens in a web view (docs/design/57-ios-security-check.md). */
export const Route = createFileRoute("/security-check")({
  component: SecurityCheckScreen,
});
