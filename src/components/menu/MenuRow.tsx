import type { ReactNode } from "react";

export interface MenuRowProps {
  /** An icon before the label, hidden from assistive technology. */
  icon?: ReactNode | undefined;
  /** A second, quieter line under the label. */
  description?: ReactNode | undefined;
  /** What sits at the inline end: a shortcut, a check, a submenu's chevron. */
  end?: ReactNode | undefined;
  children: ReactNode;
}

/** The inside of a menu row: icon, label (and description), and the inline end. */
export function MenuRow({ icon, description, end, children }: MenuRowProps) {
  return (
    <>
      {icon ? (
        <span className="eulen-menu-item-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {description ? (
        <span className="eulen-menu-item-label eulen-menu-item-text">
          <span dir="auto">{children}</span>
          <span className="eulen-menu-item-description" dir="auto">
            {description}
          </span>
        </span>
      ) : (
        <span className="eulen-menu-item-label" dir="auto">
          {children}
        </span>
      )}
      {end ? <span className="eulen-menu-item-end">{end}</span> : null}
    </>
  );
}
