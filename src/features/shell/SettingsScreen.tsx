import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Monitor, Moon, Sun } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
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
import { PreferenceSwitches } from "../preferences/PreferenceSwitches";
import { useMe, useSetLanguage } from "../preferences/usePreferences";
import { AccountSection } from "../settings/AccountSection";
import { AnswersSection } from "../settings/AnswersSection";
import type { ChapterId } from "../settings/chapters";
import { DeleteAccountSection } from "../settings/DeleteAccountSection";
import { TextsSection } from "../settings/TextsSection";
import { MemorySection } from "../settings/MemorySection";
import { NotificationsSection } from "../settings/NotificationsSection";
import {
  SettingsAddress,
  SettingsBlock,
  SettingsChapter,
  SettingsContents,
  useSettingsPlace,
} from "../settings/parts";
import { PresenceSection } from "../settings/PresenceSection";
import { ProfileSection } from "../settings/ProfileSection";
import { SupportLink } from "../support/SupportLink";
import "./shell.css";

function useT() {
  const intl = useIntl();
  return (id: MessageId) => intl.formatMessage({ id });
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
      // The part's heading says "Language" already; the group is named the same, unseen.
      aria-label={t("settings.language.legend")}
      description={t("settings.language.description")}
      variant="cards"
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

/**
 * Appearance and contrast for this browser: they follow the device unless chosen here. A part of its
 * chapter (a level-3 heading), or, where the account did not load, the page's one part (level 2).
 */
function DisplaySettings({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const t = useT();
  const { appearance, contrast } = useAppearanceSetting();
  return (
    <SettingsBlock
      title={t("settings.display.title")}
      note={t("settings.display.description")}
      headingLevel={headingLevel}
    >
      <RadioGroup
        legend={t("settings.appearance.legend")}
        variant="cards"
        value={appearance}
        onValueChange={(next) => {
          if (isAppearance(next)) setAppearance(next);
        }}
      >
        <Radio
          value="device"
          label={t("settings.appearance.device")}
          icon={<Monitor strokeWidth={2} />}
        />
        <Radio
          value="light"
          label={t("settings.appearance.light")}
          icon={<Sun strokeWidth={2} />}
        />
        <Radio value="dark" label={t("settings.appearance.dark")} icon={<Moon strokeWidth={2} />} />
      </RadioGroup>
      <RadioGroup
        legend={t("settings.contrast.legend")}
        variant="cards"
        value={contrast}
        onValueChange={(next) => {
          if (isContrast(next)) setContrast(next);
        }}
      >
        <Radio value="device" label={t("settings.contrast.device")} />
        <Radio value="standard" label={t("settings.contrast.standard")} />
        <Radio value="more" label={t("settings.contrast.more")} />
      </RadioGroup>
    </SettingsBlock>
  );
}

/**
 * The way to Plan and usage (`/plan`, 22-plans-brief.md). It needs nothing of the account, so it is
 * drawn where the account did not load too, as the page's own part (level 2).
 */
function PlanLink({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  return (
    <SettingsBlock title={t("app.plan")} headingLevel={headingLevel}>
      <div className="eulen-settings-row">
        <p className="eulen-settings-said">{t("settings.plan.description")}</p>
        <ButtonLink href="/plan" render={renderLink} variant="outline" size="sm">
          {t("app.plan")}
        </ButtonLink>
      </div>
    </SettingsBlock>
  );
}

/**
 * Who to write to when something is wrong (23-settings-account.md §4.8). Like the way to the plan, it
 * needs nothing of the account, and is drawn above all where the account did not load.
 */
function Help({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const t = useT();
  return (
    <SettingsBlock title={t("settings.help.title")} anchor="help" headingLevel={headingLevel}>
      <p className="eulen-settings-said">
        <FormattedMessage
          id="settings.help.body"
          values={{ email: <SupportLink desk="support" /> }}
        />
      </p>
    </SettingsBlock>
  );
}

/** A part's place, held while the account loads (23-settings-account.md §8). */
function Held({ lines }: { lines: number }) {
  return (
    <SettingsBlock>
      <Placeholder variant="lines" count={lines} />
    </SettingsBlock>
  );
}

/**
 * Settings (23-settings-account.md §3): the page's contents, then its five chapters. The profile and
 * how others see the student; how Eulen answers and what it remembers; the language, the display, and
 * sounds and motion; notifications; and the account: how it signs in, its plan, who to write to for
 * help, and deleting it, last.
 * A chapter or part the address names (`/settings#memory`, `/settings#notifications`) is brought into
 * view once it has loaded.
 *
 * The chapters keep their places while the account loads. Opened with the account already known, the
 * first chapter is drawn at once and the ones below it right after: all five in one frame kept the page
 * from answering the press within its budget (FRONTEND_TECH_STACK.md §8.1 C). Where it did not load,
 * that is said once, in place, with Try again and the reference (§8); the display, which is this
 * browser's own, the way to Plan and usage, and help stay.
 */
export function SettingsScreen() {
  const t = useT();
  const navigate = useNavigate();
  const hash = useRouterState({ select: (state) => state.location.hash });
  const [jumps, setJumps] = useState(0);
  const place = useSettingsPlace(hash, jumps);
  const me = useMe();
  const account = me.data;
  // The account for the chapters after the first: not yet in the page's first frame.
  const below = useDeferredValue(account !== undefined, false) ? account : undefined;

  const jump = (chapter: ChapterId) => {
    setJumps((count) => count + 1);
    // The address names the chapter, and the chapter itself travels into view (`useAddressedPart`).
    // In place of the page's step in the history, not after it: Back then leaves Settings as it
    // always did, instead of undoing a move down the page that nothing on the page would show.
    void navigate({ to: "/settings", hash: chapter, hashScrollIntoView: false, replace: true });
  };

  if (account === undefined && !me.isPending) {
    return (
      <div className="eulen-settings-page eulen-settings-view">
        <div className="eulen-page eulen-settings-fallback">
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
          <DisplaySettings headingLevel={2} />
          <PlanLink headingLevel={2} />
          <Help headingLevel={2} />
        </div>
      </div>
    );
  }

  return (
    <SettingsAddress value={place}>
      <div className="eulen-settings-page eulen-settings-view">
        <div className="eulen-page eulen-settings" aria-busy={below === undefined || undefined}>
          <SettingsContents onJump={jump} />
          <SettingsChapter id="profile" ready={account !== undefined}>
            {account === undefined ? (
              <Held lines={6} />
            ) : (
              <>
                <ProfileSection me={account} />
                <PresenceSection me={account} />
              </>
            )}
          </SettingsChapter>
          <SettingsChapter id="eulen" ready={below !== undefined}>
            {below === undefined ? (
              <Held lines={6} />
            ) : (
              <>
                <AnswersSection me={below} />
                <MemorySection me={below} />
              </>
            )}
          </SettingsChapter>
          <SettingsChapter id="look" ready={below !== undefined}>
            <SettingsBlock title={t("settings.language.legend")}>
              {/* Shown once the account is known: before, the device's language would look chosen,
                and choosing it would change nothing while the account's took over. */}
              {below === undefined ? (
                <Placeholder variant="lines" count={2} />
              ) : (
                <LanguageSetting />
              )}
            </SettingsBlock>
            <DisplaySettings />
            <SettingsBlock title={t("settings.preferences.title")}>
              <PreferenceSwitches />
            </SettingsBlock>
          </SettingsChapter>
          {below === undefined ? (
            // Its own chapter once the account is known; until then its place is held, and an address
            // naming it waits for the chapter itself.
            <SettingsChapter id="notifications" ready={false}>
              <Held lines={4} />
            </SettingsChapter>
          ) : (
            <NotificationsSection />
          )}
          <SettingsChapter id="account" ready={below !== undefined}>
            {below === undefined ? <Held lines={3} /> : <AccountSection me={below} />}
            <PlanLink />
            <Help />
            {below === undefined ? null : <TextsSection me={below} />}
            {below === undefined ? null : <DeleteAccountSection me={below} />}
          </SettingsChapter>
        </div>
      </div>
    </SettingsAddress>
  );
}
