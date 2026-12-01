import {
  BookmarkPlus,
  BookOpen,
  Copy,
  Ellipsis,
  ExternalLink,
  FolderInput,
  History,
  Link as LinkIcon,
  ListFilter,
  Plus,
  Rows2,
  Rows3,
  Rows4,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useIntl } from "react-intl";
import { BUTTON_SIZES, type ButtonVariant } from "../components/button";
import {
  Dropdown,
  DropdownCheckboxItem,
  DropdownContent,
  type DropdownContentProps,
  DropdownGroup,
  DropdownItem,
  DropdownLinkItem,
  DropdownRadioGroup,
  DropdownRadioItem,
  DropdownSeparator,
  DropdownSub,
  DropdownSubTrigger,
  DropdownTrigger,
} from "../components/dropdown";
import { toast } from "../components/toast/toast";
import { SIZE_LABEL, VARIANT_LABEL } from "./ButtonSections";
import { Row, Section, Specimen, useT } from "./Specimen";

/** Shortcuts are shown the way the reader's keyboard labels them. */
const APPLE = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

/** The playground's shortcuts use Alt and Shift with a letter, which browsers leave free. */
function shortcut(letter: string): { shown: string; aria: string } {
  return { shown: APPLE ? `⌥⇧${letter}` : `Alt+Shift+${letter}`, aria: `Alt+Shift+${letter}` };
}

const DUPLICATE = shortcut("D");
const COPY_LINK = shortcut("C");

/** The notes actions, shared by every example that needs a menu of actions. */
function useNoteActions() {
  const t = useT();
  const intl = useIntl();
  return useMemo(() => {
    const name = t("demo.note.title");
    return {
      duplicate: () => toast(intl.formatMessage({ id: "demo.done.duplicated" }, { name })),
      copyLink: () => toast(t("demo.linkCopied")),
      // Moving to the trash is undoable, so it is not confirmed first (CLAUDE.md §4.3).
      trash: () =>
        toast({
          title: intl.formatMessage({ id: "demo.done.trashed" }, { name }),
          action: { label: t("demo.undo"), onAction: () => toast(t("demo.done.restored")) },
        }),
    };
  }, [t, intl]);
}

/** The shortcuts shown in the actions menu work anywhere on the page, as the menu says. */
function useShortcuts(actions: ReturnType<typeof useNoteActions>) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) return;
      if (event.code === "KeyD") actions.duplicate();
      else if (event.code === "KeyC") actions.copyLink();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [actions]);
}

function ActionRows({ shortcuts = false }: { shortcuts?: boolean }) {
  const t = useT();
  const actions = useNoteActions();
  return (
    <>
      <DropdownItem
        icon={<Copy />}
        onClick={actions.duplicate}
        {...(shortcuts ? { shortcut: DUPLICATE.shown, "aria-keyshortcuts": DUPLICATE.aria } : {})}
      >
        {t("demo.duplicate")}
      </DropdownItem>
      <DropdownItem
        icon={<LinkIcon />}
        onClick={actions.copyLink}
        {...(shortcuts ? { shortcut: COPY_LINK.shown, "aria-keyshortcuts": COPY_LINK.aria } : {})}
      >
        {t("demo.copyLink")}
      </DropdownItem>
      <DropdownSeparator />
      <DropdownItem variant="destructive" icon={<Trash2 />} onClick={actions.trash}>
        {t("demo.moveToTrash")}
      </DropdownItem>
    </>
  );
}

function ActionsMenu({
  label,
  variant,
  size,
  disabled,
  fullWidth,
  content,
}: {
  label: string;
  variant?: ButtonVariant;
  size?: (typeof BUTTON_SIZES)[number];
  disabled?: boolean;
  fullWidth?: boolean;
  content?: Omit<DropdownContentProps, "children">;
}) {
  return (
    <Dropdown>
      <DropdownTrigger
        {...(variant ? { variant } : {})}
        {...(size ? { size } : {})}
        {...(disabled ? { disabled } : {})}
        {...(fullWidth ? { fullWidth } : {})}
      >
        {label}
      </DropdownTrigger>
      <DropdownContent {...content}>
        <ActionRows />
      </DropdownContent>
    </Dropdown>
  );
}

