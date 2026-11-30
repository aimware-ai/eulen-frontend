import { useDirection } from "@base-ui/react/direction-provider";
import { Toast } from "@base-ui/react/toast";
import { X } from "lucide-react";
import { useIntl } from "react-intl";
import { cue, soundInput } from "../../lib/sound/sound";
import { Button } from "../button/Button";
import { MorphText } from "./MorphText";
import { ReferenceId } from "./ReferenceId";
import { StatusBadge } from "./StatusBadge";
import { type ToastData, type ToastStatus, toastManager } from "./toast";
import "./toast.css";

const STATUSES: readonly ToastStatus[] = ["idle", "pending", "success", "failure"];

/** Reads Eulen's data off a Base UI toast, which types `data` loosely. */
function readData(data: unknown): ToastData {
  if (typeof data === "object" && data !== null && "status" in data) {
    const { status, referenceId } = data as { status: unknown; referenceId?: unknown };
    const known = STATUSES.find((candidate) => candidate === status);
    if (known) {
      return typeof referenceId === "string" ? { status: known, referenceId } : { status: known };
    }
  }
  return { status: "idle" };
}

type ToastObject = ReturnType<typeof Toast.useToastManager>["toasts"][number];

function ToastCard({ toast }: { toast: ToastObject }) {
  const intl = useIntl();
  const direction = useDirection();
  const { status, referenceId } = readData(toast.data);
  const title = typeof toast.title === "string" ? toast.title : "";
  const description = typeof toast.description === "string" ? toast.description : "";

  return (
    <Toast.Root
      toast={toast}
      className="eulen-toast"
      data-status={status}
      // Swipe goes toward inline-end or down (Toast.md §RTL).
      swipeDirection={direction === "rtl" ? ["left", "down"] : ["right", "down"]}
    >
      <Toast.Content className="eulen-toast-content">
        <StatusBadge status={status} />
        <div className="eulen-toast-body">
          <Toast.Title className="eulen-toast-title" dir="auto">
            <MorphText text={title} />
          </Toast.Title>
          {description ? (
            <Toast.Description className="eulen-toast-description" dir="auto">
              <MorphText text={description} />
            </Toast.Description>
          ) : null}
          {toast.actionProps ? (
            <Toast.Action
              render={<Button variant="outline" size="sm" className="eulen-toast-action" />}
            />
          ) : null}
          {referenceId ? <ReferenceId id={referenceId} /> : null}
        </div>
        <Toast.Close
          className="eulen-toast-close"
          aria-label={intl.formatMessage({ id: "toast.close" })}
          onClick={(event) => cue("close", { emphasis: "subtle", input: soundInput(event) })}
        >
          <X aria-hidden="true" />
        </Toast.Close>
      </Toast.Content>
    </Toast.Root>
  );
}

function ToastStack() {
  const intl = useIntl();
  const { toasts } = Toast.useToastManager();
  return (
    <Toast.Viewport
      className="eulen-toast-viewport"
      aria-label={intl.formatMessage({ id: "toast.region" })}
    >
      {toasts.map((item) => (
        <ToastCard key={item.id} toast={item} />
      ))}
    </Toast.Viewport>
  );
}

/** Mount once, inside the i18n provider. Shows every toast raised through `toast()`. */
export function Toaster() {
  return (
    <Toast.Provider toastManager={toastManager} limit={3}>
      <Toast.Portal>
        <ToastStack />
      </Toast.Portal>
    </Toast.Provider>
  );
}
