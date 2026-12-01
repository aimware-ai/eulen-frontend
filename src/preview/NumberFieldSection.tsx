import { type FormEvent, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../components/button";
import { NUMBER_FIELD_SIZES, NumberField, type NumberFieldSize } from "../components/number-field";
import { toast } from "../components/toast/toast";
import type { MessageId } from "../lib/i18n/messages";
import { cue } from "../lib/sound/sound";
import { SIZE_LABEL } from "./ButtonSections";
import { Row, Section, Specimen, useT } from "./Specimen";

const NUMBER_FIELD_SIZE_LABEL: Record<NumberFieldSize, MessageId> = {
  sm: SIZE_LABEL.sm,
  md: SIZE_LABEL.md,
  lg: SIZE_LABEL.lg,
};

const CARDS = { min: 5, max: 50 } as const;
const GOAL = { min: 5, max: 240 } as const;

/** The page holds the number and puts it into a sentence beside the field. */
function QuizQuestions() {
  const t = useT();
  const intl = useIntl();
  const [count, setCount] = useState<number | null>(10);
  return (
    <div className="pg-narrow">
      <NumberField
        label={t("demo.questions.label")}
        value={count}
        min={1}
        max={100}
        onValueChange={setCount}
      />
      <p className="pg-hint">
        {count === null
          ? t("demo.questions.empty")
          : intl.formatMessage({ id: "demo.questions.summary" }, { count })}
      </p>
    </div>
  );
}

/** A required number: says what is missing when the form is sent, never while typing. */
function GoalForm() {
  const t = useT();
  const intl = useIntl();
  const field = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const minutes = new FormData(event.currentTarget).get("minutes");
    if (typeof minutes !== "string" || minutes === "") {
      setError(t("demo.goal.required"));
      cue("error", { emphasis: "subtle" });
      field.current?.focus();
      return;
    }
    setError(undefined);
    toast({
      status: "success",
      title: intl.formatMessage({ id: "demo.goal.saved" }, { minutes: Number(minutes) }),
    });
  };
  return (
    <form className="pg-form" noValidate onSubmit={onSubmit}>
      <NumberField
        ref={field}
        label={t("demo.goal.label")}
        name="minutes"
        min={GOAL.min}
        max={GOAL.max}
        step={5}
        required
        description={intl.formatMessage({ id: "demo.range" }, GOAL)}
        // A number clears the error as soon as the student gives one.
        onValueChange={() => setError(undefined)}
        {...(error ? { error } : {})}
      />
      <Button type="submit" variant="primary">
        {t("demo.goal.save")}
      </Button>
    </form>
  );
}

export function NumberFieldSection() {
  const t = useT();
  const intl = useIntl();
  const cardsRange = intl.formatMessage({ id: "demo.range" }, CARDS);
  return (
    // Remounted with the language, so the numbers already in the fields take its digits.
    <Section
      key={intl.locale}
      id="number-field"
      title="section.numberField.title"
      lead="section.numberField.lead"
    >
      <Specimen title="numberField.default" caption="numberField.default.caption">
        <div className="pg-narrow">
          <NumberField
            label={t("demo.cards.label")}
            description={cardsRange}
            defaultValue={20}
            {...CARDS}
          />
        </div>
      </Specimen>

      <Specimen title="numberField.sizes" layout="stack">
        {NUMBER_FIELD_SIZES.map((size) => (
          <Row key={size} label={t(NUMBER_FIELD_SIZE_LABEL[size])}>
            <div className="pg-narrow">
              <NumberField
                aria-label={t("demo.cards.label")}
                size={size}
                defaultValue={20}
                {...CARDS}
              />
            </div>
          </Row>
        ))}
      </Specimen>

      <Specimen title="numberField.digits" caption="numberField.digits.caption">
        <div className="pg-narrow">
          <NumberField
            label={t("demo.hours.label")}
            defaultValue={6.5}
            min={0}
            max={168}
            step={0.5}
          />
        </div>
      </Specimen>

      <Specimen title="numberField.noSteppers" caption="numberField.noSteppers.caption">
        <div className="pg-narrow">
          <NumberField
            label={t("demo.page.label")}
            defaultValue={1}
            min={1}
            max={320}
            steppers={false}
          />
        </div>
      </Specimen>

      <Specimen title="numberField.states" layout="stack">
        <Row label={t("field.state.readOnly")}>
          <div className="pg-narrow">
            <NumberField aria-label={t("demo.cards.label")} defaultValue={20} readOnly />
          </div>
        </Row>
        <Row label={t("field.state.disabled")}>
          <div className="pg-narrow">
            <NumberField aria-label={t("demo.cards.label")} defaultValue={20} disabled />
          </div>
        </Row>
        <Row label={t("field.state.invalid")}>
          <div className="pg-narrow">
            <NumberField aria-label={t("demo.goal.label")} error={t("demo.goal.required")} />
          </div>
        </Row>
      </Specimen>

      <Specimen title="numberField.controlled" caption="numberField.controlled.caption">
        <QuizQuestions />
      </Specimen>

      <Specimen title="numberField.form" caption="numberField.form.caption">
        <GoalForm />
      </Specimen>
    </Section>
  );
}
