import { useIntl } from "react-intl";
import { LinkButton } from "../../components/button";
import type { Me } from "../preferences";
import { useRouterAnchor } from "./anchor";
import "./studies-line.css";

/**
 * The context line under the composer (20-chat.md §16, N8; blueprint §9.4): what the student has said
 * they study, so it is never a mystery what Eulen keeps in mind when it answers, with the way to change
 * it (Settings' profile). Only what the account holds is named, each name in its own direction; with
 * neither the university nor the major there is no line (the studies nudge asks for them instead).
 * It reads the account from the cache every profile edit writes its answer into, so it follows a change
 * made in the nudge or in Settings at once.
 */
export function StudiesLine({ me }: { me: Me }) {
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const major = me.major?.name ?? null;
  const university = me.university?.name ?? null;
  if (major === null && university === null) return null;
  const values = {
    major: <bdi key="major">{major}</bdi>,
    university: <bdi key="university">{university}</bdi>,
  };
  const words =
    major !== null && university !== null
      ? intl.formatMessage({ id: "chat.context.both" }, values)
      : major !== null
        ? intl.formatMessage({ id: "chat.context.major" }, values)
        : intl.formatMessage({ id: "chat.context.university" }, values);
  return (
    <p className="eulen-studies-line">
      <span>{words}</span>
      <LinkButton
        href="/settings#profile"
        render={renderLink}
        size="sm"
        variant="secondary"
        underline="always"
      >
        {intl.formatMessage({ id: "chat.context.change" })}
      </LinkButton>
    </p>
  );
}
