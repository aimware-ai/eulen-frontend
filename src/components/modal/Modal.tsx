import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import {
  createContext,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useId,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { useOverflow } from "../../lib/layout/overflow";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { Button, type ButtonSize, type ButtonVariant, IconButton } from "../button/Button";
import "./modal.css";

/**
 * Modal: a focused surface above the page (docs/design/components/Modal.md). Built on Base UI Dialog
 * (focus moved in and trapped, returned on close, Escape, a locked page that keeps its scrollbar's
 * room) and, for a destructive confirmation, Base UI AlertDialog. Eulen adds the surface, its sizes and
 * placements, the backdrop, the scrolling body with a fixed header and footer, motion and sound.
 */

export const MODAL_SIZES = ["sm", "md", "lg", "full"] as const;
export const MODAL_PLACEMENTS = ["center", "top", "bottom"] as const;
export const MODAL_BACKDROPS = ["dim", "blur", "none"] as const;

/** At most 24, 32 and 44 rem wide (345.6, 460.8 and 633.6 px at the default text size); `full` fills the screen. */
export type ModalSize = (typeof MODAL_SIZES)[number];
/**
 * `center`; `top`, for a task that grows downward (a search, a list that loads); `bottom`, the sheet:
 * on a narrow screen it spans the width and rests on the bottom edge, where a thumb reaches it.
 */
export type ModalPlacement = (typeof MODAL_PLACEMENTS)[number];
/** `dim` (the default) shades the page; `blur` also softens it; `none` leaves it as it is. */
export type ModalBackdrop = (typeof MODAL_BACKDROPS)[number];

function joinClasses(...classes: (string | false | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

function soundFor(open: boolean, details: { isCanceled: boolean; reason: string }): void {
  // `actions.close()` is the app's doing, not the student's, so it stays silent.
  if (details.isCanceled || details.reason === "imperative-action") return;
  cue(open ? "open" : "close");
}

// ---------- Root ----------

export type ModalProps = Omit<Dialog.Root.Props, "modal">;

/**
 * Owns the open state, controlled (`open`, `onOpenChange`) or not (`defaultOpen`). Always modal: the
 * page behind is inert and does not scroll. Escape, the close button and a press on the backdrop close
 * it (`disablePointerDismissal` keeps it open on a backdrop press, for a form with unsaved input).
 */
export function Modal({ onOpenChange, ...props }: ModalProps) {
  return (
    <Dialog.Root
      {...props}
      modal
      onOpenChange={(open, details) => {
        onOpenChange?.(open, details);
        soundFor(open, details);
      }}
    />
  );
}

// ---------- Trigger ----------

export interface ModalTriggerProps extends Omit<
  Dialog.Trigger.Props,
  "className" | "children" | "render"
> {
  /** Default `outline`. */
  variant?: ButtonVariant;
  /** Default `md`. */
  size?: ButtonSize;
  leadingIcon?: ReactNode;
  /** Renders your own trigger element instead of an Eulen button. */
  render?: Dialog.Trigger.Props["render"];
  className?: string;
  children: ReactNode;
}

/** The button that opens the modal: an Eulen button, or your own element through `render`. */
export function ModalTrigger({
  variant = "outline",
  size = "md",
  leadingIcon,
  render,
  className,
  children,
  ...props
}: ModalTriggerProps) {
  return (
    <Dialog.Trigger
      {...props}
      render={
        render ?? (
          <Button
            variant={variant}
            size={size}
            leadingIcon={leadingIcon}
            {...(className === undefined ? {} : { className })}
          />
        )
      }
    >
      {children}
    </Dialog.Trigger>
  );
}

// ---------- Content ----------

export interface ModalContentProps extends Omit<
  Dialog.Popup.Props,
  "className" | "render" | "style" | "children"
> {
  /** Default `md`. */
  size?: ModalSize;
  /** Default `center`. */
  placement?: ModalPlacement;
  /** Default `dim`. */
  backdrop?: ModalBackdrop;
  /**
   * The close button at the header's inline end. Default `true`; keep it unless the footer holds the
   * only way out (a confirmation's Cancel), so touch screen readers always find one.
   */
  showClose?: boolean;
  /** The close button's name. Default "Close" ("إغلاق"). */
  closeLabel?: string;
  className?: string;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

/** The surface, in a portal over its backdrop. Put a `ModalHeader`, a `ModalBody` and a `ModalFooter` inside. */
export function ModalContent({
  size = "md",
  placement = "center",
  backdrop = "dim",
  showClose = true,
  closeLabel,
  className,
  children,
  ...props
}: ModalContentProps) {
  const reduced = useReducedMotion();
  const titleId = useId();
  return (
    <Dialog.Portal>
      <Dialog.Backdrop
        className="eulen-modal-backdrop"
        data-backdrop={backdrop}
        data-reduced-motion={reduced ? "" : undefined}
      />
      <Dialog.Viewport className="eulen-modal-viewport" data-placement={placement} data-size={size}>
        <Dialog.Popup
          {...props}
          className={joinClasses("eulen-modal", className)}
          data-size={size}
          data-placement={placement}
          data-reduced-motion={reduced ? "" : undefined}
        >
          <TitleIdContext value={titleId}>
            <CloseContext value={showClose ? (closeLabel ?? true) : false}>{children}</CloseContext>
          </TitleIdContext>
        </Dialog.Popup>
      </Dialog.Viewport>
    </Dialog.Portal>
  );
}

/** Whether the header draws the close button, and its name when one was given. */
const CloseContext = createContext<string | boolean>(false);

/** The title's id, so a body that scrolls (and so takes a tab stop) is a region named by it. */
const TitleIdContext = createContext<string | undefined>(undefined);

/** The corner close button, from the button family: 2 rem drawn, a 44 px target. */
function CloseButton({ label }: { label: string | undefined }) {
  const intl = useIntl();
  return (
    <Dialog.Close
      className="eulen-modal-close"
      render={
        <IconButton
          variant="ghost"
          size="sm"
          label={label ?? intl.formatMessage({ id: "modal.close" })}
          // The dialog's own `close` cue stands for this press (15-sound.md §5).
          onClick={(event) => event.preventDefault()}
        >
          <X strokeWidth={2} />
        </IconButton>
      }
    />
  );
}

export interface ModalPartProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
}

/** The title and description, and the close button at the inline end. Stays put while the body scrolls. */
export function ModalHeader({ className, children, ...props }: ModalPartProps) {
  const close = use(CloseContext);
  return (
    <div {...props} className={joinClasses("eulen-modal-header", className)}>
      <div className="eulen-modal-heading">{children}</div>
      {close === false ? null : <CloseButton label={close === true ? undefined : close} />}
    </div>
  );
}

/** Names the modal. A level 2 heading. */
export function ModalTitle({
  className,
  ...props
}: Omit<Dialog.Title.Props, "className"> & { className?: string }) {
  const titleId = use(TitleIdContext);
  return (
    <Dialog.Title
      id={titleId}
      {...props}
      dir="auto"
      className={joinClasses("eulen-modal-title", className)}
    />
  );
}

/** Describes the modal: read after its title when it opens. */
export function ModalDescription({
  className,
  ...props
}: Omit<Dialog.Description.Props, "className"> & { className?: string }) {
  return (
    <Dialog.Description
      {...props}
      dir="auto"
      className={joinClasses("eulen-modal-description", className)}
    />
  );
}

/**
 * The content. When it is taller than the screen allows, it scrolls on its own between a fixed header
 * and footer, hairlines mark where content passes under them, and it takes a tab stop so the keyboard
 * can scroll it too.
 */
export function ModalBody({ className, ref, ...props }: ModalPartProps) {
  const own = useRef<HTMLDivElement>(null);
  const overflowing = useOverflow(own).block;
  const titleId = use(TitleIdContext);
  return (
    <div
      {...props}
      ref={(node) => {
        own.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must be reachable by keyboard (WCAG 2.1.1).
      tabIndex={overflowing ? 0 : undefined}
      // A stop the keyboard lands on is named: by the modal's title.
      role={overflowing ? "region" : undefined}
      aria-labelledby={overflowing ? titleId : undefined}
      data-overflow={overflowing ? "" : undefined}
      className={joinClasses("eulen-modal-body", className)}
    />
  );
}

/** The actions, at the inline end: the primary one last. They wrap and fill the width on a narrow screen. */
export function ModalFooter({ className, ...props }: ModalPartProps) {
  return <div {...props} className={joinClasses("eulen-modal-footer", className)} />;
}

export interface ModalCloseProps extends Omit<
  Dialog.Close.Props,
  "className" | "children" | "render"
> {
  /** Default `outline`. */
  variant?: ButtonVariant;
  children: ReactNode;
}

/** A button in the footer that closes the modal without acting ("Cancel", "Done"). */
export function ModalClose({ variant = "outline", children, ...props }: ModalCloseProps) {
  return (
    <Dialog.Close
      {...props}
      render={<Button variant={variant} onClick={(event) => event.preventDefault()} />}
    >
      {children}
    </Dialog.Close>
  );
}

// ---------- Confirmation ----------

export interface ConfirmModalProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The element that opens it, usually the destructive button itself. Leave out when controlled. */
  trigger?: ReactElement;
  /** The question, naming the thing ("Delete “Cell Biology”?"). */
  title: string;
  /** The consequence, plainly: what is lost and that it cannot be undone. */
  description: ReactNode;
  /** The exact action ("Delete set"), never "OK" or "Yes". */
  confirmLabel: string;
  /** Shown on the confirm button while `onConfirm`'s promise runs ("Deleting"). */
  pendingLabel?: string;
  /** Default "Cancel" ("إلغاء"). */
  cancelLabel?: string;
  /**
   * Runs the action. A promise keeps the modal open, with the button pending, until it settles: it
   * closes when it resolves and stays open when it rejects, so the caller can say what went wrong.
   */
  onConfirm: () => void | Promise<unknown>;
  /**
   * Where focus goes as it closes, when the element holds one: for a confirmed action that takes away
   * what opened the modal (a deleted row's menu). Empty, focus returns to what opened it.
   */
  finalFocus?: RefObject<HTMLElement | null>;
}

/**
 * A destructive confirmation on Base UI AlertDialog: for an action that deletes or cannot be undone, and
 * nothing else (CLAUDE.md §4.3; prefer undo). Focus starts on Cancel; a press outside does not close it.
 */
export function ConfirmModal({
  open,
  defaultOpen,
  onOpenChange,
  trigger,
  title,
  description,
  confirmLabel,
  pendingLabel,
  cancelLabel,
  onConfirm,
  finalFocus,
}: ConfirmModalProps) {
  const intl = useIntl();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState(false);
  const [ownOpen, setOwnOpen] = useState(defaultOpen ?? false);
  const isOpen = open ?? ownOpen;

  const setOpen = (next: boolean) => {
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  // Closing after a confirmation is the destructive act itself: `close`, strong (15-sound.md §4). It
  // closes through state, not through the dialog, so the dialog's own quieter `close` does not play.
  const closeConfirmed = () => {
    cue("close", { emphasis: "strong" });
    setOpen(false);
  };

  const confirm = () => {
    const result = onConfirm();
    if (!(result instanceof Promise)) {
      closeConfirmed();
      return;
    }
    setPending(true);
    result.then(
      () => {
        setPending(false);
        closeConfirmed();
      },
      () => setPending(false),
    );
  };

  return (
    <AlertDialog.Root
      open={isOpen}
      onOpenChange={(next, details) => {
        // While the action runs it cannot be called back, so the dialog stays until it settles.
        if (!next && pending) {
          details.cancel();
          return;
        }
        setOpen(next);
        soundFor(next, details);
      }}
    >
      {trigger ? <AlertDialog.Trigger render={trigger} /> : null}
      <ModalContent
        size="sm"
        showClose={false}
        initialFocus={cancelRef}
        {...(finalFocus === undefined ? {} : { finalFocus })}
      >
        <ModalHeader>
          <ModalTitle>{title}</ModalTitle>
          <ModalDescription>{description}</ModalDescription>
        </ModalHeader>
        <ModalFooter>
          <AlertDialog.Close
            disabled={pending}
            render={
              <Button
                ref={cancelRef}
                variant="outline"
                onClick={(event) => event.preventDefault()}
              />
            }
          >
            {cancelLabel ?? intl.formatMessage({ id: "modal.cancel" })}
          </AlertDialog.Close>
          <Button
            variant="destructive"
            loading={pending}
            {...(pendingLabel === undefined ? {} : { loadingLabel: pendingLabel })}
            onClick={(event) => {
              // The close that follows is this press's cue, not the button's tap.
              event.preventDefault();
              confirm();
            }}
          >
            {confirmLabel}
          </Button>
        </ModalFooter>
      </ModalContent>
    </AlertDialog.Root>
  );
}
