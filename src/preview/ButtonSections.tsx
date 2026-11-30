import {
  ArrowRight,
  ArrowUp,
  Bookmark,
  Check,
  Download,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Trash2,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import {
  BUTTON_SIZES,
  BUTTON_VARIANTS,
  Button,
  ButtonLink,
  type ButtonSize,
  type ButtonVariant,
  IconButton,
} from "../components/button";
import type { MessageId } from "../lib/i18n/messages";
import { Row, Section, Specimen, useT } from "./Specimen";
import { SIMULATED_WORK_MS, useLater } from "./timers";

export const VARIANT_LABEL: Record<ButtonVariant, MessageId> = {
  primary: "button.variant.primary",
  secondary: "button.variant.secondary",
  outline: "button.variant.outline",
  ghost: "button.variant.ghost",
  accent: "button.variant.accent",
  destructive: "button.variant.destructive",
};

export const SIZE_LABEL: Record<ButtonSize, MessageId> = {
  xs: "button.size.xs",
  sm: "button.size.sm",
  md: "button.size.md",
  lg: "button.size.lg",
};

function LoadingButton({ variant }: { variant: ButtonVariant }) {
  const t = useT();
  const later = useLater();
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant={variant}
      loading={loading}
      loadingLabel={t("demo.saving")}
      onClick={() => {
        setLoading(true);
        later(() => setLoading(false), SIMULATED_WORK_MS);
      }}
    >
      {t("demo.save")}
    </Button>
  );
}

type SavePhase = "idle" | "saving" | "saved";

/** Save → Saving → Saved → Save: the label, the icon and the width change in place. */
function MorphingButton({ variant }: { variant: ButtonVariant }) {
  const t = useT();
  const later = useLater();
  const [phase, setPhase] = useState<SavePhase>("idle");
  return (
    <Button
      variant={variant}
      loading={phase === "saving"}
      loadingLabel={t("demo.saving")}
      leadingIcon={phase === "saved" ? <Check /> : undefined}
      onClick={() => {
        if (phase !== "idle") return;
        setPhase("saving");
        later(() => {
          setPhase("saved");
          later(() => setPhase("idle"), SIMULATED_WORK_MS);
        }, SIMULATED_WORK_MS);
      }}
    >
      {phase === "saved" ? t("demo.saved") : t("demo.save")}
    </Button>
  );
}

function LoadingIconButton() {
  const t = useT();
  const later = useLater();
  const [loading, setLoading] = useState(false);
  return (
    <IconButton
      variant="outline"
      label={t("demo.refresh")}
      loading={loading}
      onClick={() => {
        setLoading(true);
        later(() => setLoading(false), SIMULATED_WORK_MS);
      }}
    >
      <RefreshCw />
    </IconButton>
  );
}

