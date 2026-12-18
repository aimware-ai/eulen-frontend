import type { ReactNode } from "react";
import { HeadContent, Outlet, Scripts, createRootRoute, useParams } from "@tanstack/react-router";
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
  }),
  shellComponent: RootDocument,
  component: Outlet,
});

/** The document: its language and direction are the page's locale's, set in the pre-rendered HTML. */
function RootDocument({ children }: { children: ReactNode }) {
  const params = useParams({ strict: false });
  const { lang, dir } = SITE_LOCALES[localeOf(params.locale) ?? "en"];
  return (
    <html lang={lang} dir={dir}>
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
