import { useId } from "react";
import { EulenMark, EulenWordmark } from "../../../../src/components/brand";
import type { SiteFooterProps } from "../site-footer/SiteFooter";
import "./foot.css";

export type FootWords = Pick<SiteFooterProps, "groups" | "navLabel" | "externalLabel" | "legal">;

/** The site's links, on the blue the last scene is on; with its light off they are out of sight and reach. */
export function Foot({ words, dark }: { words: FootWords; dark: boolean }) {
  const id = useId();
  return (
    <footer className="up-foot" inert={dark}>
      <p className="up-foot-name up-logo">
        <EulenMark />
        <EulenWordmark />
      </p>
      <nav className="up-foot-links" aria-label={words.navLabel}>
        {words.groups.map((group, index) => (
          <div key={group.title}>
            <h2 id={`${id}-group-${index}`} className="up-foot-title">
              {group.title}
            </h2>
            <ul aria-labelledby={`${id}-group-${index}`}>
              {group.links.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    lang={link.lang}
                    dir={link.lang === "ar" ? "rtl" : link.lang === undefined ? undefined : "ltr"}
                  >
                    {link.label}
                    {link.external === true ? (
                      <span className="up-said"> {words.externalLabel}</span>
                    ) : null}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <p className="up-foot-legal">{words.legal}</p>
    </footer>
  );
}
