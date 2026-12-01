import {
  AlignLeft,
  BookOpen,
  Columns2,
  FileText,
  Layers,
  ListChecks,
  PanelTop,
} from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../components/button";
import { CHOICE_SIZES, Checkbox, CheckboxGroup, type ChoiceSize } from "../components/checkbox";
import { Radio, RadioGroup } from "../components/radio";
import { toast } from "../components/toast/toast";
import type { MessageId } from "../lib/i18n/messages";
import { cue } from "../lib/sound/sound";
import { SIZE_LABEL } from "./ButtonSections";
import { Row, Section, Specimen, useT } from "./Specimen";

const CHOICE_SIZE_LABEL: Record<ChoiceSize, MessageId> = {
  sm: SIZE_LABEL.sm,
  md: SIZE_LABEL.md,
};

const CHAPTERS = ["cells", "genetics", "evolution"] as const;

/** One box ticks every chapter; it shows a dash while only some are ticked. */
function ChapterPicker() {
  const t = useT();
  const [chosen, setChosen] = useState<string[]>(["genetics"]);
  return (
    <CheckboxGroup
      legend={t("demo.chapters.legend")}
      value={chosen}
      onValueChange={setChosen}
      allValues={[...CHAPTERS]}
    >
      <Checkbox parent label={t("demo.chapters.all")} />
      <div className="pg-indent">
        {CHAPTERS.map((chapter) => (
          <Checkbox key={chapter} value={chapter} label={t(`demo.chapters.${chapter}`)} />
        ))}
      </div>
    </CheckboxGroup>
  );
}

/** The days of the week, from Monday, in the reader's language. */
function useWeekdays(): { value: string; label: string }[] {
  const intl = useIntl();
  return useMemo(
    () =>
      ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((value, index) => ({
        value,
        // 5 January 2026 is a Monday.
        label: intl.formatDate(new Date(2026, 0, 5 + index), { weekday: "short" }),
      })),
    [intl],
  );
}

/** Reminders, at least one: each ticked box is submitted; none ticked says what is missing. */
function ReminderForm() {
  const t = useT();
  const [chosen, setChosen] = useState<string[]>([]);
  const [error, setError] = useState<string | undefined>(undefined);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const reminders = new FormData(event.currentTarget).getAll("reminders");
    if (reminders.length === 0) {
      setError(t("demo.remind.required"));
      cue("error", { emphasis: "subtle" });
      return;
    }
    toast({ status: "success", title: t("demo.remind.saved") });
  };
  return (
    <form className="pg-form" noValidate onSubmit={onSubmit}>
      <CheckboxGroup
        legend={t("demo.remind.legend")}
        name="reminders"
        value={chosen}
        onValueChange={(next) => {
          setChosen(next);
          if (next.length > 0) setError(undefined);
        }}
        {...(error ? { error } : {})}
      >
        <Checkbox value="deadlines" label={t("demo.remind.deadlines")} />
        <Checkbox value="reading" label={t("demo.remind.reading")} />
        <Checkbox value="exams" label={t("demo.remind.exams")} />
      </CheckboxGroup>
      <Checkbox name="weekly" value="yes" label={t("demo.remind.weekly")} />
      <Button type="submit" variant="primary">
        {t("demo.remind.save")}
      </Button>
    </form>
  );
}

