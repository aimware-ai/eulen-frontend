import { BookOpen, Copy, Ellipsis, FileText, Layers, Trash2 } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { useIntl } from "react-intl";
import { Avatar, AvatarGroup } from "../components/avatar";
import { Badge } from "../components/badge";
import { Button } from "../components/button";
import {
  CARD_SIZES,
  CARD_VARIANTS,
  Card,
  CardAction,
  CardButton,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardLink,
  CardMedia,
  CardTitle,
  type CardSize,
  type CardVariant,
} from "../components/card";
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from "../components/dropdown";
import { toast } from "../components/toast/toast";
import type { MessageId } from "./messages";
import { SIZE_LABEL } from "./ButtonSections";
import {
  EmptyLibraryIllustration,
  StartConversationIllustration,
} from "../components/illustration";
import { Row, Section, Specimen, useT } from "./Specimen";

const CARD_SIZE_LABEL: Record<CardSize, MessageId> = {
  sm: SIZE_LABEL.sm,
  md: SIZE_LABEL.md,
  lg: SIZE_LABEL.lg,
};

const VARIANT_LABEL: Record<CardVariant, MessageId> = {
  outline: "card.variant.outline",
  filled: "card.variant.filled",
};

/** Opens nothing in the playground: the toast says what the link would have opened. */
function useOpen(): (name: string) => (event: MouseEvent<HTMLAnchorElement>) => void {
  const intl = useIntl();
  return (name) => (event) => {
    event.preventDefault();
    toast({ title: intl.formatMessage({ id: "demo.card.opened" }, { name }) });
  };
}

/** The card's menu: its own button in the header, beside a stretched link, never inside it. */
function MoreActions({ name }: { name: string }) {
  const intl = useIntl();
  return (
    <Dropdown>
      <DropdownTrigger
        iconOnly
        label={intl.formatMessage({ id: "demo.card.more" }, { name })}
        variant="ghost"
        size="xs"
      >
        <Ellipsis />
      </DropdownTrigger>
      <DropdownContent align="end">
        <DropdownItem
          icon={<Copy />}
          onClick={() =>
            toast({ title: intl.formatMessage({ id: "demo.done.duplicated" }, { name }) })
          }
        >
          {intl.formatMessage({ id: "demo.duplicate" })}
        </DropdownItem>
        <DropdownItem
          variant="destructive"
          icon={<Trash2 />}
          onClick={() =>
            toast({ title: intl.formatMessage({ id: "demo.done.trashed" }, { name }) })
          }
        >
          {intl.formatMessage({ id: "demo.moveToTrash" })}
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}

const LIBRARY: readonly {
  title: MessageId;
  course: MessageId;
  kind: MessageId;
  icon: ReactNode;
}[] = [
  {
    title: "demo.chip.item.chapter4",
    course: "demo.course.biology",
    kind: "demo.card.kind.summary",
    icon: <BookOpen />,
  },
  {
    title: "demo.chip.item.enzymes",
    course: "demo.course.biology",
    kind: "demo.card.kind.flashcards",
    icon: <Layers />,
  },
  {
    title: "demo.chip.item.membranes",
    course: "demo.course.chemistry",
    kind: "demo.card.kind.notes",
    icon: <FileText />,
  },
];

/** A Library item as a compact card: its title is the link, its kind keeps to the card's end. */
function LibraryCard({ item }: { item: (typeof LIBRARY)[number] }) {
  const t = useT();
  const open = useOpen();
  const name = t(item.title);
  return (
    <Card size="sm" render={<li />}>
      <CardHeader>
        <CardTitle>
          <CardLink href="#card" onClick={open(name)}>
            {name}
          </CardLink>
        </CardTitle>
        <CardDescription>{t(item.course)}</CardDescription>
      </CardHeader>
      <CardFooter>
        <Badge variant="outline" leadingIcon={item.icon}>
          {t(item.kind)}
        </Badge>
      </CardFooter>
    </Card>
  );
}

/** A note in the Library, the same in every size and variant, so only the size or variant differs. */
function NoteCard({
  size = "md",
  variant = "outline",
  withContent = false,
}: {
  size?: CardSize;
  variant?: CardVariant;
  withContent?: boolean;
}) {
  const t = useT();
  return (
    <Card size={size} variant={variant} className="pg-card-sample">
      <CardHeader>
        <CardTitle>{t("demo.reading.title")}</CardTitle>
        <CardDescription>{t("demo.note.meta")}</CardDescription>
      </CardHeader>
      {withContent ? (
        <CardContent>
          <p dir="auto">{t("demo.reading.summary")}</p>
        </CardContent>
      ) : null}
    </Card>
  );
}

function Anatomy() {
  const t = useT();
  const intl = useIntl();
  const title = t("demo.reading.title");
  return (
    <Card size="lg" className="pg-card-sample" render={<article />}>
      <CardMedia bleed ratio="2 / 1">
        <StartConversationIllustration />
      </CardMedia>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{t("demo.note.meta")}</CardDescription>
        <CardAction>
          <MoreActions name={title} />
        </CardAction>
      </CardHeader>
      <CardContent>
        <p dir="auto">{t("demo.reading.summary")}</p>
      </CardContent>
      <CardFooter>
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            toast({ title: intl.formatMessage({ id: "demo.card.opened" }, { name: title }) })
          }
        >
          {t("demo.openWriter")}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => toast({ title: t("demo.linkCopied") })}>
          {t("demo.share")}
        </Button>
      </CardFooter>
    </Card>
  );
}

