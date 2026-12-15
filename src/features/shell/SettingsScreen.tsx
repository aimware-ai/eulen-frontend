import { useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { Placeholder } from "../../components/placeholder";
import { Radio, RadioGroup } from "../../components/radio";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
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
import type { Me } from "../preferences/api";
import { PreferenceSwitches } from "../preferences/PreferenceSwitches";
import { useMe, useSetLanguage } from "../preferences/usePreferences";
import { AccountSection } from "../settings/AccountSection";
import { AnswersSection } from "../settings/AnswersSection";
import { DeleteAccountSection } from "../settings/DeleteAccountSection";
import { MemorySection } from "../settings/MemorySection";
import { NotificationsSection } from "../settings/NotificationsSection";
import { PresenceSection } from "../settings/PresenceSection";
import { SettingsAddress } from "../settings/parts";
import { ProfileSection } from "../settings/ProfileSection";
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
 * The account's own sections, which need the account: held in place while it loads, and said in place
 * with Try again and the reference if it did not (23-settings-account.md §8).
 */
function AccountSections({ children }: { children: (me: Me) => ReactNode }) {
  const t = useT();
  const me = useMe();
  if (me.data !== undefined) return children(me.data);
  if (me.isPending) return <Placeholder variant="lines" count={6} />;
  return (
    <StateMessage
      tone="failure"
      title={t("settings.account.loadFailed")}
      action={
        <Button variant="outline" size="sm" onClick={() => void me.refetch()}>
          {t("settings.tryAgain")}
        </Button>
      }
      {...(me.error instanceof ApiError && me.error.correlationId !== null
        ? { reference: me.error.correlationId }
        : {})}
    />
  );
}

/**
 * Settings (23-settings-account.md §3): the profile, the account's sign-in, the language, how Eulen
 * answers, what it remembers, this browser's display, the way to the plan and its usage, sounds and
 * motion, study groups, notifications, and deleting the account, last. A section the address names
 * (`/settings#memory`, `/settings#notifications`) is brought into view once it has loaded.
 */
export function SettingsScreen() {
  const t = useT();
  const renderLink = useRouterAnchor();
  const hash = useRouterState({ select: (state) => state.location.hash });
  return (
    <SettingsAddress value={hash}>
      <Page>
        <AccountSections>
          {(me) => (
            <>
              <ProfileSection me={me} />
              <AccountSection me={me} />
            </>
          )}
        </AccountSections>
        <AccountSections>
          {(me) => (
            <>
              {/* Shown once the account is known: before, the device's language would look chosen,
                and choosing it would change nothing while the account's took over. */}
              <section className="eulen-settings-section" aria-labelledby="eulen-settings-language">
                <h2 className="eulen-settings-heading" id="eulen-settings-language">
                  {t("settings.language.legend")}
                </h2>
                <LanguageSetting />
              </section>
              <AnswersSection me={me} />
              <MemorySection me={me} />
            </>
          )}
        </AccountSections>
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
        <AccountSections>
          {(me) => (
            <>
              <PresenceSection me={me} />
              <NotificationsSection />
              <DeleteAccountSection me={me} />
            </>
          )}
        </AccountSections>
      </Page>
    </SettingsAddress>
  );
}