export function CheckboxSection() {
  const t = useT();
  const days = useWeekdays();
  return (
    <Section id="checkbox" title="section.checkbox.title" lead="section.checkbox.lead">
      <Specimen title="checkbox.default">
        <Checkbox
          label={t("demo.deadlines.label")}
          description={t("demo.deadlines.description")}
          defaultChecked
        />
      </Specimen>

      <Specimen title="checkbox.sizes" caption="checkbox.sizes.caption" layout="stack">
        {CHOICE_SIZES.toReversed().map((size) => (
          <Row key={size} label={t(CHOICE_SIZE_LABEL[size])}>
            <Checkbox size={size} label={t("demo.pageNumbers")} defaultChecked />
            <Checkbox size={size} label={t("demo.deadlines.label")} />
          </Row>
        ))}
      </Specimen>

      <Specimen title="checkbox.cards" caption="checkbox.cards.caption" layout="start">
        <CheckboxGroup legend={t("demo.pack.legend")} variant="cards" defaultValue={["summary"]}>
          <Checkbox
            value="summary"
            icon={<FileText />}
            label={t("demo.pack.summary")}
            description={t("demo.pack.summary.description")}
          />
          <Checkbox
            value="terms"
            icon={<BookOpen />}
            label={t("demo.pack.terms")}
            description={t("demo.pack.terms.description")}
          />
          <Checkbox
            value="questions"
            icon={<ListChecks />}
            label={t("demo.pack.questions")}
            description={t("demo.pack.questions.description")}
          />
          <Checkbox
            value="flashcards"
            icon={<Layers />}
            label={t("demo.pack.flashcards")}
            description={t("demo.pack.flashcards.description")}
            disabled
          />
        </CheckboxGroup>
      </Specimen>

      <Specimen title="checkbox.states" layout="stack">
        <Row label={t("checkbox.state.unchecked")}>
          <Checkbox label={t("demo.pageNumbers")} />
        </Row>
        <Row label={t("checkbox.state.checked")}>
          <Checkbox label={t("demo.pageNumbers")} defaultChecked />
        </Row>
        <Row label={t("checkbox.state.indeterminate")}>
          <Checkbox label={t("demo.chapters.all")} indeterminate />
        </Row>
        <Row label={t("field.state.invalid")}>
          <Checkbox label={t("demo.terms.label")} required error={t("demo.terms.required")} />
        </Row>
        <Row label={t("field.state.disabled")}>
          <Checkbox label={t("demo.pageNumbers")} disabled />
        </Row>
        <Row label={t("checkbox.state.disabledChecked")}>
          <Checkbox label={t("demo.pageNumbers")} defaultChecked disabled />
        </Row>
        <Row label={t("field.state.readOnly")}>
          <Checkbox label={t("demo.pageNumbers")} defaultChecked readOnly />
        </Row>
        <Row label={t("checkbox.state.unlabelled")}>
          <Checkbox aria-label={t("demo.pageNumbers")} />
        </Row>
      </Specimen>

      <Specimen
        title="checkbox.labelPosition"
        caption="checkbox.labelPosition.caption"
        layout="stack"
      >
        <Row label={t("checkbox.labelPosition.end")}>
          <Checkbox label={t("demo.pageNumbers")} defaultChecked />
        </Row>
        <Row label={t("checkbox.labelPosition.start")}>
          <div className="pg-narrow">
            <Checkbox label={t("demo.pageNumbers")} labelPosition="start" defaultChecked />
          </div>
        </Row>
      </Specimen>

      <Specimen title="checkbox.group" caption="checkbox.group.caption" layout="start">
        <CheckboxGroup legend={t("demo.remind.legend")} defaultValue={["deadlines", "exams"]}>
          <Checkbox value="deadlines" label={t("demo.remind.deadlines")} />
          <Checkbox value="reading" label={t("demo.remind.reading")} />
          <Checkbox value="exams" label={t("demo.remind.exams")} />
        </CheckboxGroup>
      </Specimen>

      <Specimen title="checkbox.selectAll" caption="checkbox.selectAll.caption" layout="start">
        <ChapterPicker />
      </Specimen>

      <Specimen title="checkbox.horizontal" caption="checkbox.horizontal.caption" layout="start">
        <CheckboxGroup
          legend={t("demo.days.legend")}
          orientation="horizontal"
          defaultValue={["mon", "wed", "thu"]}
        >
          {days.map((day) => (
            <Checkbox key={day.value} value={day.value} label={day.label} />
          ))}
        </CheckboxGroup>
      </Specimen>

      <Specimen title="checkbox.form" caption="checkbox.form.caption">
        <ReminderForm />
      </Specimen>
    </Section>
  );
}

