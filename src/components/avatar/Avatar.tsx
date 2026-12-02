import { User } from "lucide-react";
import {
  Children,
  cloneElement,
  type CSSProperties,
  createContext,
  type HTMLAttributes,
  type ImgHTMLAttributes,
  isValidElement,
  type PointerEvent,
  type ReactNode,
  type Ref,
  useContext,
  useEffect,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { initialsOf } from "./initials";
import "./avatar.css";

export const AVATAR_SIZES = ["xs", "sm", "md", "lg", "xl", "2xl"] as const;
export const AVATAR_SHAPES = ["circle", "square"] as const;
export const AVATAR_STATUSES = ["online", "away", "busy", "offline"] as const;

/** 24, 32, 40, 48, 64 and 96 px. */
export type AvatarSize = (typeof AVATAR_SIZES)[number];
/** Both shapes have continuous corners: a round soft squircle, or a square with 28% corners. */
export type AvatarShape = (typeof AVATAR_SHAPES)[number];
/** Drawn as a dot at the lower inline-end corner, in a ring of the surface; each has its own shape. */
export type AvatarStatus = (typeof AVATAR_STATUSES)[number];

interface GroupDefaults {
  size: AvatarSize;
  shape: AvatarShape;
}

const GroupContext = createContext<GroupDefaults | undefined>(undefined);

type ImageState = "loading" | "loaded" | "failed";

/**
 * The picture's load state, reset whenever the address changes. An image the browser already holds
 * may have finished before React listens, so a settled `<img>` is read as soon as it mounts.
 */
function useImageState(src: string | undefined) {
  const [state, setState] = useState<{ src: string | undefined; value: ImageState }>({
    src,
    value: "loading",
  });
  const value = state.src === src ? state.value : "loading";
  if (state.src !== src) setState({ src, value: "loading" });
  const settle = (next: ImageState) => setState({ src, value: next });
  const measure = (image: HTMLImageElement | null) => {
    if (!image?.complete || value !== "loading") return;
    settle(image.naturalWidth > 0 ? "loaded" : "failed");
  };
  return { value, settle, measure };
}

/** True once `delay` milliseconds have passed since `key` last changed (at once for no delay). */
function useElapsed(delay: number, key: unknown): boolean {
  const [elapsed, setElapsed] = useState<{ key: unknown; done: boolean }>({
    key,
    done: delay <= 0,
  });
  const done = elapsed.key === key ? elapsed.done : delay <= 0;
  if (elapsed.key !== key) setElapsed({ key, done: delay <= 0 });
  useEffect(() => {
    if (delay <= 0) return undefined;
    const timer = window.setTimeout(() => setElapsed({ key, done: true }), delay);
    return () => window.clearTimeout(timer);
  }, [delay, key]);
  return done;
}

export interface AvatarProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** The picture. Initials show while it loads, if it fails, or when there is none. */
  src?: string;
  /** The person or team. Gives the initials ("Lina Farah" → "LF") and, without `alt`, the name read. */
  name?: string;
  /** The name read by assistive technology. Defaults to `name`; with neither, the avatar is decorative. */
  alt?: string;
  /** Shown instead of the initials. With neither `name` nor `fallback`, a person icon shows. */
  fallback?: ReactNode;
  /** Default `md`, or the group's size. */
  size?: AvatarSize;
  /** Default `circle`, or the group's shape. */
  shape?: AvatarShape;
  /** Presence, drawn as a dot; its word joins the name ("Lina Farah, online"). */
  status?: AvatarStatus;
  /** Replaces the status word in the name. */
  statusLabel?: string;
  /** Milliseconds to wait before showing the fallback while the picture loads, so a fast one never flashes it. Default 0. */
  fallbackDelay?: number;
  /** Passed to the `<img>` (for example `loading="lazy"` or `referrerPolicy`). */
  imageProps?: Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt">;
  ref?: Ref<HTMLSpanElement>;
}

