import { Button } from "../components/button";
import { Kbd } from "../components/kbd";
import { Row, Section, Specimen, useT } from "./Specimen";

/** Digit keys, as printed on the keyboard in either language: legends, not words to translate. */
const DIGIT = { one: "1", two: "2", nine: "9" } as const;

/** Kbd (docs/design/components/Kbd.md): a control's shortcut as a keycap, and the keys alone. */
export function KbdSection() {
  const t = useT();
  const space = t("demo.kbd.key.space");
  const enter = t("demo.kbd.key.enter");
  const escape = t("demo.kbd.key.escape");
  return (
    <Section id="kbd" title="section.kbd.title" lead="section.kbd.lead">
      <Specimen title="kbd.inControl" caption="kbd.inControl.caption" layout="stack">
        <Row>
          <Button aria-keyshortcuts="Space">
            {t("demo.kbd.show")} <Kbd>{space}</Kbd>
          </Button>
        </Row>
        <Row>
          <Button variant="outline" aria-keyshortcuts="1">
            {t("demo.kbd.missed")} <Kbd>{DIGIT.one}</Kbd>
          </Button>
          <Button aria-keyshortcuts="2">
            {t("demo.kbd.got")} <Kbd>{DIGIT.two}</Kbd>
          </Button>
        </Row>
        <Row>
          <Button variant="secondary" aria-keyshortcuts="Enter">
            {t("demo.kbd.next")} <Kbd>{enter}</Kbd>
          </Button>
          <Button variant="ghost" aria-keyshortcuts="Escape">
            {t("demo.kbd.leave")} <Kbd>{escape}</Kbd>
          </Button>
        </Row>
      </Specimen>

      <Specimen title="kbd.keys" caption="kbd.keys.caption">
        <Kbd>{DIGIT.one}</Kbd>
        <Kbd>{DIGIT.nine}</Kbd>
        <Kbd>{space}</Kbd>
        <Kbd>{enter}</Kbd>
        <Kbd>{escape}</Kbd>
      </Specimen>
    </Section>
  );
}
