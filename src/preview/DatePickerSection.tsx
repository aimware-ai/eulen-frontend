import { type FormEvent, useId, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../components/button";
import {
  DATE_PICKER_SIZES,
  DatePicker,
  type DatePickerSize,
  type IsoDate,
} from "../components/date-picker";
import { toast } from "../components/toast/toast";
import { I18nProvider } from "../lib/i18n/I18nProvider";
import { LOCALES, type Locale } from "../lib/i18n/locales";
import type { MessageId } from "../lib/i18n/messages";
import { cue } from "../lib/sound/sound";
import { SIZE_LABEL } from "./ButtonSections";
import { Row, Section, Specimen, useT } from "./Specimen";

const DATE_PICKER_SIZE_LABEL: Record<DatePickerSize, MessageId> = {
  sm: SIZE_LABEL.sm,
  md: SIZE_LABEL.md,
  lg: SIZE_LABEL.lg,
};

/** The date `days` from today in the student's own time zone, so the examples never go stale. */
function isoInDays(days: number): IsoDate {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

const FORMATS: readonly { label: MessageId; format?: Intl.DateTimeFormatOptions }[] = [
  { label: "datePicker.format.medium" },
  { label: "datePicker.format.full", format: { dateStyle: "full" } },
  {
    label: "datePicker.format.numeric",
    format: { year: "numeric", month: "2-digit", day: "2-digit" },
  },
];

/** One language's column: its own messages, digits, direction and first day of the week. */
function LocaleColumn({ date }: { date: IsoDate }) {
  const t = useT();
  return (
    <div className="pg-form">
      {FORMATS.map(({ label, format }) => (
        <DatePicker
          key={label}
          label={t(label)}
          defaultValue={date}
          fullWidth
          {...(format ? { format } : {})}
        />
      ))}
    </div>
  );
}

function FormatsAndLocales() {
  const [date] = useState(() => isoInDays(12));
  return (
    <div className="pg-locales">
      {(["en", "ar"] as const satisfies readonly Locale[]).map((locale) => (
        <div key={locale} lang={locale} dir={LOCALES[locale].dir} className="pg-locale">
          <I18nProvider locale={locale}>
            <LocaleColumn date={date} />
          </I18nProvider>
        </div>
      ))}
    </div>
  );
}

/** A required exam day and an optional break, checked when the form is sent. */
function PlanForm() {
  const t = useT();
  const intl = useIntl();
  const examId = useId();
  const [error, setError] = useState<string | undefined>(undefined);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const exam = new FormData(event.currentTarget).get("exam");
    if (typeof exam !== "string" || exam === "") {
      setError(t("demo.exam.required"));
      cue("error", { emphasis: "subtle" });
      document.getElementById(examId)?.focus();
      return;
    }
    setError(undefined);
    const date = new Intl.DateTimeFormat(intl.locale, {
      dateStyle: "long",
      timeZone: "UTC",
    }).format(new Date(`${exam}T00:00:00Z`));
    toast({ status: "success", title: intl.formatMessage({ id: "demo.plan.saved" }, { date }) });
  };
  return (
    <form className="pg-form" noValidate onSubmit={onSubmit}>
      <DatePicker
        id={examId}
        label={t("demo.exam.label")}
        description={t("demo.exam.description")}
        name="exam"
        required
        min={isoInDays(0)}
        fullWidth
        onValueChange={() => setError(undefined)}
        {...(error ? { error } : {})}
      />
      <DatePicker
        mode="range"
        label={t("demo.studyBreak.label")}
        name="break"
        min={isoInDays(0)}
        fullWidth
      />
      <Button type="submit" variant="primary">
        {t("demo.plan.save")}
      </Button>
    </form>
  );
}

export function DatePickerSection() {
  const t = useT();
  const intl = useIntl();
  const [dates] = useState(() => ({
    exam: isoInDays(12),
    break: { start: isoInDays(20), end: isoInDays(26) },
    today: isoInDays(0),
    limit: isoInDays(30),
  }));
  return (
    // Remounted with the language, so the calendars take its digits and first day of the week.
    <Section
      key={intl.locale}
      id="date-picker"
      title="section.datePicker.title"
      lead="section.datePicker.lead"
    >
      <Specimen title="datePicker.default" caption="datePicker.default.caption">
        <DatePicker label={t("demo.exam.label")} description={t("demo.exam.description")} />
      </Specimen>

      <Specimen title="datePicker.range" caption="datePicker.range.caption">
        <DatePicker mode="range" label={t("demo.studyBreak.label")} defaultValue={dates.break} />
      </Specimen>

      <Specimen title="datePicker.sizes" layout="stack">
        {DATE_PICKER_SIZES.map((size) => (
          <Row key={size} label={t(DATE_PICKER_SIZE_LABEL[size])}>
            <DatePicker size={size} aria-label={t("demo.exam.label")} defaultValue={dates.exam} />
          </Row>
        ))}
      </Specimen>

      <Specimen title="datePicker.formats" caption="datePicker.formats.caption">
        <FormatsAndLocales />
      </Specimen>

      <Specimen title="datePicker.states" layout="stack">
        <Row label={t("field.state.readOnly")}>
          <DatePicker aria-label={t("demo.exam.label")} defaultValue={dates.exam} readOnly />
        </Row>
        <Row label={t("field.state.disabled")}>
          <DatePicker aria-label={t("demo.exam.label")} defaultValue={dates.exam} disabled />
        </Row>
        <Row label={t("field.state.invalid")}>
          <DatePicker aria-label={t("demo.exam.label")} error={t("demo.exam.required")} />
        </Row>
        <Row label={t("datePicker.state.limited")}>
          <DatePicker aria-label={t("demo.exam.label")} min={dates.today} max={dates.limit} />
        </Row>
      </Specimen>

      <Specimen title="datePicker.form" caption="datePicker.form.caption">
        <PlanForm />
      </Specimen>
    </Section>
  );
}
