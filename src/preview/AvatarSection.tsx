import { useIntl } from "react-intl";
import {
  AVATAR_SIZES,
  Avatar,
  AvatarGroup,
  type AvatarSize,
  PRESENCE_STATES,
} from "../components/avatar";
import { Chip } from "../components/chip";
import type { MessageId } from "../lib/i18n/messages";
import libraryStill from "./media/library-still.png";
import readingStill from "./media/reading-still.png";
import { ConnectedPeople } from "./PeopleConnected";
import { Row, Section, Specimen, useT } from "./Specimen";

/** A same-origin address that does not exist: a picture that never loads, as a failed one. */
const MISSING_PICTURE = "/preview-picture-that-does-not-exist.webp";

const SIZE_LABEL: Record<AvatarSize, MessageId> = {
  xs: "avatar.size.xs",
  sm: "avatar.size.sm",
  md: "avatar.size.md",
  lg: "avatar.size.lg",
  xl: "avatar.size.xl",
  "2xl": "avatar.size.2xl",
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
  const people = [lina, sami, nora, omar];
  return (
    <Section id="avatar" title="section.avatar.title" lead="section.avatar.lead">
      <Specimen title="avatar.sizes" caption="avatar.sizes.caption" layout="stack">
        {AVATAR_SIZES.map((size) => (
          <Row key={size} label={t(SIZE_LABEL[size])}>
            <Avatar size={size} name={lina} />
            <Avatar size={size} name={t("demo.group.biology")} shape="square" />
          </Row>
        ))}
      </Specimen>

      <Specimen title="avatar.shapes" caption="avatar.shapes.caption" layout="stack">
        <Row label={t("avatar.shape.circle")}>
          <Avatar size="xl" name={sami} />
          <Avatar size="xl" name={t("demo.group.reading")} />
        </Row>
        <Row label={t("avatar.shape.square")}>
          <Avatar size="xl" shape="square" name={t("demo.group.exam")} />
          <Avatar size="xl" shape="square" name={t("demo.group.reading")} />
        </Row>
      </Specimen>

      <Specimen title="avatar.initials" caption="avatar.initials.caption" layout="stack">
        <Row label={t("avatar.initials.twoWords")}>
          <Avatar size="lg" name={maya} />
          <Avatar size="lg" name={nora} />
          <Avatar size="lg" name={omar} />
        </Row>
        <Row label={t("avatar.initials.oneWord")}>
          <Avatar size="lg" name={t("demo.person.single")} />
        </Row>
        <Row label={t("avatar.initials.anonymous")}>
          <Avatar size="lg" />
        </Row>
      </Specimen>

      <Specimen title="avatar.pictures" caption="avatar.pictures.caption" layout="stack">
        <Row label={t("avatar.picture.shown")}>
          <Avatar size="lg" name={lina} src={readingStill} />
          <Avatar size="lg" name={sami} src={libraryStill} />
          <Avatar size="lg" name={t("demo.group.reading")} shape="square" src={libraryStill} />
        </Row>
        <Row label={t("avatar.picture.missing")}>
          <Avatar size="lg" name={nora} src={MISSING_PICTURE} />
          <Avatar size="lg" name={omar} src={MISSING_PICTURE} />
        </Row>
      </Specimen>

      <Specimen title="avatar.presence" caption="avatar.presence.caption" layout="stack">
        {(["sm", "md", "lg", "2xl"] as const).map((size) => (
          <Row key={size} label={t(SIZE_LABEL[size])}>
            {PRESENCE_STATES.map((presence, index) => (
              <Avatar
                key={presence}
                size={size}
                name={people[index] ?? lina}
                presence={presence}
                {...(index === 0 ? { src: readingStill } : {})}
              />
            ))}
          </Row>
        ))}
        <Row label={t("avatar.presence.square")}>
          {PRESENCE_STATES.map((presence) => (
            <Avatar key={presence} size="lg" shape="square" name={maya} presence={presence} />
          ))}
        </Row>
      </Specimen>

      <Specimen title="avatar.group" caption="avatar.group.caption" layout="stack">
        <Row label={t(SIZE_LABEL.md)}>
          <AvatarGroup aria-label={t("demo.group.biology")} max={4}>
            <Avatar name={lina} />
            <Avatar name={sami} />
            <Avatar name={nora} />
            <Avatar name={omar} />
            <Avatar name={adam} />
            <Avatar name={maya} />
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
            <Avatar name={t("demo.group.biology")} />
            <Avatar name={t("demo.group.reading")} />
            <Avatar name={t("demo.group.plan")} />
          </AvatarGroup>
        </Row>
      </Specimen>

      <Specimen title="avatar.card" caption="avatar.card.caption">
        <article className="pg-card pg-session">
          <div className="pg-card-text">
            <h4>{t("demo.session.title")}</h4>
            <p>{t("demo.session.when")}</p>
            <AvatarGroup aria-label={t("demo.session.attending")} size="sm" max={4}>
              <Avatar name={lina} />
              <Avatar name={sami} />
              <Avatar name={nora} />
              <Avatar name={omar} />
              <Avatar name={adam} />
            </AvatarGroup>
          </div>
          <Chip size="sm" variant="outline" uppercase className="pg-session-chip">
            {intl.formatMessage({ id: "demo.session.going" }, { count: 5 })}
          </Chip>
        </article>
      </Specimen>

      <Specimen title="avatar.connected" caption="avatar.connected.caption">
        <ConnectedPeople />
      </Specimen>
    </Section>
  );
}
