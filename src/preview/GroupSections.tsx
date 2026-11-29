import {
  ArrowRight,
  BookOpen,
  Bold,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  FileDown,
  FileText,
  Italic,
  Kanban,
  LayoutGrid,
  Link as LinkIcon,
  List,
  Trash2,
  Underline,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { useIntl } from "react-intl";
import {
  BUTTON_SIZES,
  ButtonGroup,
  ButtonGroupItem,
  type ButtonVariant,
  LinkButton,
  SplitButton,
  SplitButtonAction,
  SplitButtonLink,
  SplitButtonMenu,
  SplitButtonMenuItem,
} from "../components/button";
import { toast } from "../components/toast/toast";
import { SIZE_LABEL, VARIANT_LABEL } from "./ButtonSections";
import { Row, Section, Specimen, useT } from "./Specimen";

type View = "list" | "grid" | "board";

export function ButtonGroupSection() {
  const t = useT();
  const [view, setView] = useState<View>("list");
  const [marks, setMarks] = useState({ bold: true, italic: false, underline: false });
  const toggle = (mark: keyof typeof marks) =>
    setMarks((current) => ({ ...current, [mark]: !current[mark] }));
  return (
    <Section id="button-group" title="section.buttonGroup.title" lead="section.buttonGroup.lead">
      <Specimen title="buttonGroup.choice" caption="buttonGroup.choice.caption">
        <ButtonGroup aria-label={t("demo.view")}>
          <ButtonGroupItem
            selected={view === "list"}
            leadingIcon={<List />}
            onClick={() => setView("list")}
          >
            {t("demo.view.list")}
          </ButtonGroupItem>
          <ButtonGroupItem
            selected={view === "grid"}
            leadingIcon={<LayoutGrid />}
            onClick={() => setView("grid")}
          >
            {t("demo.view.grid")}
          </ButtonGroupItem>
          <ButtonGroupItem
            selected={view === "board"}
            leadingIcon={<Kanban />}
            onClick={() => setView("board")}
          >
            {t("demo.view.board")}
          </ButtonGroupItem>
        </ButtonGroup>
      </Specimen>

      <Specimen title="buttonGroup.toolbar" caption="buttonGroup.toolbar.caption">
        <ButtonGroup aria-label={t("demo.formatting")}>
          <ButtonGroupItem
            iconOnly
            aria-label={t("demo.bold")}
            selected={marks.bold}
            onClick={() => toggle("bold")}
          >
            <Bold />
          </ButtonGroupItem>
          <ButtonGroupItem
            iconOnly
            aria-label={t("demo.italic")}
            selected={marks.italic}
            onClick={() => toggle("italic")}
          >
            <Italic />
          </ButtonGroupItem>
          <ButtonGroupItem
            iconOnly
            aria-label={t("demo.underline")}
            selected={marks.underline}
            onClick={() => toggle("underline")}
          >
            <Underline />
          </ButtonGroupItem>
        </ButtonGroup>
      </Specimen>

      <Specimen title="buttonGroup.actions">
        <ButtonGroup aria-label={t("demo.pages")}>
          <ButtonGroupItem leadingIcon={<ChevronLeft className="eulen-icon-directional" />}>
            {t("demo.previous")}
          </ButtonGroupItem>
          <ButtonGroupItem>{t("demo.today")}</ButtonGroupItem>
          <ButtonGroupItem trailingIcon={<ChevronRight className="eulen-icon-directional" />}>
            {t("demo.next")}
          </ButtonGroupItem>
        </ButtonGroup>
      </Specimen>

      <Specimen title="buttonGroup.sizes" layout="stack">
        {BUTTON_SIZES.map((size) => (
          <Row key={size} label={t(SIZE_LABEL[size])}>
            <ButtonGroup size={size} aria-label={t(SIZE_LABEL[size])}>
              <ButtonGroupItem selected>{t("demo.view.list")}</ButtonGroupItem>
              <ButtonGroupItem selected={false}>{t("demo.view.grid")}</ButtonGroupItem>
              <ButtonGroupItem selected={false}>{t("demo.view.board")}</ButtonGroupItem>
            </ButtonGroup>
          </Row>
        ))}
      </Specimen>
    </Section>
  );
}

/** The export menu, shared by every split button in the playground. */
function ExportMenu() {
  const t = useT();
  return (
    <SplitButtonMenu label={t("demo.moreExport")}>
      <SplitButtonMenuItem icon={<FileText />} onClick={() => toast(t("demo.done.markdown"))}>
        {t("demo.exportMarkdown")}
      </SplitButtonMenuItem>
      <SplitButtonMenuItem icon={<FileDown />} onClick={() => toast(t("demo.done.word"))}>
        {t("demo.exportWord")}
      </SplitButtonMenuItem>
      <SplitButtonMenuItem icon={<Copy />} onClick={() => toast(t("demo.done.text"))}>
        {t("demo.copyText")}
      </SplitButtonMenuItem>
      <SplitButtonMenuItem
        variant="destructive"
        icon={<Trash2 />}
        onClick={() => toast(t("demo.done.discarded"))}
      >
        {t("demo.discard")}
      </SplitButtonMenuItem>
    </SplitButtonMenu>
  );
}

function ExportSplit({
  variant,
  size,
}: {
  variant: ButtonVariant;
  size?: (typeof BUTTON_SIZES)[number];
}) {
  const t = useT();
  return (
    <SplitButton variant={variant} size={size ?? "md"} aria-label={t("demo.exportPdf")}>
      <SplitButtonAction leadingIcon={<FileDown />} onClick={() => toast(t("demo.done.pdf"))}>
        {t("demo.exportPdf")}
      </SplitButtonAction>
      <ExportMenu />
    </SplitButton>
  );
}

const SPLIT_VARIANTS: readonly ButtonVariant[] = ["secondary", "outline", "accent", "destructive"];

export function SplitButtonSection() {
  const t = useT();
  return (
    <Section id="split-button" title="section.splitButton.title" lead="section.splitButton.lead">
      <Specimen title="splitButton.default" caption="splitButton.default.caption">
        <ExportSplit variant="primary" />
      </Specimen>

      <Specimen title="splitButton.variants" layout="stack">
        {SPLIT_VARIANTS.map((variant) => (
          <Row key={variant} label={t(VARIANT_LABEL[variant])}>
            <ExportSplit variant={variant} />
          </Row>
        ))}
      </Specimen>

      <Specimen title="splitButton.sizes" layout="stack">
        {BUTTON_SIZES.map((size) => (
          <Row key={size} label={t(SIZE_LABEL[size])}>
            <ExportSplit variant="secondary" size={size} />
          </Row>
        ))}
      </Specimen>

      <Specimen title="splitButton.link" caption="splitButton.link.caption">
        <SplitButton variant="outline" aria-label={t("demo.openWriter")}>
          <SplitButtonLink href="#link-button" leadingIcon={<BookOpen />}>
            {t("demo.openWriter")}
          </SplitButtonLink>
          <SplitButtonMenu label={t("demo.moreOpen")}>
            <SplitButtonMenuItem
              icon={<ExternalLink />}
              onClick={() => toast(t("demo.done.opened"))}
            >
              {t("demo.openNewTab")}
            </SplitButtonMenuItem>
            <SplitButtonMenuItem icon={<LinkIcon />} onClick={() => toast(t("demo.done.link"))}>
              {t("demo.copyLink")}
            </SplitButtonMenuItem>
          </SplitButtonMenu>
        </SplitButton>
      </Specimen>
    </Section>
  );
}

function OpenLink({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <LinkButton underline="always" onClick={() => toast(t("demo.done.opened"))}>
      {children}
    </LinkButton>
  );
}

/** Renders the `<link>` part of a whole translated sentence. */
function sentenceLink(chunks: ReactNode[]) {
  return <OpenLink>{chunks}</OpenLink>;
}

export function LinkButtonSection() {
  const t = useT();
  const intl = useIntl();
  return (
    <Section id="link-button" title="section.linkButton.title" lead="section.linkButton.lead">
      <Specimen title="linkButton.inline" layout="start">
        <p className="pg-sentence">
          {intl.formatMessage({ id: "linkButton.sentence" }, { link: sentenceLink })}
        </p>
      </Specimen>

      <Specimen title="linkButton.variants" layout="stack">
        <Row label={t("button.variant.primary")}>
          <LinkButton href="#button" underline="hover">
            {t("linkButton.underline.hover")}
          </LinkButton>
          <LinkButton href="#button" underline="always">
            {t("linkButton.underline.always")}
          </LinkButton>
          <LinkButton href="#button" underline="none">
            {t("linkButton.underline.none")}
          </LinkButton>
        </Row>
        <Row label={t("button.variant.secondary")}>
          <LinkButton href="#button" variant="secondary" underline="hover">
            {t("linkButton.underline.hover")}
          </LinkButton>
          <LinkButton href="#button" variant="secondary" underline="always">
            {t("linkButton.underline.always")}
          </LinkButton>
          <LinkButton href="#button" variant="secondary" underline="none">
            {t("linkButton.underline.none")}
          </LinkButton>
        </Row>
      </Specimen>

      <Specimen title="linkButton.sizes" layout="stack">
        {(["md", "sm", "xs"] as const).map((size) => (
          <Row key={size} label={t(SIZE_LABEL[size])}>
            <LinkButton
              href="#split-button"
              size={size}
              trailingIcon={<ArrowRight className="eulen-icon-directional" />}
            >
              {t("demo.learnMore")}
            </LinkButton>
            <LinkButton
              size={size}
              variant="secondary"
              leadingIcon={<BookOpen />}
              onClick={() => toast(t("demo.done.opened"))}
            >
              {t("demo.viewSources")}
            </LinkButton>
          </Row>
        ))}
      </Specimen>

      <Specimen title="linkButton.disabled">
        <LinkButton href="#button" disabled>
          {t("demo.unavailable")}
        </LinkButton>
        <LinkButton disabled variant="secondary">
          {t("demo.unavailable")}
        </LinkButton>
      </Specimen>
    </Section>
  );
}
