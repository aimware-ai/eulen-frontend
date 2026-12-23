import { useEffect, useState, useSyncExternalStore } from "react";
import { ButtonGroup, ButtonGroupItem } from "../components/button";
import { Toaster } from "../components/toast/Toaster";
import { PreviewI18nProvider } from "./PreviewI18n";
import { LOCALES, type Locale } from "../lib/i18n/locales";
import type { MessageId } from "./messages";
import {
  deviceReduceMotion,
  setDeviceReduceMotion,
  subscribeMotionPreference,
} from "../lib/motion/preference";
import {
  deviceSoundsEnabled,
  setDeviceSoundsEnabled,
  subscribeSoundPreference,
} from "../lib/sound/preference";
import { SoundProvider } from "../lib/sound/sound";
import { ActionCardSection } from "./ActionCardSection";
import { AnswerSection } from "./AnswerSection";
import {
  AnswerFeedbackSection,
  FollowUpsSection,
  SourcePickerSection,
} from "./AnswerToolsSections";
import { AnnouncementSection } from "./AnnouncementSection";
import { AvatarSection } from "./AvatarSection";
import { BadgeSection } from "./BadgeSection";
import { KbdSection } from "./KbdSection";
import { BarChartSection } from "./BarChartSection";
import { ButtonLinkSection, ButtonSection, IconButtonSection } from "./ButtonSections";
import { CardSection } from "./CardSection";
import {
  AttachmentSection,
  BannerSection,
  ComposerSection,
  MessageListSection,
  MessageSection,
  RunStatusSection,
  SourceSection,
} from "./ChatSections";
import { CharacterSection } from "./CharacterSection";
import { CheckboxSection, RadioSection } from "./ChoiceSections";
import { CouncilTrailSection } from "./CouncilTrailSection";
import { ResearchTrailSection } from "./ResearchTrailSection";
import { DataTableSection } from "./DataTableSection";
import { ChipSection } from "./ChipSection";
import { DropdownSection } from "./DropdownSections";
import { DropZoneSection } from "./DropZoneSection";
import { InputSection, SearchFieldSection, TextareaSection } from "./FieldSections";
import { ModalSection } from "./ModalSection";
import { PopoverSection } from "./PopoverSection";
import { ProgressBarSection } from "./ProgressBarSection";
import { DatePickerSection } from "./DatePickerSection";
import { FactsSection } from "./FactsSection";
import { NumberFieldSection } from "./NumberFieldSection";
import { ButtonGroupSection, LinkButtonSection, SplitButtonSection } from "./GroupSections";
import { SegmentedControlSection } from "./SegmentedControlSection";
import { SelectSection } from "./SelectSections";
import { SliderSection } from "./SliderSection";
import { SoundSection } from "./SoundSection";
import { SplitBarSection } from "./SplitBarSection";
import { useT } from "./Specimen";
import { SwitchSection } from "./SwitchSection";
import { TabsSection } from "./TabsSection";
import { TimelineSection } from "./TimelineSection";
import { TimePickerSection } from "./TimePickerSection";
import { UsageMeterSection } from "./UsageMeterSection";
import { FoundationsSection, ThreadListSection, WorkspaceSection } from "./WorkspaceSections";
import { ToastSection } from "./ToastSection";
import "../styles/fonts.css";
import "../styles/tokens.css";
import "./playground.css";

/** The four approved appearances (06-color.md): light (Ivory) or dark, each with standard or high contrast. */
type Appearance = "light" | "dark";
type Contrast = "standard" | "more";