function NoteCard() {
  const t = useT();
  const actions = useNoteActions();
  useShortcuts(actions);
  return (
    <article className="pg-card">
      <div className="pg-card-text">
        <h4 dir="auto">{t("demo.note.title")}</h4>
        <p dir="auto">{t("demo.note.meta")}</p>
      </div>
      <Dropdown>
        <DropdownTrigger iconOnly label={t("demo.note.more")} variant="ghost" size="sm">
          <Ellipsis />
        </DropdownTrigger>
        <DropdownContent align="end">
          <DropdownItem
            icon={<Copy />}
            shortcut={DUPLICATE.shown}
            aria-keyshortcuts={DUPLICATE.aria}
            onClick={actions.duplicate}
          >
            {t("demo.duplicate")}
          </DropdownItem>
          <DropdownItem
            icon={<LinkIcon />}
            shortcut={COPY_LINK.shown}
            aria-keyshortcuts={COPY_LINK.aria}
            onClick={actions.copyLink}
          >
            {t("demo.copyLink")}
          </DropdownItem>
          <DropdownLinkItem
            icon={<ExternalLink />}
            href="#dropdown"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("demo.openNewTab")}
          </DropdownLinkItem>
          <DropdownItem icon={<History />} disabled>
            {t("demo.restoreVersion")}
          </DropdownItem>
          <DropdownSeparator />
          <DropdownItem variant="destructive" icon={<Trash2 />} onClick={actions.trash}>
            {t("demo.moveToTrash")}
          </DropdownItem>
        </DropdownContent>
      </Dropdown>
    </article>
  );
}

type Sort = "newest" | "oldest" | "title";

function ViewMenu() {
  const t = useT();
  const [shown, setShown] = useState({ sources: true, pages: false, highlights: true });
  const [sort, setSort] = useState<Sort>("newest");
  const toggle = (key: keyof typeof shown) => (checked: boolean) =>
    setShown((current) => ({ ...current, [key]: checked }));
  return (
    <Dropdown>
      <DropdownTrigger leadingIcon={<ListFilter />}>{t("demo.viewOptions")}</DropdownTrigger>
      <DropdownContent>
        <DropdownGroup label={t("demo.show")}>
          <DropdownCheckboxItem checked={shown.sources} onCheckedChange={toggle("sources")}>
            {t("demo.show.sources")}
          </DropdownCheckboxItem>
          <DropdownCheckboxItem checked={shown.pages} onCheckedChange={toggle("pages")}>
            {t("demo.show.pages")}
          </DropdownCheckboxItem>
          <DropdownCheckboxItem checked={shown.highlights} onCheckedChange={toggle("highlights")}>
            {t("demo.show.highlights")}
          </DropdownCheckboxItem>
        </DropdownGroup>
        <DropdownSeparator />
        <DropdownRadioGroup
          label={t("demo.sortBy")}
          value={sort}
          onValueChange={(value: Sort) => setSort(value)}
        >
          <DropdownRadioItem value="newest">{t("demo.sort.newest")}</DropdownRadioItem>
          <DropdownRadioItem value="oldest">{t("demo.sort.oldest")}</DropdownRadioItem>
          <DropdownRadioItem value="title">{t("demo.sort.title")}</DropdownRadioItem>
        </DropdownRadioGroup>
      </DropdownContent>
    </Dropdown>
  );
}

const COURSES = ["demo.course.biology", "demo.course.chemistry", "demo.course.statistics"] as const;
const COLLECTIONS = ["demo.collection.exam", "demo.collection.reading"] as const;

function OrganizeMenu() {
  const t = useT();
  const intl = useIntl();
  const [pinned, setPinned] = useState(false);
  return (
    <Dropdown>
      <DropdownTrigger leadingIcon={<FolderInput />}>{t("demo.organize")}</DropdownTrigger>
      <DropdownContent>
        <DropdownSub>
          <DropdownSubTrigger icon={<FolderInput />}>{t("demo.moveTo")}</DropdownSubTrigger>
          <DropdownContent>
            <DropdownGroup label={t("demo.courses")}>
              {COURSES.map((course) => (
                <DropdownItem
                  key={course}
                  onClick={() =>
                    toast(intl.formatMessage({ id: "demo.done.moved" }, { place: t(course) }))
                  }
                >
                  {t(course)}
                </DropdownItem>
              ))}
            </DropdownGroup>
          </DropdownContent>
        </DropdownSub>
        <DropdownSub>
          <DropdownSubTrigger icon={<BookmarkPlus />}>
            {t("demo.addToCollection")}
          </DropdownSubTrigger>
          <DropdownContent>
            {COLLECTIONS.map((collection) => (
              <DropdownItem
                key={collection}
                inset
                onClick={() =>
                  toast(intl.formatMessage({ id: "demo.done.added" }, { place: t(collection) }))
                }
              >
                {t(collection)}
              </DropdownItem>
            ))}
            <DropdownSeparator />
            <DropdownItem icon={<Plus />} onClick={() => toast(t("demo.done.collection"))}>
              {t("demo.newCollection")}
            </DropdownItem>
          </DropdownContent>
        </DropdownSub>
        <DropdownSeparator />
        <DropdownCheckboxItem inset checked={pinned} onCheckedChange={setPinned}>
          {t("demo.pinToTop")}
        </DropdownCheckboxItem>
      </DropdownContent>
    </Dropdown>
  );
}

type TextSize = "small" | "medium" | "large";
type Spacing = "compact" | "comfortable" | "roomy";

