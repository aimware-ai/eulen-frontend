import type { ReactNode } from "react";
import { useLocale } from "../../lib/i18n/preference";
import "./consent.css";

/**
 * A link to one of the legal texts, on the site (docs/design/54-site-legal-texts.md), in the language the
 * app is read in. It opens beside the app, so what the person was doing stays where it is.
 */
export function TextLink({ to, children }: { to: "terms" | "privacy"; children: ReactNode }) {
  const locale = useLocale();
  return (
    <a
      className="eulen-consent-link"
      href={`https://eulen.ai${locale === "ar" ? "/ar" : ""}/${to}`}
      target="_blank"
      rel="noopener"
    >
      {children}
    </a>
  );
}