const SECTIONS = [
  { id: "toast", title: "section.toast.title" },
  { id: "button", title: "section.button.title" },
  { id: "icon-button", title: "section.iconButton.title" },
  { id: "button-link", title: "section.buttonLink.title" },
  { id: "button-group", title: "section.buttonGroup.title" },
  { id: "split-button", title: "section.splitButton.title" },
  { id: "link-button", title: "section.linkButton.title" },
  { id: "dropdown", title: "section.dropdown.title" },
  { id: "select", title: "section.select.title" },
  { id: "popover", title: "section.popover.title" },
  { id: "input", title: "section.input.title" },
  { id: "search-field", title: "section.searchField.title" },
  { id: "textarea", title: "section.textarea.title" },
  { id: "number-field", title: "section.numberField.title" },
  { id: "checkbox", title: "section.checkbox.title" },
  { id: "radio", title: "section.radio.title" },
  { id: "segmented-control", title: "section.segmentedControl.title" },
  { id: "switch", title: "section.switch.title" },
  { id: "slider", title: "section.slider.title" },
  { id: "date-picker", title: "section.datePicker.title" },
  { id: "time-picker", title: "section.timePicker.title" },
  { id: "badge", title: "section.badge.title" },
  { id: "kbd", title: "section.kbd.title" },
  { id: "chip", title: "section.chip.title" },
  { id: "avatar", title: "section.avatar.title" },
  { id: "card", title: "section.card.title" },
  { id: "facts", title: "section.facts.title" },
  { id: "announcement", title: "section.announcement.title" },
  { id: "action-card", title: "section.actionCard.title" },
  { id: "data-table", title: "section.dataTable.title" },
  { id: "timeline", title: "section.timeline.title" },
  { id: "modal", title: "section.modal.title" },
  { id: "tabs", title: "section.tabs.title" },
  { id: "bar-chart", title: "section.barChart.title" },
  { id: "usage-meter", title: "section.usageMeter.title" },
  { id: "split-bar", title: "section.splitBar.title" },
  { id: "answer", title: "section.answer.title" },
  { id: "composer", title: "section.composer.title" },
  { id: "source-picker", title: "section.sourcePicker.title" },
  { id: "attachment", title: "section.attachment.title" },
  { id: "progress-bar", title: "section.progressBar.title" },
  { id: "drop-zone", title: "section.dropZone.title" },
  { id: "message", title: "section.message.title" },
  { id: "answer-feedback", title: "section.answerFeedback.title" },
  { id: "follow-ups", title: "section.followUps.title" },
  { id: "message-list", title: "section.messageList.title" },
  { id: "source", title: "section.source.title" },
  { id: "run-status", title: "section.runStatus.title" },
  { id: "research-trail", title: "section.researchTrail.title" },
  { id: "council-trail", title: "section.councilTrail.title" },
  { id: "banner", title: "section.banner.title" },
  { id: "workspace", title: "section.workspace.title" },
  { id: "thread-list", title: "section.threadList.title" },
  { id: "chat-foundations", title: "section.foundations.title" },
  { id: "character", title: "section.character.title" },
  { id: "sound", title: "section.sound.title" },
] as const satisfies readonly { id: string; title: MessageId }[];

interface Choice<Value extends string> {
  value: Value;
  label: MessageId;
  lang?: string;
}

function Setting<Value extends string>({
  label,
  value,
  choices,
  onChange,
}: {
  label: MessageId;
  value: Value;
  choices: readonly Choice<Value>[];
  onChange: (value: Value) => void;
}) {
  const t = useT();
  return (
    <div className="pg-setting">
      <span className="pg-setting-label" aria-hidden="true">
        {t(label)}
      </span>
      <ButtonGroup size="sm" aria-label={t(label)}>
        {choices.map((choice) => (
          <ButtonGroupItem
            key={choice.value}
            lang={choice.lang}
            selected={value === choice.value}
            onClick={() => onChange(choice.value)}
          >
            {t(choice.label)}
          </ButtonGroupItem>
        ))}
      </ButtonGroup>
    </div>
  );
}

interface SettingsProps {
  locale: Locale;
  onLocale: (locale: Locale) => void;
  appearance: Appearance;
  onAppearance: (appearance: Appearance) => void;
  contrast: Contrast;
  onContrast: (contrast: Contrast) => void;
}

function Settings(props: SettingsProps) {
  const t = useT();
  const sounds = useSyncExternalStore(subscribeSoundPreference, deviceSoundsEnabled);
  const reduced = useSyncExternalStore(subscribeMotionPreference, deviceReduceMotion);
  return (
    <section className="pg-settings" aria-label={t("playground.settings")}>
      <Setting
        label="playground.language"
        value={props.locale}
        onChange={props.onLocale}
        choices={[
          { value: "en", label: "playground.language.en", lang: "en" },
          { value: "ar", label: "playground.language.ar", lang: "ar" },
        ]}
      />
      <Setting
        label="playground.appearance"
        value={props.appearance}
        onChange={props.onAppearance}
        choices={[
          { value: "light", label: "playground.appearance.light" },
          { value: "dark", label: "playground.appearance.dark" },
        ]}
      />
      <Setting
        label="playground.contrast"
        value={props.contrast}
        onChange={props.onContrast}
        choices={[
          { value: "standard", label: "playground.contrast.standard" },
          { value: "more", label: "playground.contrast.more" },
        ]}
      />
      <Setting
        label="playground.motion"
        value={reduced ? "reduced" : "device"}
        onChange={(value) => setDeviceReduceMotion(value === "reduced")}
        choices={[
          { value: "device", label: "playground.motion.device" },
          { value: "reduced", label: "playground.motion.reduced" },
        ]}
      />
      <Setting
        label="playground.sounds"
        value={sounds ? "on" : "off"}
        onChange={(value) => setDeviceSoundsEnabled(value === "on")}
        choices={[
          { value: "on", label: "playground.sounds.on" },
          { value: "off", label: "playground.sounds.off" },
        ]}
      />
    </section>
  );
}

