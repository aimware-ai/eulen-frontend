import {
  BookOpen,
  FileText,
  LayoutGrid,
  Layers,
  ListOrdered,
  MessageCirclePlus,
  NotebookPen,
  Plus,
  Rows3,
} from "lucide-react";
import { type MouseEvent, type ReactNode, useState } from "react";
import { useIntl } from "react-intl";
import {
  ACTION_CARD_SIZES,
  ActionCard,
  ActionCardMedia,
  ActionCardMenu,
  type ActionCardSize,
} from "../components/action-card";
import { DropdownRadioGroup, DropdownRadioItem } from "../components/dropdown";
import { toast } from "../components/toast/toast";
import type { MessageId } from "../lib/i18n/messages";
import { ITEMS, KINDS, type Kind } from "./ChipSection";
import { Row, Section, Specimen, useT } from "./Specimen";
import libraryStill from "./media/library-still.png";
import readingStill from "./media/reading-still.png";
import readingVideo from "./media/reading.webm";

const SIZE_LABEL: Record<ActionCardSize, MessageId> = {
  sm: "actionCard.size.sm",
  md: "actionCard.size.md",
};

const KIND_ICON: Record<Kind, ReactNode> = {
  all: <LayoutGrid />,
  notes: <FileText />,
  flashcards: <Layers />,
  summaries: <BookOpen />,
};

/** Starts nothing in the playground: the toast says what the card would have started. */
function useStart(): (name: string) => () => void {
  const intl = useIntl();
  return (name) => () =>
    toast({ title: intl.formatMessage({ id: "demo.actionCard.started" }, { name }) });
}

function Actions() {
  const t = useT();
  const start = useStart();
  return (
    <div className="pg-action-cards">
      <ActionCard preview={<NotebookPen />} onClick={start(t("demo.newNote"))}>
        {t("demo.newNote")}
      </ActionCard>
      <ActionCard preview={<Plus />} onClick={start(t("demo.addSource"))}>
        {t("demo.addSource")}
      </ActionCard>
      <ActionCard
        preview={<MessageCirclePlus />}
        onClick={start(t("demo.actionCard.newConversation"))}
      >
        {t("demo.actionCard.newConversation")}
      </ActionCard>
    </div>
  );
}

/** One kind at a time narrows a real list; the count of what is shown is announced. */
function Filter() {
  const t = useT();
  const intl = useIntl();
  const [kind, setKind] = useState<Kind>("all");
  const shown = ITEMS.filter((item) => kind === "all" || item.kind === kind);
  return (
    <div className="pg-filter">
      {/* A set of filters with a name, as a chip group is: the WAI-ARIA group role. */}
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role */}
      <div className="pg-action-cards" role="group" aria-label={t("demo.chip.filterLabel")}>
        {KINDS.map(({ value, label }) => (
          <ActionCard
            key={value}
            size="sm"
            preview={KIND_ICON[value]}
            selected={kind === value}
            onClick={() => setKind(value)}
          >
            {t(label)}
          </ActionCard>
        ))}
      </div>
      <p className="pg-hint" aria-live="polite">
        {intl.formatMessage({ id: "demo.chip.showing" }, { count: shown.length })}
      </p>
      <ul className="pg-filter-list">
        {shown.map((item) => (
          <li key={item.title}>{t(item.title)}</li>
        ))}
      </ul>
    </div>
  );
}

const SECTIONS: readonly { value: string; label: MessageId; icon: ReactNode }[] = [
  { value: "notes", label: "demo.chip.kind.notes", icon: <FileText /> },
  { value: "flashcards", label: "demo.chip.kind.flashcards", icon: <Layers /> },
  { value: "reading", label: "demo.chip.reading", icon: <BookOpen /> },
];

/** Links that mark the page you are on; the playground keeps you here and moves the mark. */
function Links() {
  const t = useT();
  const [current, setCurrent] = useState("notes");
  return (
    <nav className="pg-action-cards" aria-label={t("demo.chip.sectionsLabel")}>
      {SECTIONS.map(({ value, label, icon }) => (
        <ActionCard
          key={value}
          href="#action-card"
          preview={icon}
          selected={current === value}
          onClick={(event: MouseEvent<HTMLAnchorElement>) => {
            event.preventDefault();
            setCurrent(value);
          }}
        >
          {t(label)}
        </ActionCard>
      ))}
    </nav>
  );
}

function Media() {
  const t = useT();
  const start = useStart();
  return (
    <div className="pg-action-cards">
      <ActionCard preview={<FileText />} onClick={start(t("demo.newNote"))}>
        {t("demo.newNote")}
      </ActionCard>
      <ActionCard
        preview={<ActionCardMedia src={libraryStill} />}
        onClick={start(t("demo.nav.library"))}
      >
        {t("demo.nav.library")}
      </ActionCard>
      <ActionCard
        preview={<ActionCardMedia src={readingVideo} type="video" poster={readingStill} />}
        onClick={start(t("demo.actionCard.newConversation"))}
      >
        {t("demo.actionCard.newConversation")}
      </ActionCard>
    </div>
  );
}