function MediaCards() {
  const t = useT();
  return (
    <div className="pg-card-row">
      <Card className="pg-card-sample">
        <CardMedia>
          <StartConversationIllustration />
        </CardMedia>
        <CardHeader>
          <CardTitle>{t("demo.card.ask.title")}</CardTitle>
          <CardDescription>{t("demo.card.ask.description")}</CardDescription>
        </CardHeader>
      </Card>
      <Card className="pg-card-sample">
        <CardMedia bleed>
          <EmptyLibraryIllustration />
        </CardMedia>
        <CardHeader>
          <CardTitle>{t("demo.card.library.title")}</CardTitle>
          <CardDescription>{t("demo.card.library.description")}</CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}

function InteractiveCards() {
  const t = useT();
  const open = useOpen();
  const title = t("demo.reading.title");
  return (
    <div className="pg-card-row">
      <Card className="pg-card-sample">
        <CardMedia bleed ratio="2 / 1">
          <StartConversationIllustration />
        </CardMedia>
        <CardHeader>
          <CardTitle>
            <CardLink href="#card" onClick={open(title)}>
              {title}
            </CardLink>
          </CardTitle>
          <CardDescription>{t("demo.note.meta")}</CardDescription>
          <CardAction>
            <MoreActions name={title} />
          </CardAction>
        </CardHeader>
      </Card>
      <Card variant="filled" className="pg-card-sample">
        <CardHeader>
          <CardTitle>
            <CardButton onClick={() => toast({ title: t("demo.card.review.started") })}>
              {t("demo.card.review.title")}
            </CardButton>
          </CardTitle>
          <CardDescription>{t("demo.card.review.description")}</CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}

function SessionCard() {
  const t = useT();
  const intl = useIntl();
  return (
    <div className="pg-card-row">
      {CARD_VARIANTS.map((variant) => (
        <Card key={variant} variant={variant} className="pg-card-sample">
          <CardHeader>
            <CardTitle>{t("demo.session.title")}</CardTitle>
            <CardDescription>{t("demo.session.when")}</CardDescription>
            <CardAction>
              <Badge variant="outline">
                {intl.formatMessage({ id: "demo.session.going" }, { count: 5 })}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <AvatarGroup aria-label={t("demo.session.attending")} size="sm" max={4}>
              <Avatar name={t("demo.person.lina")} />
              <Avatar name={t("demo.person.sami")} />
              <Avatar name={t("demo.person.nora")} />
              <Avatar name={t("demo.person.omar")} />
              <Avatar name={t("demo.person.adam")} />
            </AvatarGroup>
          </CardContent>
          <CardFooter>
            <Button
              variant={variant === "filled" ? "outline" : "secondary"}
              size="sm"
              onClick={() => toast({ title: t("demo.card.joined") })}
            >
              {t("demo.card.join")}
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}

export function CardSection() {
  const t = useT();
  const open = useOpen();
  return (
    <Section id="card" title="section.card.title" lead="section.card.lead">
      <Specimen title="card.compact" caption="card.compact.caption">
        <ul className="pg-card-grid">
          {LIBRARY.map((item) => (
            <LibraryCard key={item.title} item={item} />
          ))}
        </ul>
      </Specimen>

      <Specimen title="card.anatomy" caption="card.anatomy.caption">
        <Anatomy />
      </Specimen>

      <Specimen title="card.variants" caption="card.variants.caption" layout="stack">
        {CARD_VARIANTS.map((variant) => (
          <Row key={variant} label={t(VARIANT_LABEL[variant])}>
            <NoteCard variant={variant} withContent />
          </Row>
        ))}
      </Specimen>

      <Specimen title="card.sizes" caption="card.sizes.caption" layout="stack">
        {CARD_SIZES.map((size) => (
          <Row key={size} label={t(CARD_SIZE_LABEL[size])}>
            <NoteCard size={size} withContent />
          </Row>
        ))}
      </Specimen>

      <Specimen title="card.media" caption="card.media.caption">
        <MediaCards />
      </Specimen>

      <Specimen title="card.interactive" caption="card.interactive.caption">
        <InteractiveCards />
      </Specimen>

      <Specimen title="card.avatars" caption="card.avatars.caption">
        <SessionCard />
      </Specimen>

      <Specimen title="card.states" layout="stack">
        <Row label={t("card.state.static")}>
          <NoteCard />
        </Row>
        <Row label={t("card.state.link")}>
          <Card className="pg-card-sample">
            <CardHeader>
              <CardTitle>
                <CardLink href="#card" onClick={open(t("demo.reading.title"))}>
                  {t("demo.reading.title")}
                </CardLink>
              </CardTitle>
              <CardDescription>{t("demo.note.meta")}</CardDescription>
            </CardHeader>
          </Card>
        </Row>
        <Row label={t("card.state.button")}>
          <Card className="pg-card-sample">
            <CardHeader>
              <CardTitle>
                <CardButton onClick={() => toast({ title: t("demo.card.review.started") })}>
                  {t("demo.card.review.title")}
                </CardButton>
              </CardTitle>
              <CardDescription>{t("demo.card.review.description")}</CardDescription>
            </CardHeader>
          </Card>
        </Row>
        <Row label={t("field.state.disabled")}>
          <Card className="pg-card-sample">
            <CardHeader>
              <CardTitle>
                <CardButton disabled aria-describedby="pg-card-quiz-reason">
                  {t("demo.card.quiz.title")}
                </CardButton>
              </CardTitle>
              <CardDescription id="pg-card-quiz-reason">
                {t("demo.card.quiz.reason")}
              </CardDescription>
            </CardHeader>
          </Card>
        </Row>
      </Specimen>
    </Section>
  );
}
