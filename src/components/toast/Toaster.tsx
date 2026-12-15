import { useDirection } from "@base-ui/react/direction-provider";
import { Toast } from "@base-ui/react/toast";
import { X } from "lucide-react";
import { useIntl } from "react-intl";
import { LOCALES, type Locale } from "../../lib/i18n/locales";
import { cue, soundInput } from "../../lib/sound/sound";
import { Button } from "../button/Button";
import { MorphText } from "../morph-text";
import { ReferenceId } from "../reference-id";
import { StatusBadge } from "./StatusBadge";
import { type ToastData, type ToastStatus, toastManager } from "./toast";
import "./toast.css";

const STATUSES: readonly ToastStatus[] = ["idle", "pending", "success", "failure"];
const LANGUAGES: readonly Locale[] = ["en", "ar"];

/** Reads Eulen's data off a Base UI toast, which types `data` loosely. */
function readData(data: unknown): ToastData {
  if (typeof data === "object" && data !== null && "status" in data) {
    const { status, referenceId, descriptionLanguage } = data as {
      status: unknown;
      referenceId?: unknown;
      descriptionLanguage?: unknown;
    };
    const known = STATUSES.find((candidate) => candidate === status);
    if (known) {
      const language = LANGUAGES.find((candidate) => candidate === descriptionLanguage);
      return {
        status: known,
        ...(typeof referenceId === "string" ? { referenceId } : {}),
        ...(language ? { descriptionLanguage: language } : {}),
      };
    }
  }
  return { status: "idle" };
}

type ToastObject = ReturnType<typeof Toast.useToastManager>["toasts"][number];

function ToastCard({ toast }: { toast: ToastObject }) {
  const intl = useIntl();
  const direction = useDirection();
  const { status, referenceId, descriptionLanguage } = readData(toast.data);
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
            {/* A pending toast answers the student's own action, so its title shimmers until the
                work settles (09-motion.md §2). */}
            <MorphText text={title} shimmer={status === "pending"} />
          </Toast.Title>
          {description ? (
            <Toast.Description
              className="eulen-toast-description"
              // Words in a stated language keep it and its direction, isolated (CLAUDE.md §5);
              // otherwise the direction comes from the text itself.
              {...(descriptionLanguage
                ? {
                    lang: LOCALES[descriptionLanguage].lang,
                    dir: LOCALES[descriptionLanguage].dir,
                  }
                : { dir: "auto" })}
            >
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
