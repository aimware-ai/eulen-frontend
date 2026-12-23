import { LayoutGrid, List } from "lucide-react";
import { type ComponentProps, useState } from "react";
import {
  SEGMENTED_CONTROL_SIZES,
  Segment,
  SegmentedControl,
  type SegmentedControlSize,
} from "../components/segmented-control";
import type { MessageId } from "./messages";
import { SIZE_LABEL } from "./ButtonSections";
import { Row, Section, Specimen, useT } from "./Specimen";

const SEGMENTED_SIZE_LABEL: Record<SegmentedControlSize, MessageId> = {
  sm: SIZE_LABEL.sm,
  md: SIZE_LABEL.md,
  lg: SIZE_LABEL.lg,
};

const ORDERS = [
  { value: "newest", label: "demo.segments.newest", result: "demo.segments.newest.result" },
  { value: "oldest", label: "demo.segments.oldest", result: "demo.segments.oldest.result" },
  { value: "title", label: "demo.segments.title", result: "demo.segments.title.result" },
] as const satisfies readonly { value: string; label: MessageId; result: MessageId }[];

type OrderProps = Pick<
  ComponentProps<typeof SegmentedControl>,
  "size" | "disabled" | "readOnly"
> & { unavailable?: string };

/** The order of a list, held by the control. */
function Order({ unavailable, ...props }: OrderProps) {
  const t = useT();
  return (
    <SegmentedControl aria-label={t("demo.segments.label")} defaultValue="newest" {...props}>
      {ORDERS.map((order) => (
        <Segment key={order.value} value={order.value} disabled={order.value === unavailable}>
          {t(order.label)}
        </Segment>
      ))}
    </SegmentedControl>
  );
}

/** The page holds the choice, and the line under it follows at once. */
function LiveOrder() {
  const t = useT();
  const [chosen, setChosen] = useState<string>("newest");
  const order = ORDERS.find((each) => each.value === chosen) ?? ORDERS[0];
  return (
    <>
      <SegmentedControl
        label={t("demo.segments.label")}
        value={order.value}
        onValueChange={(next) => setChosen(next)}
      >
        {ORDERS.map((each) => (
          <Segment key={each.value} value={each.value}>
            {t(each.label)}
          </Segment>
        ))}
      </SegmentedControl>
      <p>{t(order.result)}</p>
    </>
  );
}

export function SegmentedControlSection() {
  const t = useT();
  return (
    <Section
      id="segmented-control"
      title="section.segmentedControl.title"
      lead="section.segmentedControl.lead"
    >
      <Specimen
        title="segmentedControl.default"
        caption="segmentedControl.default.caption"
        layout="stack"
      >
        <LiveOrder />
      </Specimen>
      <Specimen
        title="segmentedControl.sizes"
        caption="segmentedControl.sizes.caption"
        layout="stack"
      >
        {SEGMENTED_CONTROL_SIZES.map((size) => (
          <Row key={size} label={t(SEGMENTED_SIZE_LABEL[size])}>
            <Order size={size} />
          </Row>
        ))}
      </Specimen>
      <Specimen title="segmentedControl.icons" caption="segmentedControl.icons.caption">
        <SegmentedControl aria-label={t("demo.segments.view")} defaultValue="list">
          <Segment value="list" icon={<List />}>
            {t("demo.segments.list")}
          </Segment>
          <Segment value="cards" icon={<LayoutGrid />}>
            {t("demo.segments.cards")}
          </Segment>
        </SegmentedControl>
      </Specimen>
      <Specimen title="segmentedControl.states" layout="stack">
        <Row label={t("segmentedControl.state.unavailable")}>
          <Order unavailable="oldest" />
        </Row>
        <Row label={t("field.state.readOnly")}>
          <Order readOnly />
        </Row>
        <Row label={t("field.state.disabled")}>
          <Order disabled />
        </Row>
      </Specimen>
    </Section>
  );
}
