import { BookOpen, Check, FileText, Layers, Plus } from "lucide-react";
import { type MouseEvent, useState } from "react";
import { useIntl } from "react-intl";
import { CHIP_SIZES, Chip, ChipGroup, type ChipSize } from "../components/chip";
import { toast } from "../components/toast/toast";
import type { MessageId } from "../lib/i18n/messages";
import { SIZE_LABEL } from "./ButtonSections";
import { Row, Section, Specimen, useT } from "./Specimen";

const CHIP_SIZE_LABEL: Record<ChipSize, MessageId> = {
  sm: SIZE_LABEL.sm,
  md: SIZE_LABEL.md,
  lg: SIZE_LABEL.lg,
};

/** A toggle chip that holds its own state. */
function Toggle({ label, initial = false }: { label: string; initial?: boolean }) {
  const [on, setOn] = useState(initial);
  return (
    <Chip selected={on} onClick={() => setOn(!on)}>
      {label}
    </Chip>
  );
}

export type Kind = "all" | "notes" | "flashcards" | "summaries";

export const ITEMS: readonly { title: MessageId; kind: Exclude<Kind, "all"> }[] = [
  { title: "demo.chip.item.cell", kind: "notes" },
  { title: "demo.chip.item.enzymes", kind: "flashcards" },
  { title: "demo.chip.item.chapter4", kind: "summaries" },
  { title: "demo.chip.item.membranes", kind: "notes" },
  { title: "demo.chip.item.terms", kind: "flashcards" },
];

export const KINDS: readonly { value: Kind; label: MessageId }[] = [
  { value: "all", label: "demo.chip.kind.all" },
  { value: "notes", label: "demo.chip.kind.notes" },
  { value: "flashcards", label: "demo.chip.kind.flashcards" },
  { value: "summaries", label: "demo.chip.kind.summaries" },
];