type Sort = "newest" | "oldest" | "title";
type View = "list" | "grid" | "board";

const SORT_LABEL: Record<Sort, MessageId> = {
  newest: "demo.sort.newest",
  oldest: "demo.sort.oldest",
  title: "demo.sort.title",
};

const SORTS: readonly Sort[] = ["newest", "oldest", "title"];
const VIEWS: readonly View[] = ["list", "grid", "board"];

const VIEW_LABEL: Record<View, MessageId> = {
  list: "demo.view.list",
  grid: "demo.view.grid",
  board: "demo.view.board",
};

function Menus() {
  const t = useT();
  const intl = useIntl();
  const [sort, setSort] = useState<Sort>("newest");
  const [view, setView] = useState<View>("list");
  return (
    <div className="pg-action-cards pg-menu-room">
      <ActionCardMenu
        preview={<ListOrdered />}
        label={t(SORT_LABEL[sort])}
        aria-label={intl.formatMessage(
          { id: "demo.actionCard.sortLabel" },
          { order: t(SORT_LABEL[sort]) },
        )}
      >
        <DropdownRadioGroup
          label={t("demo.sortBy")}
          value={sort}
          onValueChange={(value: Sort) => setSort(value)}
        >
          {SORTS.map((value) => (
            <DropdownRadioItem key={value} value={value}>
              {t(SORT_LABEL[value])}
            </DropdownRadioItem>
          ))}
        </DropdownRadioGroup>
      </ActionCardMenu>
      <ActionCardMenu
        preview={view === "list" ? <Rows3 /> : <LayoutGrid />}
        label={t(VIEW_LABEL[view])}
        aria-label={intl.formatMessage(
          { id: "demo.actionCard.viewLabel" },
          { view: t(VIEW_LABEL[view]) },
        )}
      >
        <DropdownRadioGroup
          label={t("demo.view")}
          value={view}
          onValueChange={(value: View) => setView(value)}
        >
          {VIEWS.map((value) => (
            <DropdownRadioItem key={value} value={value}>
              {t(VIEW_LABEL[value])}
            </DropdownRadioItem>
          ))}
        </DropdownRadioGroup>
      </ActionCardMenu>
    </div>
  );
}

export function ActionCardSection() {
  const t = useT();
  const start = useStart();
  return (
    <Section id="action-card" title="section.actionCard.title" lead="section.actionCard.lead">
      <Specimen title="actionCard.actions" caption="actionCard.actions.caption">
        <Actions />
      </Specimen>

      <Specimen title="actionCard.filter" caption="actionCard.filter.caption">
        <Filter />
      </Specimen>

      <Specimen title="actionCard.links" caption="actionCard.links.caption">
        <Links />
      </Specimen>

      <Specimen title="actionCard.media" caption="actionCard.media.caption">
        <Media />
      </Specimen>

      <Specimen title="actionCard.menu" caption="actionCard.menu.caption">
        <Menus />
      </Specimen>

      <Specimen title="actionCard.sizes" caption="actionCard.sizes.caption" layout="stack">
        {ACTION_CARD_SIZES.map((size) => (
          <Row key={size} label={t(SIZE_LABEL[size])}>
            <ActionCard size={size} preview={<NotebookPen />} onClick={start(t("demo.newNote"))}>
              {t("demo.newNote")}
            </ActionCard>
            <ActionCard size={size} preview={<FileText />} selected onClick={() => undefined}>
              {t("demo.chip.kind.notes")}
            </ActionCard>
            <ActionCard
              size={size}
              preview={<Layers />}
              onClick={start(t("demo.actionCard.longLabel"))}
            >
              {t("demo.actionCard.longLabel")}
            </ActionCard>
          </Row>
        ))}
      </Specimen>

      <Specimen title="actionCard.disabled" caption="actionCard.disabled.caption">
        <div className="pg-action-cards">
          <ActionCard preview={<NotebookPen />} disabled onClick={() => undefined}>
            {t("demo.unavailable")}
          </ActionCard>
          <ActionCard preview={<BookOpen />} href="#action-card" disabled>
            {t("demo.chip.archive")}
          </ActionCard>
          <ActionCardMenu preview={<ListOrdered />} label={t("demo.sortBy")} disabled>
            <DropdownRadioGroup label={t("demo.sortBy")} value="newest">
              <DropdownRadioItem value="newest">{t("demo.sort.newest")}</DropdownRadioItem>
            </DropdownRadioGroup>
          </ActionCardMenu>
        </div>
      </Specimen>
    </Section>
  );
}
