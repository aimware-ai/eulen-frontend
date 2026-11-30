import { Check, Info, X } from "lucide-react";
import { Spinner } from "../spinner/Spinner";
import type { ToastStatus } from "./toast";

interface StatusBadgeProps {
  status: ToastStatus;
}

/**
 * The circle at inline-start: an icon by default, a spinner while pending, a drawn check or cross on
 * outcome. It is decorative: the title carries the state in words, and the glyph shape carries it
 * without color (forced colors, grayscale).
 */
export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span className="eulen-toast-badge" data-status={status} aria-hidden="true">
      {/* The key restarts the glyph's entrance whenever the status changes. */}
      <span className="eulen-toast-badge-glyph" key={status}>
        {status === "idle" ? <Info /> : null}
        {status === "pending" ? <Spinner /> : null}
        {status === "success" ? <Check /> : null}
        {status === "failure" ? <X /> : null}
      </span>
    </span>
  );
}