/** One filter at a time narrows a real list; the count of what is shown is announced. */
function LibraryFilter() {
  const t = useT();
  const intl = useIntl();
  const [kind, setKind] = useState<Kind>("all");
  const shown = ITEMS.filter((item) => kind === "all" || item.kind === kind);
  return (
    <div className="pg-filter">
      <ChipGroup aria-label={t("demo.chip.filterLabel")}>
        {KINDS.map(({ value, label }) => (
          <Chip key={value} size="lg" selected={kind === value} onClick={() => setKind(value)}>
            {t(label)}
          </Chip>
        ))}
      </ChipGroup>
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

const TAG_POOL: readonly MessageId[] = [
  "demo.chip.tag.biology",
  "demo.chip.tag.exam",
  "demo.chip.tag.lecture",
  "demo.chip.tag.revision",
  "demo.chip.tag.lab",
];

/** Tags you can remove, with an undo, and an action chip that adds the next one. */
function Tags() {
  const t = useT();
  const intl = useIntl();
  const [tags, setTags] = useState<MessageId[]>(TAG_POOL.slice(0, 3));
  const next = TAG_POOL.find((tag) => !tags.includes(tag));

  const remove = (tag: MessageId) => {
    setTags(tags.filter((item) => item !== tag));
    // Undo brings back this tag alone, in its place in the list, whatever was removed since.
    const restore = (current: MessageId[]) =>
      current.includes(tag)
        ? current
        : TAG_POOL.filter((item) => item === tag || current.includes(item));
    toast({
      title: intl.formatMessage({ id: "demo.chip.removed" }, { tag: t(tag) }),
      action: { label: t("demo.chip.undo"), onAction: () => setTags(restore) },
    });
  };

  return (
    <ChipGroup aria-label={t("demo.chip.tagsLabel")}>
      {tags.map((tag) => (
        <Chip key={tag} onRemove={() => remove(tag)}>
          {t(tag)}
        </Chip>
      ))}
      <Chip
        variant="outline"
        leadingIcon={<Plus />}
        disabled={next === undefined}
        onClick={() => {
          if (next) setTags([...tags, next]);
        }}
      >
        {t("demo.chip.addTag")}
      </Chip>
    </ChipGroup>
  );
}

const SECTIONS: readonly { value: string; label: MessageId; icon: typeof BookOpen }[] = [
  { value: "notes", label: "demo.chip.kind.notes", icon: FileText },
  { value: "flashcards", label: "demo.chip.kind.flashcards", icon: Layers },
  { value: "reading", label: "demo.chip.reading", icon: BookOpen },
];

/** Links that mark the page you are on; the playground keeps you here and moves the mark. */
function SectionLinks() {
  const t = useT();
  const [current, setCurrent] = useState("notes");
  return (
    <ChipGroup aria-label={t("demo.chip.sectionsLabel")}>
      {SECTIONS.map(({ value, label, icon: Icon }) => (
        <Chip
          key={value}
          href="#chip"
          selected={current === value}
          leadingIcon={current === value ? <Icon /> : undefined}
          onClick={(event: MouseEvent<HTMLAnchorElement>) => {
            event.preventDefault();
            setCurrent(value);
          }}
        >
          {t(label)}
        </Chip>
      ))}
      <Chip href="#chip" disabled>
        {t("demo.chip.archive")}
      </Chip>
    </ChipGroup>
  );
}

export function ChipSection() {
  const t = useT();
  const intl = useIntl();
  return (
    <Section id="chip" title="section.chip.title" lead="section.chip.lead">
      <Specimen title="chip.variants" caption="chip.variants.caption">
        <Chip>{t("demo.chip.tag.biology")}</Chip>
        <Chip variant="outline">{t("demo.chip.chapter")}</Chip>
        <Toggle label={t("chip.selected")} initial />
        <Chip uppercase>{t("demo.chip.new")}</Chip>
      </Specimen>

      <Specimen title="chip.sizes" caption="chip.sizes.caption" layout="stack">
        {CHIP_SIZES.map((size) => (
          <Row key={size} label={t(CHIP_SIZE_LABEL[size])}>
            <Chip size={size}>{t("demo.chip.tag.biology")}</Chip>
            <Chip size={size} variant="outline" leadingIcon={<FileText />}>
              {t("demo.chip.kind.notes")}
            </Chip>
            <Chip size={size} selected onClick={() => undefined}>
              {t("chip.selected")}
            </Chip>
          </Row>
        ))}
      </Specimen>

      <Specimen title="chip.shimmer" caption="chip.shimmer.caption">
        <ChipGroup joined aria-label={t("demo.chip.addedLabel")}>
          <Chip uppercase shimmer>
            {t("demo.chip.new")}
          </Chip>
          <Chip variant="outline" uppercase>
            {intl.formatMessage({ id: "demo.chip.daysAgo" }, { count: 2 })}
          </Chip>
        </ChipGroup>
        <Chip shimmer leadingIcon={<FileText />}>
          {t("demo.chip.readingFile")}
        </Chip>
        <Chip variant="outline" shimmer>
          {t("demo.chip.summarizing")}
        </Chip>
      </Specimen>

      <Specimen title="chip.filters" caption="chip.filters.caption" layout="stack">
        <LibraryFilter />
        <Row label={t("demo.chip.subjects")}>
          <ChipGroup aria-label={t("demo.chip.subjects")}>
            <SubjectToggle label={t("demo.chip.tag.biology")} initial />
            <SubjectToggle label={t("demo.chip.chemistry")} />
            <SubjectToggle label={t("demo.chip.physics")} />
          </ChipGroup>
        </Row>
      </Specimen>

      <Specimen title="chip.removable" caption="chip.removable.caption">
        <Tags />
      </Specimen>

      <Specimen title="chip.links" caption="chip.links.caption">
        <SectionLinks />
      </Specimen>

      <Specimen title="chip.states" layout="stack">
        <Row label={t("chip.state.static")}>
          <Chip>{t("demo.chip.tag.biology")}</Chip>
          <Chip variant="outline">{t("demo.chip.tag.biology")}</Chip>
        </Row>
        <Row label={t("chip.state.off")}>
          <Toggle label={t("demo.chip.tag.biology")} />
          <Chip variant="outline" selected={false} onClick={() => undefined}>
            {t("demo.chip.tag.biology")}
          </Chip>
        </Row>
        <Row label={t("chip.selected")}>
          <Toggle label={t("demo.chip.tag.biology")} initial />
        </Row>
        <Row label={t("field.state.disabled")}>
          <Chip selected={false} disabled onClick={() => undefined}>
            {t("demo.chip.tag.biology")}
          </Chip>
          <Chip variant="outline" selected={false} disabled onClick={() => undefined}>
            {t("demo.chip.tag.biology")}
          </Chip>
          <Chip selected disabled onClick={() => undefined}>
            {t("demo.chip.tag.biology")}
          </Chip>
        </Row>
        <Row label={t("chip.state.disabledLink")}>
          <Chip href="#chip" disabled>
            {t("demo.chip.archive")}
          </Chip>
        </Row>
      </Specimen>
    </Section>
  );
}

/** A subject that is on or off on its own; a check repeats "on" in a second way. */
function SubjectToggle({ label, initial = false }: { label: string; initial?: boolean }) {
  const [on, setOn] = useState(initial);
  return (
    <Chip
      variant="outline"
      selected={on}
      leadingIcon={on ? <Check strokeWidth={2.5} /> : undefined}
      onClick={() => setOn(!on)}
    >
      {label}
    </Chip>
  );
}