export function ButtonSection() {
  const t = useT();
  return (
    <Section id="button" title="section.button.title" lead="section.button.lead">
      <Specimen title="button.variants" caption="button.variants.caption">
        {BUTTON_VARIANTS.map((variant) => (
          <Button key={variant} variant={variant}>
            {t(VARIANT_LABEL[variant])}
          </Button>
        ))}
      </Specimen>

      <Specimen title="button.sizes" caption="button.sizes.caption">
        {BUTTON_SIZES.map((size) => (
          <Button key={size} size={size}>
            {t(SIZE_LABEL[size])}
          </Button>
        ))}
      </Specimen>

      <Specimen title="button.matrix" layout="start">
        <div className="pg-table-scroll">
          <table className="pg-matrix">
            <thead>
              <tr>
                <th scope="col">{t("button.matrix.variant")}</th>
                {BUTTON_SIZES.map((size) => (
                  <th key={size} scope="col">
                    {t(SIZE_LABEL[size])}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {BUTTON_VARIANTS.map((variant) => (
                <tr key={variant}>
                  <th scope="row">{t(VARIANT_LABEL[variant])}</th>
                  {BUTTON_SIZES.map((size) => (
                    <td key={size}>
                      <Button variant={variant} size={size} leadingIcon={<Plus />}>
                        {t("demo.newNote")}
                      </Button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Specimen>

      <Specimen title="button.icons" caption="button.icons.caption">
        <Button variant="secondary" leadingIcon={<Download />}>
          {t("demo.download")}
        </Button>
        <Button trailingIcon={<ArrowRight className="eulen-icon-directional" />}>
          {t("demo.continue")}
        </Button>
        <Button variant="outline" leadingIcon={<Plus />}>
          {t("demo.newNote")}
        </Button>
      </Specimen>

      <Specimen title="button.loading" caption="button.loading.caption">
        <LoadingButton variant="primary" />
        <LoadingButton variant="secondary" />
        <LoadingButton variant="outline" />
      </Specimen>

      <Specimen title="button.morph" caption="button.morph.caption">
        <MorphingButton variant="primary" />
        <MorphingButton variant="accent" />
      </Specimen>

      <Specimen title="button.disabled" caption="button.disabled.caption">
        <Button disabled>{t("demo.unavailable")}</Button>
        <Button variant="secondary" disabled>
          {t("demo.unavailable")}
        </Button>
        <Button variant="outline" disabled>
          {t("demo.unavailable")}
        </Button>
        <Button variant="ghost" disabled focusableWhenDisabled>
          {t("demo.unavailable")}
        </Button>
      </Specimen>

      <Specimen title="button.fullWidth" caption="button.fullWidth.caption">
        <div className="pg-narrow">
          <Button fullWidth size="lg">
            {t("demo.continue")}
          </Button>
          <Button fullWidth size="lg" variant="outline">
            {t("demo.readGuide")}
          </Button>
        </div>
      </Specimen>
      <p className="pg-hint">{t("button.live")}</p>
    </Section>
  );
}

const ICONS = [
  { label: "demo.addSource", icon: <Plus /> },
  { label: "demo.search", icon: <Search /> },
  { label: "demo.bookmark", icon: <Bookmark /> },
  { label: "demo.share", icon: <Share2 /> },
  { label: "demo.settings", icon: <Settings /> },
  { label: "demo.delete", icon: <Trash2 /> },
] as const satisfies readonly { label: MessageId; icon: ReactNode }[];

export function IconButtonSection() {
  const t = useT();
  return (
    <Section id="icon-button" title="section.iconButton.title" lead="section.iconButton.lead">
      <Specimen title="iconButton.grid" layout="stack">
        {BUTTON_SIZES.map((size) => (
          <Row key={size} label={t(SIZE_LABEL[size])}>
            {BUTTON_VARIANTS.map((variant, index) => {
              const { label, icon } = ICONS[index] ?? ICONS[0];
              return (
                <IconButton key={variant} variant={variant} size={size} label={t(label)}>
                  {icon}
                </IconButton>
              );
            })}
          </Row>
        ))}
      </Specimen>
      <Specimen title="iconButton.loading" caption="iconButton.loading.caption">
        <LoadingIconButton />
      </Specimen>
    </Section>
  );
}

export function ButtonLinkSection() {
  const t = useT();
  return (
    <Section id="button-link" title="section.buttonLink.title" lead="section.buttonLink.lead">
      <Specimen title="buttonLink.examples">
        <ButtonLink
          href="#button"
          variant="primary"
          trailingIcon={<ArrowRight className="eulen-icon-directional" />}
        >
          {t("demo.readGuide")}
        </ButtonLink>
        <ButtonLink href="#link-button" variant="outline">
          {t("demo.seeLinkButton")}
        </ButtonLink>
        <ButtonLink href="#top" variant="ghost" trailingIcon={<ArrowUp />}>
          {t("demo.backToTop")}
        </ButtonLink>
      </Specimen>
    </Section>
  );
}
