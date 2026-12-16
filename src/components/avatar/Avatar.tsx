import { User } from "lucide-react";
import {
  Children,
  createContext,
  type HTMLAttributes,
  isValidElement,
  type PointerEvent,
  type Ref,
  useContext,
  useState,
} from "react";
import { useIntl } from "react-intl";
import type { MessageId } from "../../lib/i18n/messages";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { initialsOf } from "./initials";
import "./avatar.css";
import { remToPx } from "../../lib/layout/scale";

export const AVATAR_SIZES = ["xs", "sm", "md", "lg", "xl", "2xl"] as const;
export const AVATAR_SHAPES = ["circle", "square"] as const;
export const PRESENCE_STATES = ["online", "away", "busy", "offline"] as const;

/** 1.5, 2, 2.5, 3, 4 and 6 rem. */
export type AvatarSize = (typeof AVATAR_SIZES)[number];
/** Both shapes have continuous corners: a round soft squircle, or a square with 28% corners. */
export type AvatarShape = (typeof AVATAR_SHAPES)[number];
/** What `eulen-backend` reports a person's presence as (its §16.6). */
export type PresenceState = (typeof PRESENCE_STATES)[number];

/** Each size in CSS pixels at the default text size: what a picture is fetched for. */
export const AVATAR_PIXELS: Record<AvatarSize, number> = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 48,
  xl: 64,
  "2xl": 96,
};

/** How each presence is read with the person's name. */
const PRESENCE_LABEL = {
  online: "avatar.presence.online",
  away: "avatar.presence.away",
  busy: "avatar.presence.busy",
  offline: "avatar.presence.offline",
} as const satisfies Record<PresenceState, MessageId>;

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
  /**
   * The person's picture: a `blob:`, `data:` or same-origin address (the content policy admits no
   * other). Shown over the initials once it has loaded; while it loads, or if it fails, the initials
   * stay, in the same box, so nothing moves.
   */
  src?: string;
  /**
   * The person's presence, shown by a mark at the avatar's lower inline-end corner whose shape as well
   * as its color tells the state, and read with the name. Not drawn in a group, where the next avatar
   * would cover it.
   */
  presence?: PresenceState;
  ref?: Ref<HTMLSpanElement>;
}

/**
 * A person or a group: their picture where they have one, their initials otherwise, and their presence
 * where it is given (components/Avatar.md).
 */
export function Avatar({
  ref,
  name,
  alt,
  size,
  shape,
  src,
  presence,
  className,
  ...props
}: AvatarProps) {
  const intl = useIntl();
  const group = useContext(GroupContext);
  // An empty or blank name is no name: the avatar is then decorative rather than an unnamed image.
  const person = (alt ?? name)?.trim() || undefined;
  const initials = name === undefined ? "" : initialsOf(name, intl.locale);
  // Presence is not drawn in a group, so it is not read there either: what is heard is what is shown.
  const shownPresence = group === undefined ? presence : undefined;
  const label =
    person === undefined || shownPresence === undefined
      ? person
      : intl.formatMessage({ id: PRESENCE_LABEL[shownPresence] }, { name: person });

  // The picture shows only once this very address has loaded, so a new address starts again from the
  // initials rather than inheriting the last one's state; one that fails leaves the initials.
  const [loaded, setLoaded] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const picture = src !== undefined && src !== "" && failed !== src ? src : undefined;
  const pictureShown = picture !== undefined && loaded === picture;

  return (
    <span
      {...props}
      ref={ref}
      className={["eulen-avatar", className].filter(Boolean).join(" ")}
      data-size={size ?? group?.size ?? "md"}
      data-shape={shape ?? group?.shape ?? "circle"}
      data-picture={pictureShown ? "shown" : undefined}
      {...(label === undefined
        ? { "aria-hidden": true }
        : // One image made of a surface, its picture or initials and its presence, read as one name.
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
        {picture === undefined ? null : (
          <img
            key={picture}
            className="eulen-avatar-picture"
            src={picture}
            // The avatar is the image and carries the name; the picture is how it is drawn.
            alt=""
            draggable={false}
            decoding="async"
            onLoad={() => setLoaded(picture)}
            onError={() => setFailed(picture)}
          />
        )}
      </span>
      {shownPresence === undefined ? null : (
        <span className="eulen-avatar-presence" data-presence={shownPresence} aria-hidden="true" />
      )}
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

/** How far the pointed avatar rises (rem), and what share of that each step away keeps. */
const LIFT_REM = -0.25;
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
      const shift = remToPx(LIFT_REM) * FALLOFF ** Math.abs(index - pointed);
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
