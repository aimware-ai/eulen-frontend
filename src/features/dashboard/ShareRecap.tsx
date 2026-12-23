import { useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTrigger,
} from "../../components/modal";
import { saveBlob } from "../../lib/save-blob";
import type { RecapFacts } from "./api";
import {
  CARD_SIZE,
  cardFacts,
  type CardFacts,
  cardText,
  cardWords,
  drawCard,
  weekWords,
} from "./recap-card";
import { useTranslate } from "./translate";

/**
 * A week as a picture to save or share (33-dashboard.md D25). Shown before anything is done with it, so
 * the student sees exactly what would leave; nothing is uploaded, and no address is made for it.
 */
export function ShareRecap({ facts }: { facts: RecapFacts }) {
  const t = useTranslate();
  return (
    <Modal>
      <ModalTrigger size="sm">{t("dashboard.share.open")}</ModalTrigger>
      <ModalContent>
        <ModalHeader>
          <ModalTitle>{t("dashboard.share.title")}</ModalTitle>
          <ModalDescription>{t("dashboard.share.body")}</ModalDescription>
        </ModalHeader>
        <Card facts={cardFacts(facts)} />
      </ModalContent>
    </Modal>
  );
}

/** Loads the typeface's parts these words need: a canvas draws with what is ready and asks for nothing. */
async function readyFonts(fonts: readonly string[], text: string): Promise<void> {
  await Promise.allSettled(fonts.map((font) => document.fonts.load(font, text)));
}

function Card({ facts }: { facts: CardFacts }) {
  const t = useTranslate();
  const intl = useIntl();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [picture, setPicture] = useState<File | "failed" | null>(null);
  const [unshared, setUnshared] = useState(false);
  const words = cardWords(intl, facts, weekWords(intl, facts.week_start, facts.week_end));
  const text = cardText(words);
  const name = `eulen-week-${facts.week_start}.png`;

  // Drawn once for each opening, from the words as they stood: the modal holds nothing that changes them.
  const drawn = useRef(words);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d") ?? null;
    if (element === null || context === null) {
      setPicture("failed");
      return undefined;
    }
    let closed = false;
    const style = getComputedStyle(element);
    const wordmark = style.getPropertyValue("--font-wordmark");
    const card = {
      family: style.fontFamily,
      wordmark: wordmark === "" ? style.fontFamily : wordmark,
      ink: style.color,
      quiet: style.outlineColor,
      ground: style.backgroundColor,
      direction: style.direction === "rtl" ? ("rtl" as const) : ("ltr" as const),
    };
    const fonts = [
      `400 40px ${card.family}`,
      `600 60px ${card.family}`,
      `500 44px ${card.wordmark}`,
    ];
    void readyFonts(fonts, `${cardText(drawn.current)} Eulen`).then(() => {
      if (closed) return;
      drawCard(context, drawn.current, card);
      // Made now, not at the press: sharing must start within the press that asked for it.
      element.toBlob((blob) => {
        if (closed) return;
        setPicture(blob === null ? "failed" : new File([blob], name, { type: "image/png" }));
      }, "image/png");
    });
    return () => {
      closed = true;
    };
  }, [name]);

  const file = picture instanceof File ? picture : null;
  const shareable =
    file !== null && "canShare" in navigator && navigator.canShare({ files: [file] });

  const share = async (shared: File) => {
    setUnshared(false);
    try {
      await navigator.share({ files: [shared] });
    } catch (error) {
      // Closing the device's own share sheet is the student's choice, not a failure.
      if (!(error instanceof DOMException && error.name === "AbortError")) setUnshared(true);
    }
  };

  return (
    <>
      <ModalBody>
        <canvas
          ref={canvas}
          className="eulen-dashboard-card"
          width={CARD_SIZE}
          height={CARD_SIZE}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an img needs an address; this drawing has none
          role="img"
          aria-label={text}
          hidden={picture === "failed"}
        />
        {picture === "failed" ? <p role="alert">{t("dashboard.share.failed")}</p> : null}
        {unshared ? <p role="alert">{t("dashboard.share.sendFailed")}</p> : null}
      </ModalBody>
      <ModalFooter>
        <Button
          variant={shareable ? "outline" : "primary"}
          disabled={file === null}
          onClick={() => {
            if (file !== null) saveBlob(file, name);
          }}
        >
          {t("dashboard.share.save")}
        </Button>
        {shareable ? (
          <Button variant="primary" onClick={() => void share(file)}>
            {t("dashboard.share.send")}
          </Button>
        ) : null}
      </ModalFooter>
    </>
  );
}
