import { useIntl } from "react-intl";
import { useState } from "react";
import { Button } from "../components/button";
import { SLIDER_SIZES, Slider, type SliderSize } from "../components/slider";
import type { MessageId } from "../lib/i18n/messages";
import { SIZE_LABEL } from "./ButtonSections";
import { Row, Section, Specimen, useT } from "./Specimen";

const SLIDER_SIZE_LABEL: Record<SliderSize, MessageId> = {
  sm: SIZE_LABEL.sm,
  md: SIZE_LABEL.md,
  lg: SIZE_LABEL.lg,
};

const CARDS = { min: 5, max: 50 } as const;
const MINUTES = { style: "unit", unit: "minute", unitDisplay: "long" } as const;
const PERCENT = { style: "percent", maximumFractionDigits: 0 } as const;
const DIFFICULTY: readonly MessageId[] = [
  "demo.difficulty.easy",
  "demo.difficulty.medium",
  "demo.difficulty.hard",
];
const TEXT_SIZE = { min: 0.8, max: 2, step: 0.05, initial: 1 } as const;

/** The page holds the value: the sample text below takes the size the slider sets. */
function TextSize() {
  const t = useT();
  const [scale, setScale] = useState<number>(TEXT_SIZE.initial);
  return (
    <div className="pg-narrow pg-form">
      <Slider
        label={t("demo.textSize.label")}
        value={scale}
        onValueChange={setScale}
        min={TEXT_SIZE.min}
        max={TEXT_SIZE.max}
        step={TEXT_SIZE.step}
        format={PERCENT}
      />
      <p className="pg-text-sample" style={{ fontSize: `calc(1rem * ${scale})` }}>
        {t("demo.textSize.sample")}
      </p>
      <div className="pg-actions">
        <Button
          variant="secondary"
          size="sm"
          disabled={scale === TEXT_SIZE.initial}
          // It disables itself once used: focus stays on it rather than falling to the page.
          focusableWhenDisabled
          onClick={() => setScale(TEXT_SIZE.initial)}
        >
          {t("demo.textSize.reset")}
        </Button>
      </div>
    </div>
  );
}

export function SliderSection() {
  const t = useT();
  const intl = useIntl();
  return (
    <Section id="slider" title="section.slider.title" lead="section.slider.lead">
      <Specimen title="slider.default" caption="slider.default.caption">
        <div className="pg-narrow">
          <Slider
            label={t("demo.cardsSlider.label")}
            description={intl.formatMessage({ id: "demo.range" }, CARDS)}
            defaultValue={20}
            {...CARDS}
          />
        </div>
      </Specimen>

      <Specimen title="slider.sizes" layout="stack">
        {SLIDER_SIZES.map((size) => (
          <Row key={size} label={t(SLIDER_SIZE_LABEL[size])}>
            <div className="pg-narrow">
              <Slider
                size={size}
                label={t("demo.cardsSlider.label")}
                defaultValue={20}
                {...CARDS}
              />
            </div>
          </Row>
        ))}
      </Specimen>

      <Specimen title="slider.range" caption="slider.range.caption">
        <div className="pg-narrow">
          <Slider
            label={t("demo.pages.label")}
            defaultValue={[40, 120]}
            min={1}
            max={320}
            minStepsBetweenValues={1}
          />
        </div>
      </Specimen>

      <Specimen title="slider.format" caption="slider.format.caption" layout="stack">
        <div className="pg-narrow">
          <Slider
            label={t("demo.session.label")}
            defaultValue={25}
            min={5}
            max={90}
            step={5}
            format={MINUTES}
          />
        </div>
        <div className="pg-narrow">
          <Slider
            label={t("demo.textSize.label")}
            defaultValue={1.25}
            min={TEXT_SIZE.min}
            max={TEXT_SIZE.max}
            step={TEXT_SIZE.step}
            format={PERCENT}
          />
        </div>
        <div className="pg-narrow">
          <Slider
            label={t("demo.difficultySlider.label")}
            defaultValue={2}
            min={1}
            max={DIFFICULTY.length}
            largeStep={1}
            getValueText={(value) => {
              const id = DIFFICULTY[value - 1];
              return id ? t(id) : "";
            }}
          />
        </div>
      </Specimen>

      <Specimen title="slider.vertical" caption="slider.vertical.caption">
        <Slider
          orientation="vertical"
          label={t("demo.session.label")}
          defaultValue={25}
          min={5}
          max={90}
          step={5}
          format={MINUTES}
        />
        <Slider
          orientation="vertical"
          label={t("demo.break.label")}
          defaultValue={5}
          min={0}
          max={30}
          format={MINUTES}
        />
      </Specimen>

      <Specimen title="slider.controlled" caption="slider.controlled.caption">
        <TextSize />
      </Specimen>

      <Specimen title="slider.disabled" layout="stack">
        <div className="pg-narrow">
          <Slider label={t("demo.cardsSlider.label")} defaultValue={20} disabled {...CARDS} />
        </div>
        <div className="pg-narrow">
          <Slider
            label={t("demo.pages.label")}
            defaultValue={[40, 120]}
            min={1}
            max={320}
            disabled
          />
        </div>
      </Specimen>
    </Section>
  );
}
