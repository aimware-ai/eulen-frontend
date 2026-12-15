import { Toast } from "@base-ui/react/toast";
import type { Locale } from "../../lib/i18n/locales";
import { cue } from "../../lib/sound/sound";

/** From the shared state model (docs/design/12-design-system.md §2). Toasts have no `working` state (D8). */
export type ToastStatus = "idle" | "pending" | "success" | "failure";

/**
 * `auto` plays the cue for what the toast reports, at subtle emphasis (15-sound.md §4): `loading` when
 * work starts, `success` or `error` when it settles. `silent` is for a toast that repeats what a
 * control on screen already said with its own sound. Idle toasts confirm an action whose control
 * already sounded, so they add none.
 */
export type ToastSound = "auto" | "silent";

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
  /**
   * The language `description` is written in, when it may not be the interface's: the backend's own
   * message is in the account's language. The description then keeps that language and its direction,
   * isolated from the interface around it (CLAUDE.md §5). Without it, the description reads as the
   * interface's language, with its direction resolved from its own text.
   */
  descriptionLanguage?: Locale;
  /** At most one action. */
  action?: ToastAction;
  /** Failures only: the failing response's `X-Correlation-ID`, shown small and copyable (D9). */
  referenceId?: string;
  /** Defaults to `auto`. */
  sound?: ToastSound;
}

export interface ToastData {
  status: ToastStatus;
  referenceId?: string;
  descriptionLanguage?: Locale;
}

/** Settled toasts close this long after they settle; pending and failure toasts never close on a timer. */
export const SETTLED_TIMEOUT_MS = 5000;

type ToastManager = ReturnType<typeof Toast.createToastManager>;

/**
 * Base UI's manager hands each change only to the toasters already listening, and drops it when none is.
 * The app draws its toaster in a chunk that loads after the first paint (`routes/__root.tsx`), so a toast
 * raised before then would vanish unseen. This manager holds every change until a toaster listens, then
 * hands them over in order; from then on, it passes them straight through.
 */
function heldUntilShown(manager: ToastManager): ToastManager {
  let listening = 0;
  let held: (() => void)[] = [];
  const whenShown = (change: () => void) => {
    if (listening > 0) change();
    else held.push(change);
  };
  return {
    " subscribe": (listener) => {
      const stop = manager[" subscribe"](listener);
      listening += 1;
      const waiting = held;
      held = [];
      for (const change of waiting) change();
      return () => {
        stop();
        listening -= 1;
      };
    },
    add: (options) => {
      const id = options.id ?? crypto.randomUUID();
      whenShown(() => manager.add({ ...options, id }));
      return id;
    },
    close: (id) => whenShown(() => manager.close(id)),
    update: (id, updates) => whenShown(() => manager.update(id, updates)),
    // Eulen's API never calls this (`toast.promise` below updates in place); it passes straight through.
    promise: manager.promise,
  };
}

export const toastManager = heldUntilShown(Toast.createToastManager());

/**
 * The last status each open toast sounded for. A toast sounds when it reaches a new outcome, never
 * twice for the same one: not on re-render, not when the same failure is shown again, and not when a
 * second toaster mounts, because the decision is made here rather than while rendering (Toast.md §Sound).
 */
const soundedStatus = new Map<string, ToastStatus>();

/**
 * Toasts that are on screen and not closing. Base UI ignores an update to a toast that is gone or
 * closing, so an outcome for one of those must not sound either: a sound always goes with a visible
 * state (15-sound.md §6).
 */
const openToasts = new Set<string>();

/** The toast started closing (or was removed): it can no longer sound, and its memory is cleared. */
function forget(id: string): void {
  openToasts.delete(id);
  soundedStatus.delete(id);
}

function soundFor(id: string, status: ToastStatus, sound: ToastSound): void {
  if (!openToasts.has(id)) return;
  const previous = soundedStatus.get(id);
  soundedStatus.set(id, status);
  if (sound === "silent" || previous === status) return;
  const cueFor = { idle: null, pending: "loading", success: "success", failure: "error" } as const;
  const name = cueFor[status];
  if (name) cue(name, { emphasis: "subtle" });
}

function toOptions(id: string, input: ToastInput) {
  const status = input.status ?? "idle";
  const data: ToastData = { status };
  if (status === "failure" && input.referenceId) data.referenceId = input.referenceId;
  if (input.description && input.descriptionLanguage) {
    data.descriptionLanguage = input.descriptionLanguage;
  }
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
    onClose: () => forget(id),
    onRemove: () => forget(id),
    data,
  };
}

function normalize(input: string | ToastInput): ToastInput {
  return typeof input === "string" ? { title: input } : input;
}

function show(input: string | ToastInput): string {
  const toastInput = normalize(input);
  const id = toastInput.id ?? crypto.randomUUID();
  // A toast still open under this id changes in place (D9: a repeat updates the existing toast; an
  // action's outcome replaces the state that offered it), rather than leaning on how the primitive
  // treats a second add of one id.
  if (openToasts.has(id)) toastManager.update(id, toOptions(id, toastInput));
  else toastManager.add({ id, ...toOptions(id, toastInput) });
  openToasts.add(id);
  soundFor(id, toastInput.status ?? "idle", toastInput.sound ?? "auto");
  return id;
}

interface PromiseMessages<Value> {
  /** The pending toast. Its `sound` applies to the outcome as well. */
  pending: Omit<ToastInput, "status">;
  success: (value: Value) => Omit<ToastInput, "status" | "id" | "sound">;
  failure: (error: unknown) => Omit<ToastInput, "status" | "id" | "sound">;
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
    toastManager.update(id, toOptions(id, input));
    soundFor(id, input.status ?? "idle", input.sound ?? "auto");
  },
  /** Pending while the promise runs, then success or failure in place. */
  async promise<Value>(promise: Promise<Value>, messages: PromiseMessages<Value>): Promise<Value> {
    const id = toast.pending(messages.pending);
    const sound = messages.pending.sound ?? "auto";
    try {
      const value = await promise;
      toast.update(id, { ...messages.success(value), status: "success", sound });
      return value;
    } catch (error) {
      toast.update(id, { ...messages.failure(error), status: "failure", sound });
      throw error;
    }
  },
  /** Closes one toast, or every toast when no id is given. */
  dismiss(id?: string): void {
    toastManager.close(id);
  },
});
