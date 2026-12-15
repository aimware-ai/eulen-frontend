import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";

export interface RailAccountProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "type"
> {
  /** The account's picture: an `Avatar` (or `PersonAvatar`), `sm`. Decorative here: the name is beside it. */
  avatar: ReactNode;
  /** The account's name, as the student set it. */
  name: string;
  ref?: Ref<HTMLButtonElement>;
}

/**
 * The account at the rail's foot (components/Rail.md §Account): one capsule holding the avatar, then the
 * name, from the inline start, so it reads from the left in English and from the right in Arabic. It
 * is the account menu's trigger: it takes the props and ref a Base UI trigger gives it (`render`).
 * A long name is cut at one line; the whole of it stays the button's name.
 */
export function RailAccount({ avatar, name, className, ref, ...props }: RailAccountProps) {
  return (
    <button
      {...props}
      ref={ref}
      type="button"
      className={["eulen-rail-account-button", className].filter(Boolean).join(" ")}
    >
      <span className="eulen-rail-account-avatar" aria-hidden="true">
        {avatar}
      </span>
      <bdi className="eulen-rail-account-name" dir="auto">
        {name}
      </bdi>
    </button>
  );
}
