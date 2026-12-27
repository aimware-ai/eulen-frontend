import { FormattedMessage, useIntl } from "react-intl";
import { Button } from "../../components/button";
import { TEXT_LINKS } from "../consent/links";
import { askForConsent } from "../consent/refused";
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
  if (consent === undefined) return null;
  const { accepted_version: accepted, accepted_at: at } = consent;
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
      {consent.required ? (
        <div className="eulen-settings-row">
          <p className="eulen-settings-said">{t("consent.needed")}</p>
          <Button variant="outline" size="sm" onClick={askForConsent}>
            {t("consent.needed.action")}
          </Button>
        </div>
      ) : null}
    </SettingsBlock>
  );
}
