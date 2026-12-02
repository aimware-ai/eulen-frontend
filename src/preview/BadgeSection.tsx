import { ArrowUpRight, Clock, FileText, Inbox, Minus, Plus, Quote } from "lucide-react";
import { useState } from "react";
import { useIntl } from "react-intl";
import { BADGE_SIZES, BADGE_VARIANTS, Badge, type BadgeVariant } from "../components/badge";
import { Button, ButtonGroup, ButtonGroupItem, IconButton } from "../components/button";
import type { MessageId } from "../lib/i18n/messages";
import { SIZE_LABEL } from "./ButtonSections";
import { Row, Section, Specimen, useT } from "./Specimen";

const VARIANT: Record<BadgeVariant, { name: MessageId; text: MessageId }> = {
  neutral: { name: "badge.variant.neutral", text: "demo.badge.draft" },
  primary: { name: "badge.variant.primary", text: "demo.badge.plus" },
  outline: { name: "badge.variant.outline", text: "demo.badge.chapter" },
  brand: { name: "badge.variant.brand", text: "demo.badge.eulen" },
  success: { name: "badge.variant.success", text: "demo.badge.saved" },
  warning: { name: "badge.variant.warning", text: "demo.badge.nearLimit" },
  info: { name: "badge.variant.info", text: "demo.badge.tip" },
  destructive: { name: "badge.variant.destructive", text: "demo.badge.notSynced" },
};

/** A count the page changes: one digit is a circle, and past 99 it reads 99+. */
function LiveCount() {
  const t = useT();
  const intl = useIntl();
  const [count, setCount] = useState(8);
  const unread = intl.formatMessage({ id: "demo.badge.unread" }, { count });
  return (
    <div className="pg-count">
      <IconButton
        variant="outline"
        size="sm"
        label={t("demo.badge.fewer")}
        disabled={count === 0}
        onClick={() => setCount((value) => Math.max(0, value - 1))}
      >
        <Minus />
      </IconButton>
      <span className="pg-count-value" aria-live="polite">
        <span className="pg-hint">{t("demo.badge.inbox")}</span>
        <Badge count={count} label={unread} />
        {/* The same count in the other solid: read once, by the first. */}
        <Badge count={count} variant="primary" aria-hidden="true" />
      </span>
      <IconButton
        variant="outline"
        size="sm"
        label={t("demo.badge.more")}
        onClick={() => setCount((value) => value + 1)}
      >
        <Plus />
      </IconButton>
      <Button variant="ghost" size="sm" onClick={() => setCount(120)}>
        {t("demo.badge.many")}
      </Button>
    </div>
  );
}

export function BadgeSection() {
  const t = useT();
  const intl = useIntl();
  const unread = (count: number) => intl.formatMessage({ id: "demo.badge.unread" }, { count });
  return (
    <Section id="badge" title="section.badge.title" lead="section.badge.lead">
      <Specimen title="badge.variants" caption="badge.variants.caption" layout="stack">
        {BADGE_VARIANTS.map((variant) => (
          <Row key={variant} label={t(VARIANT[variant].name)}>
            <Badge variant={variant}>{t(VARIANT[variant].text)}</Badge>
            <Badge variant={variant} count={3} />
          </Row>
        ))}
      </Specimen>

      <Specimen title="badge.sizes" caption="badge.sizes.caption" layout="stack">
        {BADGE_SIZES.map((size) => (
          <Row key={size} label={t(SIZE_LABEL[size])}>
            <Badge size={size} count={12} />
            <Badge size={size} count={4} />
            <Badge size={size} variant="outline">
              {t("demo.badge.chapter")}
            </Badge>
            <Badge size={size} variant="success" dot>
              {t("demo.badge.synced")}
            </Badge>
          </Row>
        ))}
      </Specimen>

      <Specimen title="badge.dotIcons" caption="badge.dotIcons.caption">
        <Badge variant="success" dot>
          {t("demo.badge.synced")}
        </Badge>
        <Badge variant="warning" dot>
          {t("demo.badge.reconnecting")}
        </Badge>
        <Badge variant="destructive" dot>
          {t("demo.badge.offline")}
        </Badge>
        <Badge variant="brand" leadingIcon={<Quote />}>
          {intl.formatMessage({ id: "demo.badge.sources" }, { count: 3 })}
        </Badge>
        <Badge variant="outline" leadingIcon={<Clock />}>
          {intl.formatMessage({ id: "demo.badge.minutes" }, { count: 12 })}
        </Badge>
        <Badge leadingIcon={<FileText />}>{t("demo.badge.pdf")}</Badge>
        <Badge variant="info" trailingIcon={<ArrowUpRight className="eulen-icon-directional" />}>
          {t("demo.badge.shared")}
        </Badge>
        <Badge variant="brand" dot label={t("demo.badge.newFromEulen")} />
      </Specimen>

      <Specimen title="badge.counts" caption="badge.counts.caption">
        <LiveCount />
      </Specimen>

      <Specimen title="badge.inButton" caption="badge.inButton.caption" layout="stack">
        <Row label={t("button.variant.outline")}>
          <Button variant="outline" size="sm" leadingIcon={<Inbox />}>
            {t("demo.badge.inbox")}
            <Badge size="sm" count={9} label={unread(9)} />
          </Button>
          <Button variant="outline">
            {t("demo.badge.sourcesButton")}
            <Badge count={3} />
          </Button>
        </Row>
        <Row label={t("button.variant.primary")}>
          <Button size="sm">
            {t("demo.badge.notifications")}
            <Badge size="sm" count={152} label={unread(152)} />
          </Button>
          <Button>
            {t("demo.badge.review")}
            <Badge count={4} />
          </Button>
        </Row>
        <Row label={t("button.variant.secondary")}>
          <Button variant="secondary">
            {t("demo.badge.drafts")}
            <Badge count={2} />
          </Button>
        </Row>
        <Row label={t("section.buttonGroup.title")}>
          <BadgeTabs />
        </Row>
      </Specimen>
    </Section>
  );
}

/** A view switch whose items carry their counts. */
function BadgeTabs() {
  const t = useT();
  const [view, setView] = useState<"all" | "unread">("all");
  return (
    <ButtonGroup aria-label={t("demo.badge.messages")}>
      <ButtonGroupItem selected={view === "all"} onClick={() => setView("all")}>
        {t("demo.badge.all")}
        <Badge count={24} />
      </ButtonGroupItem>
      <ButtonGroupItem selected={view === "unread"} onClick={() => setView("unread")}>
        {t("demo.badge.unreadTab")}
        <Badge count={3} variant="primary" />
      </ButtonGroupItem>
    </ButtonGroup>
  );
}
