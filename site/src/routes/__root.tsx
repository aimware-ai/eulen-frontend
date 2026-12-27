import type { ReactNode } from "react";
import { HeadContent, Outlet, Scripts, createRootRoute, useLocation } from "@tanstack/react-router";
import icon from "../../../public/favicon.svg?no-inline";
import { FIRST_VISIT_SCRIPT } from "../first-visit";
import { localeOfPath, localePath, NOT_FOUND_PATH, SITE_LOCALES } from "../locales";
import siteCss from "../styles/site.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
    ],
    links: [
      { rel: "stylesheet", href: siteCss },
      { rel: "icon", type: "image/svg+xml", href: icon },
    ],
    // A first visit at the front door in the Middle East opens in Arabic, before anything is drawn.
    scripts: [{ children: FIRST_VISIT_SCRIPT }],
  }),
  shellComponent: RootDocument,
  component: Outlet,
});

/**
 * The document: its language and direction are the page's locale's, set in the pre-rendered HTML. The
 * site has one appearance, light: `data-appearance` holds the app's tokens (tokens-color.css) and its
 * components to their light values whatever the device's setting. `data-not-found` marks the page a missing
 * address is answered with (router.tsx).
 */
function RootDocument({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const locale = localeOfPath(pathname);
  const { lang, dir } = SITE_LOCALES[locale];
  const notFound = pathname === localePath(locale, NOT_FOUND_PATH);
  return (
    <html lang={lang} dir={dir} data-appearance="light" data-not-found={notFound ? "" : undefined}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
