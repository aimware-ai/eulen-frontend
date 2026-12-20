import { useDirection } from "@base-ui/react/direction-provider";
import { Drawer } from "@base-ui/react/drawer";
import { X } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { IconButton } from "../button";
import "./sheet.css";

/** The edge the sheet comes from. Logical: `start` is the left in English and the right in Arabic. */
export type SheetSide = "start" | "end";

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Once opening or closing has finished: its motion ended, and on closing the page released. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined;
  side: SheetSide;
  /** Names the sheet, and heads it unless `hideTitle`. */
  title: string;
  /** The title is still its name, read when it opens, but not drawn (the rail draws its own heading). */
  hideTitle?: boolean | undefined;
  /** The close button's name. Default "Close". */
  closeLabel?: string | undefined;
  /** Where focus lands when it opens. Default: the first control in it. */
  initialFocus?: RefObject<HTMLElement | null> | undefined;
  /** Where focus returns when it closes. Default: what opened it. */
  finalFocus?: RefObject<HTMLElement | null> | undefined;
  /** Default 20 rem, never more than 85% of the screen's width. */
  width?: string | undefined;
  children: ReactNode;
  className?: string | undefined;
}

/** A close the student made: Escape, the close button, the scrim or a swipe. */
function soundClose(open: boolean, details: { isCanceled: boolean; reason: string }): void {
  // A close the app asks for (a choice made inside it) is the choice's sound, not the sheet's.
  if (open || details.isCanceled || details.reason === "imperative-action") return;
  cue("close", { emphasis: "subtle" });
}

/**
 * A full-height surface from the inline start or end (components/Sheet.md): the rail and a source in
 * narrow space (20-chat.md §4.1). Built on Base UI Drawer, so focus moves in, stays inside and returns
 * on close; the page behind is inert. It closes on Escape, its close button, a press on the scrim, or a
 * swipe toward its edge, which is a shortcut beside the visible close (WCAG 2.5.7). It enters from its
 * edge on `motion.enter` and leaves faster on `motion.exit`; with reduced motion it fades. Opening
 * sounds `open`, closing `close`, both subtle.
 */
export function Sheet({
  open,
  onOpenChange,
  onOpenChangeComplete,
  side,
  title,
  hideTitle = false,
  closeLabel,
  initialFocus,
  finalFocus,
  width = "20rem",
  children,
  className,
}: SheetProps) {
  const intl = useIntl();
  const direction = useDirection();
  const reduced = useReducedMotion();
  // Swipes are physical: the start edge is on the left in a left-to-right page.
  const toStart = (side === "start") === (direction === "ltr");

  // It is opened by the screen's state (the rail's button, a source), which Base UI does not report:
  // the opening sounds here, once each time it opens.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current) cue("open", { emphasis: "subtle" });
    wasOpen.current = open;
  }, [open]);

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(next, details) => {
        onOpenChange(next);
        soundClose(next, details);
      }}
      onOpenChangeComplete={onOpenChangeComplete}
      swipeDirection={toStart ? "left" : "right"}
    >
      <Drawer.Portal>
        <Drawer.Backdrop
          className="eulen-sheet-backdrop"
          data-reduced-motion={reduced ? "" : undefined}
        />
        <Drawer.Viewport className="eulen-sheet-viewport" data-side={side}>
          <Drawer.Popup
            className={["eulen-sheet", className].filter(Boolean).join(" ")}
            data-side={side}
            data-reduced-motion={reduced ? "" : undefined}
            style={{ inlineSize: `min(${width}, 85vw)` }}
            initialFocus={initialFocus}
            finalFocus={finalFocus}
          >
            <div className="eulen-sheet-header" data-hidden-title={hideTitle ? "" : undefined}>
              <Drawer.Title
                className={hideTitle ? "eulen-visually-hidden" : "eulen-sheet-title"}
                dir="auto"
              >
                {title}
              </Drawer.Title>
              <Drawer.Close
                className="eulen-sheet-close"
                render={
                  <IconButton
                    variant="ghost"
                    size="sm"
                    label={closeLabel ?? intl.formatMessage({ id: "modal.close" })}
                    // The sheet's own `close` cue stands for this press (15-sound.md §5).
                    onClick={(event) => event.preventDefault()}
                  >
                    <X strokeWidth={2} />
                  </IconButton>
                }
              />
            </div>
            <div className="eulen-sheet-body">{children}</div>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
