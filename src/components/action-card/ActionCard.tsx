import { useRender } from "@base-ui/react/use-render";
import {
  type HTMLAttributes,
  type ImgHTMLAttributes,
  type MouseEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useRef,
} from "react";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue, soundInput } from "../../lib/sound/sound";
import { Dropdown, DropdownContent, DropdownTrigger } from "../dropdown/Dropdown";
import "./action-card.css";

export const ACTION_CARD_SIZES = ["sm", "md"] as const;

/** Tiles of 96 × 104 and 120 × 128 px at the default text size; both grow with the text. */
export type ActionCardSize = (typeof ACTION_CARD_SIZES)[number];

interface ActionCardLook {
  /**
   * What the tile above the label shows: an icon, an `ActionCardMedia` picture or video, or a small
   * drawing. Decorative: hidden from assistive technology, since the label names the card.
   */
  preview?: ReactNode;
  /** Default `md`. */
  size?: ActionCardSize;
  className?: string;
  ref?: Ref<HTMLElement>;
}

type Rest = Omit<HTMLAttributes<HTMLElement>, "onClick" | "children" | "className">;

/**
 * A card that runs one action (`onClick` alone), or a filter that turns on and off (`selected`), as a
 * native button. A filter reports `aria-pressed`, as a chip does.
 */
export interface ButtonActionCardProps extends ActionCardLook, Rest {
  /** The label, on one or two lines; it names the card. */
  children: ReactNode;
  selected?: boolean;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  href?: undefined;
  render?: undefined;
}

/** A card that leads to a page. `selected` marks the page the student is on (`aria-current`). */
export interface LinkActionCardProps extends ActionCardLook, Rest {
  children: ReactNode;
  href?: string;
  /** Renders your router's link, for client-side navigation. */
  render?: useRender.RenderProp;
  selected?: boolean;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  /** A disabled link keeps its role and drops its address and its tab stop. */
  disabled?: boolean;
}

export type ActionCardProps = ButtonActionCardProps | LinkActionCardProps;

/** Every member's props at once, for reading them before the mode is known. */
type ActionCardPropsUnion = ActionCardLook &
  Rest & {
    children: ReactNode;
    selected?: boolean | undefined;
    onClick?:
      | ((event: MouseEvent<HTMLButtonElement>) => void)
      | ((event: MouseEvent<HTMLAnchorElement>) => void)
      | undefined;
    href?: string | undefined;
    render?: useRender.RenderProp | undefined;
    disabled?: boolean | undefined;
  };

type Mode = "toggle" | "action" | "link";

function modeOf(props: ActionCardProps): Mode {
  if (props.href !== undefined || props.render !== undefined) return "link";
  if (props.selected !== undefined) return "toggle";
  return "action";
}

