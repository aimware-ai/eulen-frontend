import { Toast } from "@base-ui/react/toast";

/** From the shared state model (docs/design/12-design-system.md §2). Toasts have no `working` state (D8). */
export type ToastStatus = "idle" | "pending" | "success" | "failure";

export interface ToastAction {
  label: string;
  onAction: () => void;
}

/**
 * One toast. `title` and `description` are already-translated strings (from the message catalog or the
 * backend's own copy), so Base UI can announce urgent toasts from them.
 */
export interface ToastInput {
  /** A stable id for the same event on the same thing; showing it again updates that toast in place (D9). */
  id?: string;
  status?: ToastStatus;
  title: string;
  description?: string;
  /** At most one action. */
  action?: ToastAction;
  /** Failures only: the failing response's `X-Correlation-ID`, shown small and copyable (D9). */
  referenceId?: string;
}

export interface ToastData {
  status: ToastStatus;
  referenceId?: string;
}

/** Settled toasts close this long after they settle; pending and failure toasts never close on a timer. */
export const SETTLED_TIMEOUT_MS = 5000;

export const toastManager = Toast.createToastManager();

function toOptions(input: ToastInput) {
  const status = input.status ?? "idle";
  const data: ToastData = { status };
  if (status === "failure" && input.referenceId) data.referenceId = input.referenceId;
  return {
    title: input.title,
    // Updates replace every field, so a field the new state does not have is cleared, not kept.
    description: input.description,
    type: status,
    timeout: status === "pending" || status === "failure" ? 0 : SETTLED_TIMEOUT_MS,
    priority: status === "failure" ? ("high" as const) : ("low" as const),
    actionProps: input.action
      ? { children: input.action.label, onClick: input.action.onAction }
      : undefined,
    data,
  };
}

function normalize(input: string | ToastInput): ToastInput {
  return typeof input === "string" ? { title: input } : input;
}

function show(input: string | ToastInput): string {
  const toastInput = normalize(input);
  return toastManager.add({
    ...(toastInput.id ? { id: toastInput.id } : {}),
    ...toOptions(toastInput),
  });
}

interface PromiseMessages<Value> {
  pending: Omit<ToastInput, "status">;
  success: (value: Value) => Omit<ToastInput, "status" | "id">;
  failure: (error: unknown) => Omit<ToastInput, "status" | "id">;
}

/**
 * Eulen's toast API (docs/design/components/Toast.md §API). Callable from anywhere, inside React or not.
 */
export const toast = Object.assign(show, {
  /** A pending toast; it never closes on its own. */
  pending(input: string | Omit<ToastInput, "status">): string {
    return show({ ...normalize(input), status: "pending" });
  },
  /** Changes a toast in place: the only way to show an outcome for something already shown. */
  update(id: string, input: ToastInput): void {
    toastManager.update(id, toOptions(input));
  },
  /** Pending while the promise runs, then success or failure in place. */
  async promise<Value>(promise: Promise<Value>, messages: PromiseMessages<Value>): Promise<Value> {
    const id = toast.pending(messages.pending);
    try {
      const value = await promise;
      toast.update(id, { ...messages.success(value), status: "success" });
      return value;
    } catch (error) {
      toast.update(id, { ...messages.failure(error), status: "failure" });
      throw error;
    }
  },
  /** Closes one toast, or every toast when no id is given. */
  dismiss(id?: string): void {
    toastManager.close(id);
  },
});
