import { Users } from "lucide-react";
import { useIntl } from "react-intl";
import eulenIcon from "../../docs/design/brand/eulen-app-icon.svg";
import {
  AVATAR_SIZES,
  AVATAR_STATUSES,
  Avatar,
  AvatarGroup,
  type AvatarSize,
  type AvatarStatus,
} from "../components/avatar";
import { Chip } from "../components/chip";
import type { MessageId } from "../lib/i18n/messages";
import groupOutline from "./avatars/group-outline.svg";
import groupPages from "./avatars/group-pages.svg";
import groupShelf from "./avatars/group-shelf.svg";
import { Row, Section, Specimen, useT } from "./Specimen";

/** A picture address that does not exist, to show the initials a failed picture leaves behind. */
const MISSING_PICTURE = "/preview/avatars/missing-picture.png";

const SIZE_LABEL: Record<AvatarSize, MessageId> = {
  xs: "avatar.size.xs",
  sm: "avatar.size.sm",
  md: "avatar.size.md",
  lg: "avatar.size.lg",
  xl: "avatar.size.xl",
  "2xl": "avatar.size.2xl",
};

const STATUS_LABEL: Record<AvatarStatus, MessageId> = {
  online: "avatar.status.online",
  away: "avatar.status.away",
  busy: "avatar.status.busy",
  offline: "avatar.status.offline",
};

export function AvatarSection() {
  const t = useT();
  const intl = useIntl();
  const lina = t("demo.person.lina");
  const sami = t("demo.person.sami");
  const nora = t("demo.person.nora");
  const omar = t("demo.person.omar");
  const adam = t("demo.person.adam");
  const maya = t("demo.person.maya");
  const byStatus = [lina, sami, nora, omar];
  return (
    <Section id="avatar" title="section.avatar.title" lead="section.avatar.lead">
      <Specimen title="avatar.sizes" caption="avatar.sizes.caption" layout="stack">
        {AVATAR_SIZES.map((size) => (
          <Row key={size} label={t(SIZE_LABEL[size])}>
            <Avatar size={size} name={lina} />
            <Avatar size={size} name={t("demo.group.biology")} src={groupPages} shape="square" />
            <Avatar size={size} name={t("demo.eulen")} src={eulenIcon} />
          </Row>
        ))}
      </Specimen>

      <Specimen title="avatar.shapes" caption="avatar.shapes.caption" layout="stack">
        <Row label={t("avatar.shape.circle")}>
          <Avatar size="xl" name={sami} />
          <Avatar size="xl" name={t("demo.group.reading")} src={groupShelf} />
        </Row>
        <Row label={t("avatar.shape.square")}>
          <Avatar size="xl" shape="square" name={t("demo.group.exam")} />
          <Avatar size="xl" shape="square" name={t("demo.group.reading")} src={groupShelf} />
        </Row>
      </Specimen>

      <Specimen title="avatar.presence" caption="avatar.presence.caption" layout="stack">
        {AVATAR_STATUSES.map((status, index) => (
          <Row key={status} label={t(STATUS_LABEL[status])}>
            <Avatar size="lg" name={byStatus[index] ?? lina} status={status} />
            <Avatar size="md" name={nora} status={status} shape="square" />
            <Avatar size="sm" name={adam} status={status} />
          </Row>
        ))}
      </Specimen>

      <Specimen title="avatar.fallbacks" caption="avatar.fallbacks.caption" layout="stack">
        <Row label={t("avatar.fallback.picture")}>
          <Avatar size="lg" name={t("demo.group.biology")} src={groupPages} />
          <Avatar size="lg" name={t("demo.group.plan")} src={groupOutline} />
        </Row>
        <Row label={t("avatar.fallback.failed")}>
          <Avatar size="lg" name={omar} src={MISSING_PICTURE} />
        </Row>
        <Row label={t("avatar.fallback.initials")}>
          <Avatar size="lg" name={maya} />
          <Avatar size="lg" name={nora} />
          <Avatar size="lg" name={t("demo.person.single")} />
        </Row>
        <Row label={t("avatar.fallback.custom")}>
          <Avatar
            size="lg"
            alt={t("demo.group.everyone")}
            fallback={<Users className="eulen-avatar-person" strokeWidth={1.75} />}
          />
        </Row>
        <Row label={t("avatar.fallback.anonymous")}>
          <Avatar size="lg" />
        </Row>
      </Specimen>

      <Specimen title="avatar.group" caption="avatar.group.caption" layout="stack">
        <Row label={t(SIZE_LABEL.md)}>
          <AvatarGroup aria-label={t("demo.group.biology")} max={4}>
            <Avatar name={t("demo.eulen")} src={eulenIcon} />
            <Avatar name={lina} />
            <Avatar name={sami} />
            <Avatar name={nora} />
            <Avatar name={omar} />
            <Avatar name={adam} />
          </AvatarGroup>
        </Row>
        <Row label={t(SIZE_LABEL.sm)}>
          <AvatarGroup aria-label={t("demo.group.reviewers")} size="sm" max={3}>
            <Avatar name={maya} />
            <Avatar name={adam} />
            <Avatar name={lina} />
            <Avatar name={sami} />
            <Avatar name={omar} />
          </AvatarGroup>
        </Row>
        <Row label={t("avatar.shape.square")}>
          <AvatarGroup aria-label={t("demo.group.mine")} size="lg" shape="square">
            <Avatar name={t("demo.group.biology")} src={groupPages} />
            <Avatar name={t("demo.group.reading")} src={groupShelf} />
            <Avatar name={t("demo.group.plan")} src={groupOutline} />
          </AvatarGroup>
        </Row>
      </Specimen>

      <Specimen title="avatar.card" caption="avatar.card.caption">
        <article className="pg-card pg-session">
          <div className="pg-card-text">
            <h4>{t("demo.session.title")}</h4>
            <p>{t("demo.session.when")}</p>
            <AvatarGroup aria-label={t("demo.session.attending")} size="sm" max={4}>
              <Avatar name={lina} status="online" />
              <Avatar name={sami} status="online" />
              <Avatar name={nora} status="away" />
              <Avatar name={omar} />
              <Avatar name={adam} />
            </AvatarGroup>
          </div>
          <Chip size="sm" variant="outline" uppercase className="pg-session-chip">
            {intl.formatMessage({ id: "demo.session.going" }, { count: 5 })}
          </Chip>
        </article>
      </Specimen>
    </Section>
  );
}