function joinClasses(...classes: (string | false | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

/** The data attributes action-card.css reads, shared by the card and the menu's trigger. */
function cardAttributes({
  size = "md",
  selected,
  disabled,
  reduced,
}: {
  size?: ActionCardSize | undefined;
  selected?: boolean | undefined;
  disabled?: boolean | undefined;
  reduced: boolean;
}) {
  return {
    "data-size": size,
    "data-selected": selected === true ? "" : undefined,
    "data-disabled": disabled === true ? "" : undefined,
    "data-reduced-motion": reduced ? "" : undefined,
  };
}

/** The tile and the label, shared by `ActionCard` and `ActionCardMenu`. */
function ActionCardBody({ preview, children }: { preview?: ReactNode; children: ReactNode }) {
  return (
    <>
      <span className="eulen-action-card-preview" aria-hidden="true">
        {preview}
      </span>
      <span className="eulen-action-card-label" dir="auto">
        {children}
      </span>
    </>
  );
}

const preventNavigation = (event: MouseEvent) => event.preventDefault();

/**
 * A small card that is one action: a preview tile above a label. With `href` (or `render`) a link,
 * with `selected` a filter that turns on and off, and otherwise a button that runs `onClick`.
 */
export function ActionCard(props: ActionCardProps) {
  const {
    ref,
    preview,
    size,
    className,
    children,
    selected,
    onClick,
    href,
    render,
    disabled,
    ...rest
  }: ActionCardPropsUnion = props;
  const reduced = useReducedMotion();
  const mode = modeOf(props);
  const isDisabled = disabled === true;

  let modeProps: Record<string, unknown>;
  switch (mode) {
    case "toggle":
    case "action":
      modeProps = {
        type: "button",
        disabled: isDisabled,
        "aria-pressed": mode === "toggle" ? selected === true : undefined,
        onClick: (event: MouseEvent<HTMLButtonElement & HTMLAnchorElement>) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          if (mode === "toggle") {
            // A filter turning on goes forward; turning off goes back (15-sound.md §4).
            cue("toggle", {
              input: soundInput(event),
              emphasis: "subtle",
              direction: selected === true ? "back" : "forward",
            });
          } else {
            cue("tap", { input: soundInput(event), emphasis: "subtle" });
          }
        },
      };
      break;
    case "link":
      modeProps = isDisabled
        ? { role: "link", "aria-disabled": true, tabIndex: -1, onClick: preventNavigation }
        : {
            href,
            "aria-current": selected === true ? "page" : undefined,
            onClick: (event: MouseEvent<HTMLButtonElement & HTMLAnchorElement>) => {
              onClick?.(event);
              if (!event.defaultPrevented) {
                cue("navigate", { input: soundInput(event), emphasis: "subtle" });
              }
            },
          };
      break;
    default: {
      const unreachable: never = mode;
      throw new Error(`Unknown action card mode: ${String(unreachable)}`);
    }
  }

  return useRender({
    defaultTagName: mode === "link" ? "a" : "button",
    render,
    ref,
    props: {
      ...rest,
      ...modeProps,
      ...cardAttributes({ size, selected, disabled: isDisabled, reduced }),
      className: joinClasses("eulen-action-card", className),
      children: <ActionCardBody preview={preview}>{children}</ActionCardBody>,
    },
  });
}

export interface ActionCardMenuProps {
  /** The card's label, which names the button that opens the menu. */
  label: ReactNode;
  /** Names the button when the label is not plain words. */
  "aria-label"?: string;
  /** The tile above the label: an icon or an `ActionCardMedia`. Decorative. */
  preview?: ReactNode;
  /** Default `md`. */
  size?: ActionCardSize;
  disabled?: boolean;
  /** Controlled open state, with `onOpenChange`. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The menu's width: a CSS length, a number of px, or `trigger` for the card's. Default 14rem. */
  menuWidth?: number | string;
  /** The menu's rows: `DropdownItem`, `DropdownRadioGroup`, `DropdownCheckboxItem` and the rest. */
  children: ReactNode;
  className?: string;
}

/**
 * An action card that opens a menu where it stands: the Dropdown's surface opens over the card, from
 * its start corner, and closing returns focus to it. The rows are the Dropdown's own.
 */
export function ActionCardMenu({
  label,
  "aria-label": ariaLabel,
  preview,
  size,
  disabled,
  open,
  defaultOpen,
  onOpenChange,
  menuWidth,
  children,
  className,
}: ActionCardMenuProps) {
  const reduced = useReducedMotion();
  return (
    <Dropdown
      {...(open === undefined ? {} : { open })}
      {...(defaultOpen === undefined ? {} : { defaultOpen })}
      onOpenChange={(next) => onOpenChange?.(next)}
    >
      <DropdownTrigger
        // The element only; the trigger fills it with the tile and the label, which name it.
        // oxlint-disable-next-line jsx-a11y/control-has-associated-label
        render={<button type="button" />}
        disabled={disabled === true}
        aria-label={ariaLabel}
        {...cardAttributes({ size, disabled, reduced })}
        className={joinClasses("eulen-action-card", className)}
      >
        <ActionCardBody preview={preview}>{label}</ActionCardBody>
      </DropdownTrigger>
      <DropdownContent
        side="bottom"
        align="start"
        // Over the card, not below it: the menu takes the card's place while it is open.
        sideOffset={({ anchor }) => -anchor.height}
        {...(menuWidth === undefined ? {} : { width: menuWidth })}
      >
        {children}
      </DropdownContent>
    </Dropdown>
  );
}

/** Videos stop moving by themselves after this long (WCAG 2.2.2, 09-motion.md §2). */
const VIDEO_LIMIT_SECONDS = 5;
const VIDEO_FILE = /\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/i;

export interface ActionCardMediaProps extends Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  "src" | "alt" | "children"
> {
  src: string;
  /** Default: `video` for mp4, webm, mov, m4v and ogv files, otherwise `image`. */
  type?: "image" | "video";
  /** A video's still, shown before it plays and while motion is reduced. */
  poster?: string;
  /** Default `""`: decorative, since the card's label names it. */
  alt?: string;
}

/**
 * A picture or a short video that fills the preview tile. A video is muted, plays once by itself for
 * at most 5 s, and holds still while motion is reduced.
 */
export function ActionCardMedia({
  src,
  type,
  poster,
  alt = "",
  className,
  ...props
}: ActionCardMediaProps) {
  const reduced = useReducedMotion();
  const video = useRef<HTMLVideoElement>(null);
  const isVideo = (type ?? (VIDEO_FILE.test(src) ? "video" : "image")) === "video";

  useEffect(() => {
    const node = video.current;
    if (!node) return;
    if (reduced) {
      node.pause();
      return;
    }
    // Browsers may refuse to play (data saving, a power setting); the still frame then stays.
    node.play()?.catch(() => undefined);
  }, [reduced]);

  if (isVideo) {
    return (
      <video
        ref={video}
        className={joinClasses("eulen-action-card-media", className)}
        src={src}
        poster={poster}
        autoPlay={!reduced}
        muted
        playsInline
        preload="metadata"
        aria-hidden="true"
        onTimeUpdate={(event) => {
          if (event.currentTarget.currentTime >= VIDEO_LIMIT_SECONDS) event.currentTarget.pause();
        }}
      />
    );
  }
  return (
    <img
      {...props}
      className={joinClasses("eulen-action-card-media", className)}
      src={src}
      alt={alt}
      draggable={false}
      loading="lazy"
      decoding="async"
    />
  );
}