const LENGTHS = ["short", "balanced", "detailed"] as const;
const DIFFICULTIES = ["easy", "medium", "hard"] as const;
const TEXT_SIZES = ["small", "medium", "large"] as const;
type TextSize = (typeof TEXT_SIZES)[number];

function isTextSize(value: string): value is TextSize {
  return (TEXT_SIZES as readonly string[]).includes(value);
}

/** The answer-length choice, with a description under each option. */
function LengthChoices() {
  const t = useT();
  return LENGTHS.map((length) => (
    <Radio
      key={length}
      value={length}
      label={t(`demo.length.${length}`)}
      description={t(`demo.length.${length}.description`)}
    />
  ));
}

/** A text size held by the page, which changes the passage beside it. */
function TextSizeChoice() {
  const t = useT();
  const [size, setSize] = useState<TextSize>("medium");
  return (
    <div className="pg-reading">
      <RadioGroup
        legend={t("demo.textSize")}
        value={size}
        onValueChange={(next) => {
          if (isTextSize(next)) setSize(next);
        }}
      >
        {TEXT_SIZES.map((option) => (
          <Radio key={option} value={option} label={t(`demo.textSize.${option}`)} />
        ))}
      </RadioGroup>
      <article className="pg-reading-page" data-size={size}>
        <h4>{t("demo.reading.title")}</h4>
        <p>{t("demo.reading.body")}</p>
      </article>
    </div>
  );
}

/** A required choice: submitting with nothing chosen says what is missing. */
function DifficultyForm() {
  const t = useT();
  const intl = useIntl();
  const [error, setError] = useState<string | undefined>(undefined);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const level = new FormData(event.currentTarget).get("difficulty");
    const chosen = DIFFICULTIES.find((difficulty) => difficulty === level);
    if (!chosen) {
      setError(t("demo.difficulty.required"));
      cue("error", { emphasis: "subtle" });
      return;
    }
    toast({
      status: "success",
      title: intl.formatMessage(
        { id: "demo.difficulty.started" },
        { level: t(`demo.difficulty.${chosen}`) },
      ),
    });
  };
  return (
    <form className="pg-form" noValidate onSubmit={onSubmit}>
      <RadioGroup
        legend={t("demo.difficulty.legend")}
        name="difficulty"
        orientation="horizontal"
        required
        onValueChange={() => setError(undefined)}
        {...(error ? { error } : {})}
      >
        {DIFFICULTIES.map((difficulty) => (
          <Radio key={difficulty} value={difficulty} label={t(`demo.difficulty.${difficulty}`)} />
        ))}
      </RadioGroup>
      <Button type="submit" variant="primary">
        {t("demo.difficulty.start")}
      </Button>
    </form>
  );
}

