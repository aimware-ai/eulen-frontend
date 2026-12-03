import { ArrowRight, Bookmark, Clock } from "lucide-react";
import { useId, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../components/button";
import {
  TABS_SIZES,
  Tabs,
  TabsList,
  TabsPanel,
  TabsSeparator,
  TabsTab,
  type TabsSize,
  type TabsVariant,
} from "../components/tabs";
import type { MessageId } from "../lib/i18n/messages";
import { SIZE_LABEL } from "./ButtonSections";
import { Row, Section, Specimen, useT } from "./Specimen";

const TABS_SIZE_LABEL: Record<TabsSize, MessageId> = {
  sm: SIZE_LABEL.sm,
  md: SIZE_LABEL.md,
  lg: SIZE_LABEL.lg,
};

/** One course's three views, each with a line of what it holds. */
const COURSE_VIEWS = [
  { value: "notes", label: "demo.tabs.notes", panel: "demo.tabs.notes.panel" },
  { value: "flashcards", label: "demo.tabs.flashcards", panel: "demo.tabs.flashcards.panel" },
  { value: "sources", label: "demo.tabs.sources", panel: "demo.tabs.sources.panel" },
] as const satisfies readonly { value: string; label: MessageId; panel: MessageId }[];

function CourseTabs({ variant }: { variant: TabsVariant }) {
  const t = useT();
  return (
    <Tabs variant={variant} defaultValue="notes" className="pg-tabs">
      <TabsList aria-label={t("demo.tabs.course")}>
        {COURSE_VIEWS.map((view) => (
          <TabsTab key={view.value} value={view.value}>
            {t(view.label)}
          </TabsTab>
        ))}
      </TabsList>
      {COURSE_VIEWS.map((view) => (
        <TabsPanel key={view.value} value={view.value} className="pg-tabs-panel">
          <p>{t(view.panel)}</p>
        </TabsPanel>
      ))}
    </Tabs>
  );
}

function SizedTabs({ size }: { size: TabsSize }) {
  const t = useT();
  return (
    <Tabs size={size} defaultValue="notes">
      <TabsList aria-label={t("demo.tabs.course")}>
        {COURSE_VIEWS.map((view) => (
          <TabsTab key={view.value} value={view.value}>
            {t(view.label)}
          </TabsTab>
        ))}
      </TabsList>
    </Tabs>
  );
}

const LIBRARY_VIEWS = [
  { value: "next", label: "demo.tabs.upNext", panel: "demo.tabs.upNext.panel" },
  { value: "recent", label: "demo.tabs.recent", panel: "demo.tabs.recent.panel" },
  { value: "saved", label: "demo.tabs.saved", panel: "demo.tabs.saved.panel" },
] as const satisfies readonly { value: string; label: MessageId; panel: MessageId }[];

/** An arrow points along the reading direction, so it mirrors in Arabic; a clock and a bookmark do not. */
const LIBRARY_ICONS = {
  next: <ArrowRight className="eulen-tab-icon-directional" />,
  recent: <Clock />,
  saved: <Bookmark />,
} as const;

function IconTabs() {
  const t = useT();
  return (
    <Tabs defaultValue="next" className="pg-tabs">
      <TabsList aria-label={t("demo.tabs.library")}>
        {LIBRARY_VIEWS.map((view) => (
          <TabsTab key={view.value} value={view.value} icon={LIBRARY_ICONS[view.value]}>
            {t(view.label)}
          </TabsTab>
        ))}
      </TabsList>
      {LIBRARY_VIEWS.map((view) => (
        <TabsPanel key={view.value} value={view.value} className="pg-tabs-panel">
          <p>{t(view.panel)}</p>
        </TabsPanel>
      ))}
    </Tabs>
  );
}

const SETTINGS_VIEWS = [
  { value: "account", label: "demo.tabs.account", panel: "demo.tabs.account.panel" },
  { value: "sounds", label: "demo.tabs.sounds", panel: "demo.tabs.sounds.panel" },
  { value: "motion", label: "demo.tabs.motion", panel: "demo.tabs.motion.panel" },
] as const satisfies readonly { value: string; label: MessageId; panel: MessageId }[];

function VerticalTabs({ variant }: { variant: TabsVariant }) {
  const t = useT();
  return (
    <Tabs variant={variant} orientation="vertical" defaultValue="account" className="pg-tabs">
      <TabsList aria-label={t("demo.tabs.settings")}>
        {SETTINGS_VIEWS.map((view) => (
          <TabsTab key={view.value} value={view.value}>
            {t(view.label)}
          </TabsTab>
        ))}
      </TabsList>
      {SETTINGS_VIEWS.map((view) => (
        <TabsPanel key={view.value} value={view.value} className="pg-tabs-panel">
          <p>{t(view.panel)}</p>
        </TabsPanel>
      ))}
    </Tabs>
  );
}

function SeparatedTabs({ variant }: { variant: TabsVariant }) {
  const t = useT();
  return (
    <Tabs variant={variant} defaultValue="overview">
      <TabsList aria-label={t("demo.tabs.course")}>
        <TabsTab value="overview">{t("demo.tabs.overview")}</TabsTab>
        <TabsSeparator />
        {COURSE_VIEWS.map((view) => (
          <TabsTab key={view.value} value={view.value}>
            {t(view.label)}
          </TabsTab>
        ))}
      </TabsList>
    </Tabs>
  );
}

const CHAPTERS = Array.from({ length: 10 }, (_, index) => index + 1);

/** Ten chapters in a narrow box: the list scrolls, and the active chapter is kept in view. */
function OverflowTabs({ variant }: { variant: TabsVariant }) {
  const intl = useIntl();
  const t = useT();
  return (
    <Tabs variant={variant} defaultValue="7" className="pg-tabs pg-tabs-narrow">
      <TabsList aria-label={t("demo.tabs.chapters")}>
        {CHAPTERS.map((chapter) => (
          <TabsTab key={chapter} value={String(chapter)}>
            {intl.formatMessage({ id: "demo.tabs.chapter" }, { number: chapter })}
          </TabsTab>
        ))}
      </TabsList>
      {CHAPTERS.map((chapter) => (
        <TabsPanel key={chapter} value={String(chapter)} className="pg-tabs-panel">
          <p>{intl.formatMessage({ id: "demo.tabs.chapter.panel" }, { number: chapter })}</p>
        </TabsPanel>
      ))}
    </Tabs>
  );
}

/** The quiz waits for a reading; its reason is visible beside the tabs and read with the tab. */
function DisabledTabs() {
  const t = useT();
  const reasonId = useId();
  return (
    <Tabs defaultValue="notes" className="pg-tabs">
      <TabsList aria-label={t("demo.tabs.course")}>
        <TabsTab value="notes">{t("demo.tabs.notes")}</TabsTab>
        <TabsTab value="flashcards">{t("demo.tabs.flashcards")}</TabsTab>
        <TabsTab value="quiz" disabled aria-describedby={reasonId}>
          {t("demo.tabs.quiz")}
        </TabsTab>
      </TabsList>
      <p id={reasonId} className="pg-tabs-reason">
        {t("demo.card.quiz.reason")}
      </p>
      <TabsPanel value="notes" className="pg-tabs-panel">
        <p>{t("demo.tabs.notes.panel")}</p>
      </TabsPanel>
      <TabsPanel value="flashcards" className="pg-tabs-panel">
        <p>{t("demo.tabs.flashcards.panel")}</p>
      </TabsPanel>
    </Tabs>
  );
}

/** The page holds the choice: a button elsewhere on the page opens a tab too. */
function ControlledTabs() {
  const t = useT();
  const [view, setView] = useState<string>("notes");
  return (
    <div className="pg-tabs-controlled">
      <Tabs value={view} onValueChange={setView} className="pg-tabs">
        <TabsList aria-label={t("demo.tabs.course")}>
          {COURSE_VIEWS.map((option) => (
            <TabsTab key={option.value} value={option.value}>
              {t(option.label)}
            </TabsTab>
          ))}
        </TabsList>
        {COURSE_VIEWS.map((option) => (
          <TabsPanel key={option.value} value={option.value} className="pg-tabs-panel">
            <p>{t(option.panel)}</p>
          </TabsPanel>
        ))}
      </Tabs>
      <div className="pg-actions">
        <Button
          variant="secondary"
          size="sm"
          disabled={view === "flashcards"}
          focusableWhenDisabled
          onClick={() => setView("flashcards")}
        >
          {t("demo.tabs.openFlashcards")}
        </Button>
      </div>
    </div>
  );
}

export function TabsSection() {
  const t = useT();
  return (
    <Section id="tabs" title="section.tabs.title" lead="section.tabs.lead">
      <Specimen title="tabs.variants" caption="tabs.variants.caption" layout="stack">
        <Row label={t("tabs.variant.segmented")}>
          <CourseTabs variant="segmented" />
        </Row>
        <Row label={t("tabs.variant.line")}>
          <CourseTabs variant="line" />
        </Row>
      </Specimen>
      <Specimen title="tabs.sizes" caption="tabs.sizes.caption" layout="stack">
        {TABS_SIZES.map((size) => (
          <Row key={size} label={t(TABS_SIZE_LABEL[size])}>
            <SizedTabs size={size} />
          </Row>
        ))}
      </Specimen>
      <Specimen title="tabs.icons" caption="tabs.icons.caption" layout="start">
        <IconTabs />
      </Specimen>
      <Specimen title="tabs.vertical" caption="tabs.vertical.caption" layout="stack">
        <Row label={t("tabs.variant.segmented")}>
          <VerticalTabs variant="segmented" />
        </Row>
        <Row label={t("tabs.variant.line")}>
          <VerticalTabs variant="line" />
        </Row>
      </Specimen>
      <Specimen title="tabs.separator" caption="tabs.separator.caption" layout="stack">
        <Row label={t("tabs.variant.segmented")}>
          <SeparatedTabs variant="segmented" />
        </Row>
        <Row label={t("tabs.variant.line")}>
          <SeparatedTabs variant="line" />
        </Row>
      </Specimen>
      <Specimen title="tabs.overflow" caption="tabs.overflow.caption" layout="stack">
        <Row label={t("tabs.variant.segmented")}>
          <OverflowTabs variant="segmented" />
        </Row>
        <Row label={t("tabs.variant.line")}>
          <OverflowTabs variant="line" />
        </Row>
      </Specimen>
      <Specimen title="tabs.disabled" caption="tabs.disabled.caption" layout="start">
        <DisabledTabs />
      </Specimen>
      <Specimen title="tabs.controlled" caption="tabs.controlled.caption" layout="start">
        <ControlledTabs />
      </Specimen>
    </Section>
  );
}