function ReadingMenu() {
  const t = useT();
  const [size, setSize] = useState<TextSize>("medium");
  const [spacing, setSpacing] = useState<Spacing>("comfortable");
  const [summary, setSummary] = useState(true);
  return (
    <div className="pg-reading">
      <Dropdown>
        <DropdownTrigger leadingIcon={<BookOpen />}>{t("demo.reading")}</DropdownTrigger>
        <DropdownContent width="16rem">
          <DropdownRadioGroup
            variant="segmented"
            label={t("demo.textSize")}
            value={size}
            onValueChange={(value: TextSize) => setSize(value)}
          >
            <DropdownRadioItem value="small">{t("demo.textSize.small")}</DropdownRadioItem>
            <DropdownRadioItem value="medium">{t("demo.textSize.medium")}</DropdownRadioItem>
            <DropdownRadioItem value="large">{t("demo.textSize.large")}</DropdownRadioItem>
          </DropdownRadioGroup>
          <DropdownRadioGroup
            variant="segmented"
            label={t("demo.spacing")}
            value={spacing}
            onValueChange={(value: Spacing) => setSpacing(value)}
          >
            <DropdownRadioItem
              value="compact"
              icon={<Rows4 />}
              aria-label={t("demo.spacing.compact")}
              label={t("demo.spacing.compact")}
            />
            <DropdownRadioItem
              value="comfortable"
              icon={<Rows3 />}
              aria-label={t("demo.spacing.comfortable")}
              label={t("demo.spacing.comfortable")}
            />
            <DropdownRadioItem
              value="roomy"
              icon={<Rows2 />}
              aria-label={t("demo.spacing.roomy")}
              label={t("demo.spacing.roomy")}
            />
          </DropdownRadioGroup>
          <DropdownSeparator />
          <DropdownCheckboxItem checked={summary} onCheckedChange={setSummary}>
            {t("demo.showSummary")}
          </DropdownCheckboxItem>
        </DropdownContent>
      </Dropdown>
      <div className="pg-reading-page" data-size={size} data-spacing={spacing}>
        <h4 dir="auto">{t("demo.reading.title")}</h4>
        {summary ? (
          <p className="pg-reading-summary" dir="auto">
            {t("demo.reading.summary")}
          </p>
        ) : null}
        <p dir="auto">{t("demo.reading.body")}</p>
      </div>
    </div>
  );
}

const TRIGGER_VARIANTS: readonly ButtonVariant[] = ["outline", "secondary", "ghost", "primary"];

export function DropdownSection() {
  const t = useT();
  return (
    <Section id="dropdown" title="section.dropdown.title" lead="section.dropdown.lead">
      <Specimen title="dropdown.actions" caption="dropdown.actions.caption">
        <NoteCard />
      </Specimen>

      <Specimen title="dropdown.checked" caption="dropdown.checked.caption">
        <ViewMenu />
      </Specimen>

      <Specimen title="dropdown.submenus" caption="dropdown.submenus.caption">
        <div className="pg-menu-room">
          <OrganizeMenu />
        </div>
      </Specimen>

      <Specimen title="dropdown.segmented" caption="dropdown.segmented.caption">
        <ReadingMenu />
      </Specimen>

      <Specimen title="dropdown.triggers" layout="stack">
        {TRIGGER_VARIANTS.map((variant) => (
          <Row key={variant} label={t(VARIANT_LABEL[variant])}>
            <ActionsMenu label={t("demo.actions")} variant={variant} />
          </Row>
        ))}
        <Row label={t("dropdown.iconOnly")}>
          <Dropdown>
            <DropdownTrigger iconOnly label={t("demo.note.more")}>
              <Ellipsis />
            </DropdownTrigger>
            <DropdownContent>
              <ActionRows shortcuts />
            </DropdownContent>
          </Dropdown>
        </Row>
        <Row label={t("dropdown.disabled")}>
          <ActionsMenu label={t("demo.actions")} disabled />
        </Row>
      </Specimen>

      <Specimen title="dropdown.sizes" layout="stack">
        {BUTTON_SIZES.map((size) => (
          <Row key={size} label={t(SIZE_LABEL[size])}>
            <ActionsMenu label={t("demo.actions")} size={size} />
          </Row>
        ))}
      </Specimen>

      <Specimen title="dropdown.placement" caption="dropdown.placement.caption">
        <ActionsMenu label={t("dropdown.placement.start")} content={{ align: "start" }} />
        <ActionsMenu label={t("dropdown.placement.end")} content={{ align: "end" }} />
        <ActionsMenu label={t("dropdown.placement.top")} content={{ side: "top" }} />
      </Specimen>

      <Specimen title="dropdown.width" caption="dropdown.width.caption">
        <div className="pg-narrow">
          <ActionsMenu label={t("demo.actions")} fullWidth content={{ width: "trigger" }} />
        </div>
      </Specimen>
    </Section>
  );
}
