import type { AnchorHTMLAttributes } from "react";
import { type ButtonSize, buttonAttributes } from "../../../../src/components/button/Button";
import "../../../../src/components/button/button.css";
import "./action.css";

export interface ActionProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  /**
   * `accent` is Royal Blue, for the one way in that carries Eulen; `primary` is ink; `outline` is the
   * quiet one beside either; `ghost` is a destination in the header's bar, filled only under the
   * pointer.
   */
  variant: "accent" | "primary" | "outline" | "ghost";
  href: string;
  /** One of the app's sizes, the large one unless another is asked for; each answers to 44 × 44 px. */
  size?: ButtonSize | undefined;
}

/**
 * One of the site's ways in: a link drawn as the app's button (docs/design/43-site-interaction.md §1),
 * with the app's states and motion: the color settling on `motion.control`, the press settling to 97%
 * on `motion.press` while its 44 px target holds, the focus ring, the forced-colors edge and the
 * reduced forms (src/components/button/button.css). It stays a plain anchor that works before the
 * page's scripts run, and it is silent: the app's press sounds have no setting to turn them off on the
 * site.
 */
export function Action({ variant, size = "lg", className, children, ...props }: ActionProps) {
  return (
    <a
      {...props}
      {...buttonAttributes({ variant, size, reduced: false })}
      className={className ? `eulen-button site-action ${className}` : "eulen-button site-action"}
    >
      {children}
    </a>
  );
}
