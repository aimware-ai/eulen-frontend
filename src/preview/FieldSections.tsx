import { Link2, Mail, Search } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../components/button";
import { INPUT_SIZES, Input, type InputSize } from "../components/input";
import { SearchField } from "../components/search-field";
import { TEXTAREA_SIZES, Textarea } from "../components/textarea";
import { toast } from "../components/toast/toast";
import type { MessageId } from "./messages";
import { cue } from "../lib/sound/sound";
import { SIZE_LABEL } from "./ButtonSections";
import { Row, Section, Specimen, useT } from "./Specimen";

const FIELD_SIZE_LABEL: Record<InputSize, MessageId> = {
  sm: SIZE_LABEL.sm,
  md: SIZE_LABEL.md,
  lg: SIZE_LABEL.lg,
};

/** Asks for an email address: says what is missing or wrong on submit, never while typing. */
function EmailForm() {
  const t = useT();
  const intl = useIntl();
  const [error, setError] = useState<string | undefined>(undefined);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const field = event.currentTarget.elements.namedItem("email");
    if (!(field instanceof HTMLInputElement)) return;
    const problem = field.validity.valueMissing
      ? t("demo.email.required")
      : field.validity.typeMismatch
        ? t("demo.email.invalid")
        : undefined;
    setError(problem);
    if (problem) {
      cue("error", { emphasis: "subtle" });
      field.focus();
      return;
    }
    toast({
      status: "success",
      title: intl.formatMessage({ id: "demo.email.saved" }, { email: field.value }),
    });
  };
  return (
    <form className="pg-form" noValidate onSubmit={onSubmit}>
      <Input
        label={t("demo.email.label")}
        type="email"
        name="email"
        autoComplete="email"
        dir="ltr"
        placeholder={t("demo.email.placeholder")}
        required
        // A fix clears the error as soon as the student changes the address.
        onValueChange={() => setError(undefined)}
        {...(error ? { error } : {})}
      />
      <Button type="submit" variant="primary">
        {t("demo.email.save")}
      </Button>
    </form>
  );
}

export function InputSection() {
  const t = useT();
  const { locale } = useIntl();
  return (
    // Remounted with the language, so the example text written into fields follows it.
    <Section key={locale} id="input" title="section.input.title" lead="section.input.lead">
      <Specimen title="input.default" caption="input.default.caption">
        <div className="pg-narrow">
          <Input
            label={t("demo.email.label")}
            type="email"
            autoComplete="email"
            dir="ltr"
            placeholder={t("demo.email.placeholder")}
            description={t("demo.email.description")}
          />
        </div>
      </Specimen>

      <Specimen title="input.sizes" layout="stack">
        {INPUT_SIZES.map((size) => (
          <Row key={size} label={t(FIELD_SIZE_LABEL[size])}>
            <div className="pg-narrow">
              <Input
                aria-label={t("demo.searchNotes.label")}
                type="search"
                size={size}
                leadingIcon={<Search />}
                placeholder={t("demo.searchNotes.placeholder")}
              />
            </div>
          </Row>
        ))}
      </Specimen>

      <Specimen title="input.affixes" caption="input.affixes.caption">
        <div className="pg-narrow">
          <Input
            label={t("demo.searchNotes.label")}
            type="search"
            leadingIcon={<Search />}
            placeholder={t("demo.searchNotes.placeholder")}
          />
          <Input
            label={t("demo.link.label")}
            type="url"
            dir="ltr"
            prefix="https://"
            trailingIcon={<Link2 />}
            placeholder={t("demo.link.placeholder")}
          />
          <Input
            label={t("demo.schoolEmail.label")}
            dir="ltr"
            autoComplete="username"
            leadingIcon={<Mail />}
            suffix={t("demo.schoolEmail.domain")}
            placeholder={t("demo.schoolEmail.placeholder")}
          />
        </div>
      </Specimen>

      <Specimen title="input.count" caption="input.count.caption">
        <div className="pg-narrow">
          <Input
            label={t("demo.noteTitle.label")}
            description={t("demo.noteTitle.description")}
            defaultValue={t("demo.noteTitle.value")}
            maxLength={40}
          />
          <Input label={t("demo.deck.label")} placeholder={t("demo.deck.placeholder")} showCount />
        </div>
      </Specimen>

      <Specimen title="input.states" layout="stack">
        <Row label={t("field.state.default")}>
          <div className="pg-narrow">
            <Input aria-label={t("demo.course.label")} placeholder={t("demo.course.placeholder")} />
          </div>
        </Row>
        <Row label={t("field.state.readOnly")}>
          <div className="pg-narrow">
            <Input
              aria-label={t("demo.course.label")}
              defaultValue={t("demo.course.value")}
              readOnly
            />
          </div>
        </Row>
        <Row label={t("field.state.disabled")}>
          <div className="pg-narrow">
            <Input
              aria-label={t("demo.course.label")}
              defaultValue={t("demo.course.value")}
              disabled
            />
          </div>
        </Row>
        <Row label={t("field.state.invalid")}>
          <div className="pg-narrow">
            <Input
              aria-label={t("demo.email.label")}
              type="email"
              dir="ltr"
              defaultValue="name@"
              error={t("demo.email.invalid")}
            />
          </div>
        </Row>
      </Specimen>

      <Specimen title="input.form" caption="input.form.caption">
        <EmailForm />
      </Specimen>
    </Section>
  );
}

