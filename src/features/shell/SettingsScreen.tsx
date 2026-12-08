import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { ButtonLink } from "../../components/button";
import { Radio, RadioGroup } from "../../components/radio";
import {
  type Appearance,
  type Contrast,
  setAppearance,
  setContrast,
  useAppearanceSetting,
} from "../../lib/appearance/appearance";
import type { MessageId } from "../../lib/i18n/messages";
import { useLocale } from "../../lib/i18n/preference";
import { useRouterAnchor } from "../chat/anchor";
import { PreferenceSwitches } from "../preferences/PreferenceSwitches";
import { useSetLanguage } from "../preferences/usePreferences";
import "./shell.css";

function useT() {
  const intl = useIntl();
  return (id: MessageId) => intl.formatMessage({ id });
}

/**
 * The page's content, at the reading width, scrolling inside the workspace: its title is the
 * workspace bar's heading (`features/chat/Workspace.tsx`).
 */
function Page({ children }: { children?: ReactNode }) {
  return (
    <div className="eulen-settings-page">
      <div className="eulen-page">{children}</div>
    </div>
  );
}

const APPEARANCES: readonly Appearance[] = ["device", "light", "dark"];
const CONTRASTS: readonly Contrast[] = ["device", "standard", "more"];

function isAppearance(value: unknown): value is Appearance {
  return APPEARANCES.some((appearance) => appearance === value);
}

function isContrast(value: unknown): value is Contrast {
  return CONTRASTS.some((contrast) => contrast === value);
}

/** The account's language, saved to the account: the screens and every email follow it. */
function LanguageSetting() {
  const t = useT();
  const locale = useLocale();
  const setLanguage = useSetLanguage();
  return (
    <RadioGroup
      // The section's heading says "Language" already; the group is named the same, unseen.
      aria-label={t("settings.language.legend")}
      description={t("settings.language.description")}
      value={locale}
      onValueChange={(next) => {
        if (next === "en" || next === "ar") setLanguage(next);
      }}
    >
      <Radio value="en" label={<span lang="en">{t("app.language.en")}</span>} />
      <Radio value="ar" label={<span lang="ar">{t("app.language.ar")}</span>} />
    </RadioGroup>
  );
}

/** Appearance and contrast for this browser: they follow the device unless chosen here. */
function DisplaySettings() {
  const t = useT();
  const { appearance, contrast } = useAppearanceSetting();
  return (
    <section className="eulen-settings-section" aria-labelledby="eulen-settings-display">
      <h2 className="eulen-settings-heading" id="eulen-settings-display">
        {t("settings.display.title")}
      </h2>
      <p className="eulen-settings-note">{t("settings.display.description")}</p>
      <RadioGroup
        legend={t("settings.appearance.legend")}
        value={appearance}
        onValueChange={(next) => {
          if (isAppearance(next)) setAppearance(next);
        }}
      >
        <Radio value="device" label={t("settings.appearance.device")} />
        <Radio value="light" label={t("settings.appearance.light")} />
        <Radio value="dark" label={t("settings.appearance.dark")} />
      </RadioGroup>
      <RadioGroup
        legend={t("settings.contrast.legend")}
        value={contrast}
        onValueChange={(next) => {
          if (isContrast(next)) setContrast(next);
        }}
      >
        <Radio value="device" label={t("settings.contrast.device")} />
        <Radio value="standard" label={t("settings.contrast.standard")} />
        <Radio value="more" label={t("settings.contrast.more")} />
      </RadioGroup>
    </section>
  );
}

/**
 * Settings: the account's language, this browser's display, the way to the plan and its usage, and the
 * account's sounds and motion.
 */
export function SettingsScreen() {
  const t = useT();
  const renderLink = useRouterAnchor();
  return (
    <Page>
      <section className="eulen-settings-section" aria-labelledby="eulen-settings-language">
        <h2 className="eulen-settings-heading" id="eulen-settings-language">
          {t("settings.language.legend")}
        </h2>
        <LanguageSetting />
      </section>
      <DisplaySettings />
      <section className="eulen-settings-section" aria-labelledby="eulen-settings-plan">
        <h2 className="eulen-settings-heading" id="eulen-settings-plan">
          {t("app.plan")}
        </h2>
        <p className="eulen-settings-note">{t("settings.plan.description")}</p>
        <div>
          <ButtonLink href="/plan" render={renderLink} variant="outline">
            {t("app.plan")}
          </ButtonLink>
        </div>
      </section>
      <section className="eulen-settings-section" aria-labelledby="eulen-settings-preferences">
        <h2 className="eulen-settings-heading" id="eulen-settings-preferences">
          {t("settings.preferences.title")}
        </h2>
        <PreferenceSwitches />
      </section>
    </Page>
  );
}
