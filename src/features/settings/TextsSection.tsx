import { FormattedMessage, useIntl } from "react-intl";
import { TEXT_LINKS } from "../consent/links";
import type { Me } from "../preferences";
import { SettingsBlock, useT } from "./parts";

/**
 * The Terms and the Privacy Policy, the version this account agreed to and when, and how to take the
 * agreement back (docs/design/55-consent.md §4): Eulen cannot work without it, so that is deleting the
 * account, which is the next thing on the page.
 */
export function TextsSection({ me }: { me: Me }) {
  const t = useT();
  const intl = useIntl();
  const { consent } = me;
  const accepted = consent?.accepted_version ?? null;
  const at = consent?.accepted_at ?? null;
  return (
    <SettingsBlock
      title={t("settings.texts.title")}
      note={<FormattedMessage id="settings.texts.links" values={TEXT_LINKS} />}
    >
      {accepted === null || at === null ? null : (
        <p className="eulen-settings-note">
          {t("settings.texts.accepted", {
            version: intl.formatDate(`${accepted}T00:00:00Z`, {
              dateStyle: "long",
              timeZone: "UTC",
            }),
            date: intl.formatDate(at, { dateStyle: "long" }),
          })}
        </p>
      )}
    </SettingsBlock>
  );
}
