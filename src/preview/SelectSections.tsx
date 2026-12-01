import { ArrowDownUp, FileCode, FileText, FileType, GraduationCap } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../components/button";
import {
  SELECT_SIZES,
  SELECT_VARIANTS,
  Select,
  type SelectOption,
  type SelectOptionGroup,
  type SelectSize,
  type SelectVariant,
} from "../components/select";
import { toast } from "../components/toast/toast";
import type { MessageId } from "../lib/i18n/messages";
import { cue } from "../lib/sound/sound";
import { SIZE_LABEL } from "./ButtonSections";
import { Row, Section, Specimen, useT } from "./Specimen";

const STYLES = ["apa", "mla", "chicago", "harvard", "ieee"] as const;

/** Citation styles keep their own names in both languages. */
function useCitationStyles(): SelectOption[] {
  const t = useT();
  return useMemo(
    () => STYLES.map((style) => ({ value: style, label: t(`demo.style.${style}` as const) })),
    [t],
  );
}

function useFormats(): SelectOption[] {
  const t = useT();
  return useMemo(
    () => [
      {
        value: "pdf",
        label: t("demo.format.pdf"),
        description: t("demo.format.pdf.description"),
        icon: <FileText />,
      },
      {
        value: "word",
        label: t("demo.format.word"),
        description: t("demo.format.word.description"),
        icon: <FileType />,
      },
      {
        value: "markdown",
        label: t("demo.format.markdown"),
        description: t("demo.format.markdown.description"),
        icon: <FileCode />,
      },
      {
        value: "slides",
        label: t("demo.format.slides"),
        description: t("demo.format.slides.description"),
        icon: <FileText />,
        disabled: true,
      },
    ],
    [t],
  );
}

function useCourses(): SelectOptionGroup[] {
  const t = useT();
  return useMemo(
    () => [
      {
        label: t("demo.term.autumn"),
        options: [
          { value: "biology", label: t("demo.course.biology") },
          { value: "chemistry", label: t("demo.course.chemistry") },
          { value: "statistics", label: t("demo.course.statistics") },
        ],
      },
      {
        label: t("demo.term.spring"),
        options: [
          { value: "algebra", label: t("demo.course.algebra") },
          { value: "history", label: t("demo.course.history") },
          { value: "writing", label: t("demo.course.writing") },
        ],
      },
    ],
    [t],
  );
}

/** Every half hour from 06:00 to 22:00, in the reader's own clock and digits. */
function useTimes(): SelectOption[] {
  const intl = useIntl();
  return useMemo(() => {
    const times: SelectOption[] = [];
    for (let minutes = 6 * 60; minutes <= 22 * 60; minutes += 30) {
      const hours = Math.floor(minutes / 60);
      const rest = minutes % 60;
      const value = `${String(hours).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
      times.push({
        value,
        label: intl.formatTime(new Date(2026, 0, 1, hours, rest), { timeStyle: "short" }),
      });
    }
    return times;
  }, [intl]);
}

const VARIANT_LABEL: Record<SelectVariant, MessageId> = {
  outline: "button.variant.outline",
  secondary: "button.variant.secondary",
  ghost: "button.variant.ghost",
};

const SELECT_SIZE_LABEL: Record<SelectSize, MessageId> = {
  sm: SIZE_LABEL.sm,
  md: SIZE_LABEL.md,
  lg: SIZE_LABEL.lg,
};

/** A form that asks for a citation style: it says what is missing on submit, never before. */
function CitationForm() {
  const t = useT();
  const intl = useIntl();
  const styles = useCitationStyles();
  const [style, setStyle] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const chosen = styles.find((option) => option.value === style);
    if (!chosen) {
      setError(t("demo.style.required"));
      cue("error", { emphasis: "subtle" });
      return;
    }
    toast({
      status: "success",
      title: intl.formatMessage({ id: "demo.done.style" }, { style: chosen.label }),
    });
  };
  return (
    <form className="pg-form" noValidate onSubmit={onSubmit}>
      <Select
        label={t("demo.style.label")}
        placeholder={t("demo.style.placeholder")}
        options={styles}
        name="citation-style"
        required
        fullWidth
        value={style}
        onValueChange={(value) => {
          setStyle(value);
          if (value) setError(undefined);
        }}
        {...(error ? { error } : {})}
      />
      <Button type="submit" variant="primary">
        {t("demo.saveStyle")}
      </Button>
    </form>
  );
}

export function SelectSection() {
  const t = useT();
  const styles = useCitationStyles();
  const formats = useFormats();
  const courses = useCourses();
  const times = useTimes();
  const sorts = useMemo(
    () => [
      { value: "newest", label: t("demo.sort.newest") },
      { value: "oldest", label: t("demo.sort.oldest") },
      { value: "title", label: t("demo.sort.title") },
    ],
    [t],
  );

  return (
    <Section id="select" title="section.select.title" lead="section.select.lead">
      <Specimen title="select.default" caption="select.default.caption">
        <div className="pg-narrow">
          <Select
            label={t("demo.style.label")}
            placeholder={t("demo.style.placeholder")}
            description={t("demo.style.description")}
            options={styles}
            fullWidth
          />
        </div>
      </Specimen>

      <Specimen title="select.rich" caption="select.rich.caption">
        <div className="pg-narrow">
          <Select
            label={t("demo.format.label")}
            options={formats}
            defaultValue="pdf"
            leadingIcon={<FileText />}
            fullWidth
          />
        </div>
      </Specimen>

      <Specimen title="select.groups" caption="select.groups.caption">
        <div className="pg-narrow">
          <Select
            label={t("demo.course.label")}
            placeholder={t("demo.course.placeholder")}
            options={courses}
            leadingIcon={<GraduationCap />}
            fullWidth
          />
        </div>
      </Specimen>

      <Specimen title="select.long" caption="select.long.caption">
        <div className="pg-narrow">
          <Select label={t("demo.reminder.label")} options={times} defaultValue="18:00" fullWidth />
        </div>
      </Specimen>

      <Specimen title="select.variants" layout="stack">
        {SELECT_VARIANTS.map((variant) => (
          <Row key={variant} label={t(VARIANT_LABEL[variant])}>
            <Select
              aria-label={t("demo.sortBy")}
              options={sorts}
              defaultValue="newest"
              variant={variant}
              leadingIcon={<ArrowDownUp />}
            />
          </Row>
        ))}
      </Specimen>

      <Specimen title="select.sizes" layout="stack">
        {SELECT_SIZES.map((size) => (
          <Row key={size} label={t(SELECT_SIZE_LABEL[size])}>
            <Select
              aria-label={t("demo.sortBy")}
              options={sorts}
              defaultValue="newest"
              size={size}
            />
          </Row>
        ))}
      </Specimen>

      <Specimen title="select.states" layout="stack">
        <Row label={t("select.state.disabled")}>
          <Select aria-label={t("demo.style.label")} options={styles} defaultValue="apa" disabled />
        </Row>
        <Row label={t("select.state.readOnly")}>
          <Select aria-label={t("demo.style.label")} options={styles} defaultValue="mla" readOnly />
        </Row>
        <Row label={t("select.state.invalid")}>
          <Select
            aria-label={t("demo.style.label")}
            placeholder={t("demo.style.placeholder")}
            options={styles}
            error={t("demo.style.required")}
          />
        </Row>
      </Specimen>

      <Specimen title="select.form" caption="select.form.caption">
        <CitationForm />
      </Specimen>
    </Section>
  );
}