export function RadioSection() {
  const t = useT();
  return (
    <Section id="radio" title="section.radio.title" lead="section.radio.lead">
      <Specimen title="radio.default" caption="radio.default.caption" layout="start">
        <RadioGroup legend={t("demo.length.legend")} defaultValue="balanced">
          <LengthChoices />
        </RadioGroup>
      </Specimen>

      <Specimen title="radio.sizes" layout="stack">
        {CHOICE_SIZES.toReversed().map((size) => (
          <Row key={size} label={t(CHOICE_SIZE_LABEL[size])}>
            <RadioGroup
              aria-label={t("demo.difficulty.legend")}
              size={size}
              orientation="horizontal"
              defaultValue="medium"
            >
              {DIFFICULTIES.map((difficulty) => (
                <Radio
                  key={difficulty}
                  value={difficulty}
                  label={t(`demo.difficulty.${difficulty}`)}
                />
              ))}
            </RadioGroup>
          </Row>
        ))}
      </Specimen>

      <Specimen title="radio.cards" caption="radio.cards.caption" layout="start">
        <RadioGroup legend={t("demo.mode.legend")} variant="cards" defaultValue="quiz">
          <Radio
            value="flashcards"
            icon={<Layers />}
            label={t("demo.mode.flashcards")}
            description={t("demo.mode.flashcards.description")}
          />
          <Radio
            value="quiz"
            icon={<ListChecks />}
            label={t("demo.mode.quiz")}
            description={t("demo.mode.quiz.description")}
          />
          <Radio
            value="summary"
            icon={<FileText />}
            label={t("demo.mode.summary")}
            description={t("demo.mode.summary.description")}
          />
        </RadioGroup>
      </Specimen>

      <Specimen title="radio.rows" caption="radio.rows.caption">
        <div className="pg-narrow">
          <RadioGroup legend={t("demo.layout.legend")} variant="rows" defaultValue="original">
            <Radio
              value="original"
              icon={<PanelTop />}
              label={t("demo.layout.original")}
              description={t("demo.layout.original.description")}
            />
            <Radio
              value="side"
              icon={<Columns2 />}
              label={t("demo.layout.side")}
              description={t("demo.layout.side.description")}
            />
            <Radio
              value="focus"
              icon={<AlignLeft />}
              label={t("demo.layout.focus")}
              description={t("demo.layout.focus.description")}
            />
          </RadioGroup>
        </div>
      </Specimen>

      <Specimen title="radio.horizontal" layout="start">
        <RadioGroup
          legend={t("demo.difficulty.legend")}
          orientation="horizontal"
          defaultValue="easy"
        >
          {DIFFICULTIES.map((difficulty) => (
            <Radio key={difficulty} value={difficulty} label={t(`demo.difficulty.${difficulty}`)} />
          ))}
        </RadioGroup>
      </Specimen>

      <Specimen title="radio.states" layout="stack">
        <Row label={t("radio.state.disabledOption")}>
          <RadioGroup
            aria-label={t("demo.length.legend")}
            orientation="horizontal"
            defaultValue="short"
          >
            {LENGTHS.map((length) => (
              <Radio
                key={length}
                value={length}
                label={t(`demo.length.${length}`)}
                disabled={length === "detailed"}
              />
            ))}
          </RadioGroup>
        </Row>
        <Row label={t("radio.state.disabledGroup")}>
          <RadioGroup
            aria-label={t("demo.length.legend")}
            orientation="horizontal"
            defaultValue="balanced"
            disabled
          >
            {LENGTHS.map((length) => (
              <Radio key={length} value={length} label={t(`demo.length.${length}`)} />
            ))}
          </RadioGroup>
        </Row>
        <Row label={t("field.state.readOnly")}>
          <RadioGroup
            aria-label={t("demo.length.legend")}
            orientation="horizontal"
            defaultValue="detailed"
            readOnly
          >
            {LENGTHS.map((length) => (
              <Radio key={length} value={length} label={t(`demo.length.${length}`)} />
            ))}
          </RadioGroup>
        </Row>
        <Row label={t("field.state.invalid")}>
          <RadioGroup
            aria-label={t("demo.difficulty.legend")}
            orientation="horizontal"
            error={t("demo.difficulty.required")}
          >
            {DIFFICULTIES.map((difficulty) => (
              <Radio
                key={difficulty}
                value={difficulty}
                label={t(`demo.difficulty.${difficulty}`)}
              />
            ))}
          </RadioGroup>
        </Row>
      </Specimen>

      <Specimen title="radio.labelPosition" caption="radio.labelPosition.caption">
        <div className="pg-narrow">
          <RadioGroup legend={t("demo.length.legend")} defaultValue="short">
            {LENGTHS.map((length) => (
              <Radio
                key={length}
                value={length}
                label={t(`demo.length.${length}`)}
                labelPosition="start"
              />
            ))}
          </RadioGroup>
        </div>
      </Specimen>

      <Specimen title="radio.controlled" caption="radio.controlled.caption" layout="start">
        <TextSizeChoice />
      </Specimen>

      <Specimen title="radio.form" caption="radio.form.caption">
        <DifficultyForm />
      </Specimen>
    </Section>
  );
}