export function SearchFieldSection() {
  const t = useT();
  const { locale } = useIntl();
  return (
    // Remounted with the language, so the example text written into fields follows it.
    <Section
      key={locale}
      id="search-field"
      title="section.searchField.title"
      lead="section.searchField.lead"
    >
      <Specimen title="searchField.default" caption="searchField.default.caption">
        <div className="pg-narrow">
          <SearchField
            aria-label={t("demo.searchNotes.label")}
            placeholder={t("demo.searchNotes.placeholder")}
            defaultValue={t("demo.searchNotes.value")}
          />
        </div>
      </Specimen>

      <Specimen title="searchField.sizes" layout="stack">
        {INPUT_SIZES.map((size) => (
          <Row key={size} label={t(FIELD_SIZE_LABEL[size])}>
            <div className="pg-narrow">
              <SearchField
                aria-label={t("demo.searchNotes.label")}
                size={size}
                defaultValue={t("demo.searchNotes.value")}
              />
            </div>
          </Row>
        ))}
      </Specimen>

      <Specimen title="searchField.states" layout="stack">
        <Row label={t("field.state.default")}>
          <div className="pg-narrow">
            <SearchField
              label={t("demo.searchNotes.label")}
              placeholder={t("demo.searchNotes.placeholder")}
            />
          </div>
        </Row>
        <Row label={t("field.state.readOnly")}>
          <div className="pg-narrow">
            <SearchField
              aria-label={t("demo.searchNotes.label")}
              defaultValue={t("demo.searchNotes.value")}
              readOnly
            />
          </div>
        </Row>
        <Row label={t("field.state.disabled")}>
          <div className="pg-narrow">
            <SearchField
              aria-label={t("demo.searchNotes.label")}
              defaultValue={t("demo.searchNotes.value")}
              disabled
            />
          </div>
        </Row>
      </Specimen>
    </Section>
  );
}

const FEEDBACK_MIN = 40;

/** A suggestion box: submits under its name, says when it is too short, and clears with the form. */
function FeedbackForm() {
  const t = useT();
  const intl = useIntl();
  const form = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = new FormData(event.currentTarget).get("suggestion");
    if (typeof text !== "string" || text.trim().length < FEEDBACK_MIN) {
      setError(intl.formatMessage({ id: "demo.feedback.tooShort" }, { min: FEEDBACK_MIN }));
      cue("error", { emphasis: "subtle" });
      return;
    }
    setError(undefined);
    toast({ status: "success", title: t("demo.feedback.sent") });
    form.current?.reset();
  };
  return (
    <form
      ref={form}
      className="pg-form"
      noValidate
      onSubmit={onSubmit}
      onReset={() => setError(undefined)}
    >
      <Textarea
        label={t("demo.feedback.label")}
        name="suggestion"
        minLength={FEEDBACK_MIN}
        maxLength={500}
        required
        autoResize
        {...(error ? { error } : {})}
      />
      <div className="pg-actions">
        <Button type="submit" variant="primary">
          {t("demo.feedback.send")}
        </Button>
        <Button type="reset" variant="ghost">
          {t("demo.feedback.clear")}
        </Button>
      </div>
    </form>
  );
}

export function TextareaSection() {
  const t = useT();
  const intl = useIntl();
  return (
    // Remounted with the language, so the example text written into fields follows it.
    <Section
      key={intl.locale}
      id="textarea"
      title="section.textarea.title"
      lead="section.textarea.lead"
    >
      <Specimen title="textarea.default" caption="textarea.default.caption">
        <div className="pg-narrow">
          <Textarea
            label={t("demo.notes.label")}
            placeholder={t("demo.notes.placeholder")}
            description={t("demo.notes.description")}
          />
        </div>
      </Specimen>

      <Specimen title="textarea.sizes" caption="textarea.sizes.caption" layout="stack">
        {TEXTAREA_SIZES.map((size) => (
          <Row key={size} label={t(FIELD_SIZE_LABEL[size])}>
            <div className="pg-narrow">
              <Textarea
                aria-label={t("demo.notes.label")}
                size={size}
                rows={2}
                placeholder={t("demo.notes.placeholder")}
              />
            </div>
          </Row>
        ))}
      </Specimen>

      <Specimen title="textarea.autoResize" caption="textarea.autoResize.caption">
        <div className="pg-narrow">
          <Textarea
            label={t("demo.message.label")}
            placeholder={t("demo.message.placeholder")}
            rows={1}
            autoResize
          />
        </div>
      </Specimen>

      <Specimen title="textarea.count">
        <div className="pg-narrow">
          <Textarea
            label={t("demo.summary.label")}
            description={t("demo.summary.description")}
            defaultValue={t("demo.summary.value")}
            maxLength={160}
            autoResize
          />
        </div>
      </Specimen>

      <Specimen title="textarea.states" layout="stack">
        <Row label={t("field.state.readOnly")}>
          <div className="pg-narrow">
            <Textarea
              aria-label={t("demo.summary.label")}
              defaultValue={t("demo.summary.value")}
              readOnly
            />
          </div>
        </Row>
        <Row label={t("field.state.disabled")}>
          <div className="pg-narrow">
            <Textarea
              aria-label={t("demo.summary.label")}
              defaultValue={t("demo.summary.value")}
              disabled
            />
          </div>
        </Row>
        <Row label={t("field.state.invalid")}>
          <div className="pg-narrow">
            <Textarea
              aria-label={t("demo.feedback.label")}
              rows={2}
              defaultValue={t("demo.length.short")}
              error={intl.formatMessage({ id: "demo.feedback.tooShort" }, { min: FEEDBACK_MIN })}
            />
          </div>
        </Row>
      </Specimen>

      <Specimen title="textarea.fixed" caption="textarea.fixed.caption">
        <div className="pg-narrow">
          <Textarea
            label={t("demo.abstract.label")}
            defaultValue={t("demo.abstract.value")}
            rows={4}
            resize="none"
          />
        </div>
      </Specimen>

      <Specimen title="textarea.form" caption="textarea.form.caption">
        <FeedbackForm />
      </Specimen>
    </Section>
  );
}
