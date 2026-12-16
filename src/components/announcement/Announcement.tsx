import type { useRender } from "@base-ui/react/use-render";
import { X } from "lucide-react";
import {
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { cue, soundInput } from "../../lib/sound/sound";
import { Button, ButtonLink, IconButton } from "../button/Button";
import { Card, CardMedia, type CardVariant } from "../card/Card";
import "./announcement.css";

export const ANNOUNCEMENT_SIZES = ["sm", "md"] as const;

/** Padding of 0.75 and 1 rem: `sm` for a narrow sidebar, `md` for a page corner. */
export type AnnouncementSize = (typeof ANNOUNCEMENT_SIZES)[number];

/** The announcement's one action: a button that runs `onAction`, or a link. */
export type AnnouncementAction =
  | { label: string; onAction: (event: MouseEvent<HTMLButtonElement>) => void }
  | {
      label: string;
      href: string;
      /** Renders your router's link, for client-side navigation. */
      render?: useRender.RenderProp;
      onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
    };

export interface AnnouncementProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "title" | "children"
> {
  /** Names the announcement: it is a region labelled by these words. */
  title: ReactNode;
  /** One or two lines of supporting text. */
  description?: ReactNode;
  /** An icon in a disc before the text. Decorative: hidden from assistive technology. */
  icon?: ReactNode;
  /**
   * A picture or a drawing across the top, to the card's edges. Decorative unless it says otherwise
   * (`<img alt="">`); a video in it must not play by itself.
   */
  media?: ReactNode;
  /** The media box's aspect ratio, as CSS writes it. Default `16 / 9`. */
  mediaRatio?: string;
  action?: AnnouncementAction;
  /** Shows the close button. Default `true`. */
  dismissible?: boolean;
  /** The close button's name. Default "Close" ("إغلاق"). */
  dismissLabel?: string;
  /** Controlled: whether it shows. Pair with `onOpenChange`. */
  open?: boolean;
  /** Uncontrolled: whether it shows at first. Default `true`. */
  defaultOpen?: boolean;
  /** Called with `false` when the student closes it. Remembering that is the app's job. */
  onOpenChange?: (open: boolean) => void;
  /** Default `md`. */
  size?: AnnouncementSize;
  /** Default `filled`. */
  variant?: CardVariant;
  /** For a page corner: lifts the card above the page with the floating layers' shadow. */
  floating?: boolean;
  ref?: Ref<HTMLDivElement>;
}

function joinClasses(...classes: (string | false | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * Where focus goes when the student closes an announcement from inside it: the next control after it
 * in reading order, or the one before it, so the keyboard keeps its place.
 */
function focusTargetAfter(region: HTMLElement): HTMLElement | null {
  const candidates = [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) =>
      !region.contains(element) &&
      element.closest("[inert]") === null &&
      // Hidden controls cannot take focus; where the check is missing, every control counts.
      (typeof element.checkVisibility !== "function" || element.checkVisibility()),
  );
  const following = candidates.find(
    (element) => region.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  return (
    following ??
    candidates.findLast(
      (element) => region.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING,
    ) ??
    null
  );
}

/** Resolves once the transitions running in the element and its parts have ended or been cancelled. */
async function transitionsSettled(element: HTMLElement): Promise<void> {
  if (typeof element.getAnimations !== "function") return;
  // The new state's transitions are listed once its style is applied: WebKit lists them only after
  // the next frame, so this waits for one.
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await Promise.allSettled(
    element
      .getAnimations({ subtree: true })
      // A loop inside it (a spinner, a shimmer) never finishes, and is not what closes it.
      .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
      .map((animation) => animation.finished),
  );
}

/**
 * A compact card that stays until the student closes it: a release note or a tip in a sidebar footer
 * or a page corner, with an icon, words, one action and a close button. Closing fades it out and then
 * closes the space it held, so what sits below glides up; opening runs the other way. With reduced
 * motion it only fades, and the space closes at once.
 */
export function Announcement({
  title,
  description,
  icon,
  media,
  mediaRatio,
  action,
  dismissible = true,
  dismissLabel,
  open,
  defaultOpen = true,
  onOpenChange,
  size = "md",
  variant = "filled",
  floating,
  className,
  ref,
  ...props
}: AnnouncementProps) {
  const intl = useIntl();
  const titleId = useId();
  const region = useRef<HTMLDivElement | null>(null);
  const [uncontrolled, setUncontrolled] = useState(defaultOpen);
  const isOpen = open ?? uncontrolled;

  // Mounted while open and while closing; `entering` holds a card that is opening from nothing in its
  // closed drawing for one frame, so it has somewhere to open from.
  const [mounted, setMounted] = useState(isOpen);
  const [entering, setEntering] = useState(false);
  if (isOpen && !mounted) {
    setMounted(true);
    setEntering(true);
  }

  useEffect(() => {
    if (!entering) return undefined;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setEntering(false));
    });
    return () => cancelAnimationFrame(frame);
  }, [entering]);

  // Closed by the page rather than by its own button (the app learned it was closed elsewhere) while
  // focus was inside: focus takes the same next control the button would give it, before the card
  // turns inert and the browser drops focus to the page.
  useLayoutEffect(() => {
    const element = region.current;
    if (isOpen || !element?.contains(document.activeElement)) return;
    focusTargetAfter(element)?.focus();
  }, [isOpen]);

  useEffect(() => {
    const element = region.current;
    if (isOpen || !mounted || !element) return undefined;
    let current = true;
    void transitionsSettled(element).then(() => {
      if (current) setMounted(false);
    });
    return () => {
      current = false;
    };
  }, [isOpen, mounted]);

  if (!mounted) return null;

  const close = (event: MouseEvent<HTMLButtonElement>) => {
    // The close plays its own cue, not the button's tap.
    event.preventDefault();
    const element = region.current;
    if (element?.contains(document.activeElement)) focusTargetAfter(element)?.focus();
    cue("close", { input: soundInput(event), emphasis: "subtle" });
    if (open === undefined) setUncontrolled(false);
    onOpenChange?.(false);
  };

  // On the card's fill a secondary button would disappear, so the action takes an outline there.
  const actionVariant = variant === "filled" ? "outline" : "secondary";
  const shown = isOpen && !entering;

  return (
    <div
      {...props}
      ref={(element) => {
        region.current = element;
        if (typeof ref === "function") return ref(element);
        if (ref) ref.current = element;
        return undefined;
      }}
      // A titled notice the student can find again by its name (WAI-ARIA region); a page that shows
      // one while the student works passes `role="status"`, so it is announced.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role={props.role ?? "region"}
      aria-labelledby={titleId}
      inert={!isOpen}
      className={joinClasses("eulen-announcement", className)}
      data-state={shown ? "open" : "closed"}
      data-size={size}
      data-floating={floating ? "" : undefined}
      data-media={media === undefined ? undefined : ""}
      data-dismissible={dismissible ? "" : undefined}
    >
      <div className="eulen-announcement-clip">
        <Card variant={variant} size={size} className="eulen-announcement-card">
          {media === undefined ? null : (
            <CardMedia bleed {...(mediaRatio === undefined ? {} : { ratio: mediaRatio })}>
              {media}
            </CardMedia>
          )}
          <div className="eulen-announcement-body">
            {icon === undefined ? null : (
              <span className="eulen-announcement-icon" aria-hidden="true">
                {icon}
              </span>
            )}
            <div className="eulen-announcement-text">
              <p id={titleId} className="eulen-announcement-title" dir="auto">
                {title}
              </p>
              {description === undefined ? null : (
                <p className="eulen-announcement-description" dir="auto">
                  {description}
                </p>
              )}
            </div>
          </div>
          {action === undefined ? null : "href" in action ? (
            <ButtonLink
              variant={actionVariant}
              size="sm"
              fullWidth
              href={action.href}
              {...(action.render === undefined ? {} : { render: action.render })}
              {...(action.onClick === undefined ? {} : { onClick: action.onClick })}
            >
              {action.label}
            </ButtonLink>
          ) : (
            <Button variant={actionVariant} size="sm" fullWidth onClick={action.onAction}>
              {action.label}
            </Button>
          )}
          {dismissible ? (
            <IconButton
              // Over a picture a ghost button would vanish, so it takes a fill of its own there.
              variant={media === undefined ? "ghost" : "secondary"}
              size="xs"
              label={dismissLabel ?? intl.formatMessage({ id: "announcement.close" })}
              className="eulen-announcement-close"
              onClick={close}
            >
              <X strokeWidth={2.25} />
            </IconButton>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