/** A person or a team, as a picture with initials behind it, and an optional presence dot. */
export function Avatar({
  ref,
  src,
  name,
  alt,
  fallback,
  size,
  shape,
  status,
  statusLabel,
  fallbackDelay = 0,
  imageProps,
  className,
  ...props
}: AvatarProps) {
  const intl = useIntl();
  const group = useContext(GroupContext);
  const { value: imageState, settle: settleImage, measure: measureImage } = useImageState(src);
  const delayOver = useElapsed(fallbackDelay, src);
  const resolvedSize = size ?? group?.size ?? "md";
  const resolvedShape = shape ?? group?.shape ?? "circle";

  const label = alt ?? name;
  const statusWord =
    status === undefined
      ? undefined
      : (statusLabel ?? intl.formatMessage({ id: `avatar.status.${status}` }));
  const accessibleName =
    label === undefined
      ? undefined
      : statusWord === undefined
        ? label
        : intl.formatMessage({ id: "avatar.withStatus" }, { name: label, status: statusWord });

  const showImage = src !== undefined && imageState !== "failed";
  // The initials stay under a loaded picture, so it fades in over them; while the picture loads they
  // wait out `fallbackDelay` first.
  const showFallback = !showImage || imageState !== "loading" || delayOver;
  const initials = name === undefined ? "" : initialsOf(name, intl.locale);

  return (
    <span
      {...props}
      ref={ref}
      className={["eulen-avatar", className].filter(Boolean).join(" ")}
      data-size={resolvedSize}
      data-shape={resolvedShape}
      data-status={status}
      data-image={showImage ? imageState : undefined}
      {...(accessibleName === undefined
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": accessibleName })}
    >
      <span className="eulen-avatar-surface">
        {showFallback ? (
          <span className="eulen-avatar-fallback" aria-hidden="true">
            {fallback ??
              (initials === "" ? (
                <User className="eulen-avatar-person" strokeWidth={1.75} />
              ) : (
                <span dir="auto">{initials}</span>
              ))}
          </span>
        ) : null}
        {showImage ? (
          <img
            {...imageProps}
            ref={measureImage}
            className="eulen-avatar-image"
            src={src}
            alt=""
            draggable={false}
            data-loaded={imageState === "loaded" ? "" : undefined}
            onLoad={(event) => {
              imageProps?.onLoad?.(event);
              settleImage("loaded");
            }}
            onError={(event) => {
              imageProps?.onError?.(event);
              settleImage("failed");
            }}
          />
        ) : null}
      </span>
      {status === undefined ? null : <span className="eulen-avatar-status" aria-hidden="true" />}
    </span>
  );
}

export interface AvatarGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** Names the group for assistive technology ("Study group", "Reviewers"). */
  "aria-label"?: string;
  /** Applied to every avatar that does not set its own. Default `md`. */
  size?: AvatarSize;
  /** Applied to every avatar that does not set its own. Default `circle`. */
  shape?: AvatarShape;
  /** Shows at most this many, then a +N count for the rest. Default: all. */
  max?: number;
  /** The name read for the +N count. Default "and N more", with the language's plural forms. */
  countLabel?: (hidden: number) => string;
  ref?: Ref<HTMLDivElement>;
}

/** How far the pointed avatar rises (px), and what share of that each step away keeps. */
const LIFT = -4;
const FALLOFF = 0.45;
const HOVER_SCALE = 1.05;

/** Lets every avatar in the group drop back to its place. */
function settleGroup(group: HTMLElement) {
  for (const item of group.children) {
    if (item instanceof HTMLElement) {
      item.style.removeProperty("--avatar-shift");
      item.style.removeProperty("--avatar-active-scale");
    }
  }
}

/**
 * Overlapping avatars with a +N count. Under a mouse, a wave runs through the group: the pointed avatar
 * rises and grows a little, its neighbours rise less the further away they are, so a face partly
 * covered by its neighbour comes into view.
 */
export function AvatarGroup({
  size = "md",
  shape = "circle",
  max,
  countLabel,
  className,
  children,
  onPointerMove,
  onPointerLeave,
  ...props
}: AvatarGroupProps) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  const items = Children.toArray(children).filter((child) =>
    isValidElement<{ style?: CSSProperties }>(child),
  );
  const shown = max === undefined ? items : items.slice(0, Math.max(0, max));
  const hidden = items.length - shown.length;

  const wave = (event: PointerEvent<HTMLDivElement>) => {
    const group = event.currentTarget;
    if (reduced || event.pointerType !== "mouse") {
      settleGroup(group);
      return;
    }
    const members = [...group.children].filter(
      (item): item is HTMLElement => item instanceof HTMLElement,
    );
    const pointed = members.findIndex(
      (item) => event.target instanceof Node && item.contains(event.target),
    );
    if (pointed === -1) return;
    for (const [index, item] of members.entries()) {
      const shift = LIFT * FALLOFF ** Math.abs(index - pointed);
      item.style.setProperty("--avatar-shift", `${shift.toFixed(3)}px`);
      item.style.setProperty("--avatar-active-scale", index === pointed ? `${HOVER_SCALE}` : "1");
    }
  };

  return (
    <GroupContext.Provider value={{ size, shape }}>
      <div
        // A set of people with a name, not a form's fieldset: the WAI-ARIA group role.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="group"
        {...props}
        className={["eulen-avatar-group", className].filter(Boolean).join(" ")}
        data-size={size}
        onPointerMove={(event) => {
          onPointerMove?.(event);
          wave(event);
        }}
        onPointerLeave={(event) => {
          onPointerLeave?.(event);
          settleGroup(event.currentTarget);
        }}
      >
        {/* Each avatar sits over the one after it, so the presence dot at its inline-end corner stays in
            view; the +N count tucks in behind the last. */}
        {shown.map((child, index) =>
          cloneElement(child, {
            style: { ...child.props.style, zIndex: shown.length - index },
          }),
        )}
        {hidden > 0 ? (
          <span
            className="eulen-avatar"
            data-count=""
            data-size={size}
            data-shape={shape}
            // One image made of a surface and a count, read as one name; an <img> cannot hold them.
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="img"
            aria-label={
              countLabel?.(hidden) ?? intl.formatMessage({ id: "avatar.more" }, { count: hidden })
            }
          >
            <span className="eulen-avatar-surface">
              <span className="eulen-avatar-fallback" aria-hidden="true">
                {intl.formatMessage({ id: "avatar.count" }, { count: hidden })}
              </span>
            </span>
          </span>
        ) : null}
      </div>
    </GroupContext.Provider>
  );
}