/** The section in view, for the navigation's current marker. */
function useSectionInView(): string {
  const [current, setCurrent] = useState<string>(SECTIONS[0].id);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        const first = visible.toSorted(
          (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
        )[0];
        if (first) setCurrent(first.target.id);
      },
      { rootMargin: "-20% 0px -60% 0px" },
    );
    for (const { id } of SECTIONS) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, []);
  return current;
}

function Navigation() {
  const t = useT();
  const current = useSectionInView();
  return (
    <nav className="pg-nav" aria-label={t("playground.nav")}>
      <p className="pg-nav-title" aria-hidden="true">
        {t("playground.nav")}
      </p>
      <ul>
        {SECTIONS.map(({ id, title }) => (
          <li key={id}>
            <a href={`#${id}`} aria-current={current === id ? "location" : undefined}>
              {t(title)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Header() {
  const t = useT();
  return (
    <header className="pg-header">
      <p className="pg-eyebrow">{t("playground.eyebrow")}</p>
      <h1>{t("playground.title")}</h1>
      <p className="pg-intro">{t("playground.intro")}</p>
    </header>
  );
}

/**
 * The language the playground opens in: Arabic for `?lang=ar`, English otherwise. Switching redraws
 * every component on the page, so a page wanted in Arabic is opened in it rather than switched to.
 */
function openingLocale(): Locale {
  return new URLSearchParams(window.location.search).get("lang") === "ar" ? "ar" : "en";
}

/**
 * The design playground (founder instruction, 2026-11-30): every core component working, with the
 * language, appearance, contrast, motion and sound settings the app will have.
 */
export function Playground() {
  const [locale, setLocale] = useState<Locale>(openingLocale);
  // Opens in light (Ivory) whatever the device prefers, so it starts from the approved identity.
  const [appearance, setAppearance] = useState<Appearance>("light");
  const [contrast, setContrast] = useState<Contrast>("standard");

  // Toasts and menus render in portals on <body>, so these are set on <html>, as the app will do
  // (FRONTEND_TECH_STACK.md §5.1, 06-color.md). The motion setting is the app's own "Reduce motion"
  // preference, which `applyReducedMotion` writes to <html> for the whole app (09-motion.md §5).
  useEffect(() => {
    const root = document.documentElement;
    root.lang = LOCALES[locale].lang;
    root.dir = LOCALES[locale].dir;
    root.dataset.appearance = appearance;
    root.dataset.contrast = contrast;
    return () => {
      root.lang = LOCALES.en.lang;
      root.dir = LOCALES.en.dir;
      delete root.dataset.appearance;
      delete root.dataset.contrast;
    };
  }, [locale, appearance, contrast]);

  // The playground loads after the page, so the browser cannot scroll to an address's #section by
  // itself; this does, once, when the playground first renders.
  useEffect(() => {
    const target = window.location.hash
      ? document.getElementById(window.location.hash.slice(1))
      : null;
    target?.scrollIntoView();
  }, []);

  return (
    <SoundProvider>
      <PreviewI18nProvider locale={locale}>
        <div className="pg" id="top">
          <div className="pg-bar">
            <Settings
              locale={locale}
              onLocale={setLocale}
              appearance={appearance}
              onAppearance={setAppearance}
              contrast={contrast}
              onContrast={setContrast}
            />
          </div>
          <div className="pg-layout">
            <Navigation />
            <main className="pg-main">
              <Header />
              <ToastSection />
              <ButtonSection />
              <IconButtonSection />
              <ButtonLinkSection />
              <ButtonGroupSection />
              <SplitButtonSection />
              <LinkButtonSection />
              <DropdownSection />
              <SelectSection />
              <PopoverSection />
              <InputSection />
              <SearchFieldSection />
              <TextareaSection />
              <NumberFieldSection />
              <CheckboxSection />
              <RadioSection />
              <SegmentedControlSection />
              <SwitchSection />
              <SliderSection />
              <DatePickerSection />
              <TimePickerSection />
              <BadgeSection />
              <KbdSection />
              <ChipSection />
              <AvatarSection />
              <CardSection />
              <FactsSection />
              <AnnouncementSection />
              <ActionCardSection />
              <DataTableSection />
              <TimelineSection />
              <ModalSection />
              <TabsSection />
              <BarChartSection />
              <UsageMeterSection />
              <SplitBarSection />
              <AnswerSection />
              <ComposerSection />
              <SourcePickerSection />
              <AttachmentSection />
              <ProgressBarSection />
              <DropZoneSection />
              <MessageSection />
              <AnswerFeedbackSection />
              <FollowUpsSection />
              <MessageListSection />
              <SourceSection />
              <RunStatusSection />
              <ResearchTrailSection />
              <CouncilTrailSection />
              <BannerSection />
              <WorkspaceSection />
              <ThreadListSection />
              <FoundationsSection />
              <CharacterSection />
              <SoundSection />
            </main>
          </div>
        </div>
        <Toaster />
      </PreviewI18nProvider>
    </SoundProvider>
  );
}
