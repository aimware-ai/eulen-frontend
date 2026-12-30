import { createFileRoute } from "@tanstack/react-router";
import { isLegalDay } from "../../legal-days";
import { localeOf } from "../../locales";
import { versionHead } from "../../pages/head";
import { PrivacyPolicyPage } from "../../pages/LegalPages";

/** One version of the text, at its own address. A day no version has leads to Not found (`$.tsx`). */
export const Route = createFileRoute("/{-$locale}/privacy_/$version")({
  params: { parse: ({ version }) => (isLegalDay(version) ? { version } : false) },
  head: ({ params }) => versionHead("/privacy", params.version, localeOf(params.locale) ?? "en"),
  component: Version,
});

function Version() {
  return <PrivacyPolicyPage day={Route.useParams().version} />;
}
