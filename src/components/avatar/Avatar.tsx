import { User } from "lucide-react";
import {
  Children,
  createContext,
  type HTMLAttributes,
  isValidElement,
  type PointerEvent,
  type Ref,
  useContext,
} from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { initialsOf } from "./initials";
import "./avatar.css";

export const AVATAR_SIZES = ["xs", "sm", "md", "lg", "xl", "2xl"] as const;
export const AVATAR_SHAPES = ["circle", "square"] as const;

/** 24, 32, 40, 48, 64 and 96 px. */
export type AvatarSize = (typeof AVATAR_SIZES)[number];
/** Both shapes have continuous corners: a round soft squircle, or a square with 28% corners. */
export type AvatarShape = (typeof AVATAR_SHAPES)[number];

interface GroupDefaults {
  size: AvatarSize;
  shape: AvatarShape;
}

const GroupContext = createContext<GroupDefaults | undefined>(undefined);

export interface AvatarProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** The person or group. Gives the initials ("Lina Farah" → "LF") and, without `alt`, the name read. */
  name?: string;
  /** The name read by assistive technology. Defaults to `name`; with neither, the avatar is decorative. */
  alt?: string;
  /** Default `md`, or the group's size. */
  size?: AvatarSize;
  /** Default `circle`, or the group's shape. */
  shape?: AvatarShape;
  ref?: Ref<HTMLSpanElement>;
}

/**
 * A person or a group, shown by their initials. Pictures and presence wait on `eulen-backend`, which
 * holds neither yet (components/Avatar.md §Not yet supported).
 */
export function Avatar({ ref, name, alt, size, shape, className, ...props }: AvatarProps) {
  const intl = useIntl();
  const group = useContext(GroupContext);
  // An empty or blank name is no name: the avatar is then decorative rather than an unnamed image.
  const label = (alt ?? name)?.trim() || undefined;
  const initials = name === undefined ? "" : initialsOf(name, intl.locale);

  return (
    <span
      {...props}
      ref={ref}
      className={["eulen-avatar", className].filter(Boolean).join(" ")}
      data-size={size ?? group?.size ?? "md"}
      data-shape={shape ?? group?.shape ?? "circle"}
      {...(label === undefined
        ? { "aria-hidden": true }
        : // One image made of a surface and its initials, read as one name.
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          { role: "img", "aria-label": label })}
    >
      <span className="eulen-avatar-surface">
        <span className="eulen-avatar-fallback" aria-hidden="true">
          {initials === "" ? (
            <User className="eulen-avatar-person" strokeWidth={1.75} />
          ) : (
            <span dir="auto">{initials}</span>
          )}
        </span>
      </span>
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
 * rises, grows a little and comes to the front, and its neighbours rise less the further away they are,
 * so a partly covered avatar comes into view.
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
  const items = Children.toArray(children).filter(isValidElement);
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
        {shown}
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
