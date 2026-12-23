import type { ReactNode } from "react";
import { HeadContent, Outlet, Scripts, createRootRoute, useParams } from "@tanstack/react-router";
import { FIRST_VISIT_SCRIPT } from "../first-visit";
import { SITE_LOCALES, localeOf } from "../locales";
import siteCss from "../styles/site.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Eulen" },
    ],
    links: [{ rel: "stylesheet", href: siteCss }],
    // A first visit at the front door in the Middle East opens in Arabic, before anything is drawn.
    scripts: [{ children: FIRST_VISIT_SCRIPT }],
  }),
  shellComponent: RootDocument,
  component: Outlet,
});

/**
 * The document: its language and direction are the page's locale's, set in the pre-rendered HTML. The
 * site has one appearance, light: `data-appearance` holds the app's tokens (tokens-color.css) and its
 * components to their light values whatever the device's setting.
 */
function RootDocument({ children }: { children: ReactNode }) {
  const params = useParams({ strict: false });
  const { lang, dir } = SITE_LOCALES[localeOf(params.locale) ?? "en"];
  return (
    <html lang={lang} dir={dir} data-appearance="light">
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
