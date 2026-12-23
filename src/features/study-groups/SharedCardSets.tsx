import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button, LinkButton } from "../../components/button";
import {
  ConfirmModal,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { Placeholder } from "../../components/placeholder";
import { toast } from "../../components/toast/toast";
import { isolate } from "../../lib/i18n/isolate";
import { useOnline } from "../../lib/network/online";
import { CardsI18n } from "../cards/CardsI18n";
import { CardText } from "../cards/CardText";
import { refreshCards } from "../cards/queries";
import { kindWords, useT } from "../cards/words";
import { failureToast } from "../chat/failures";
import { useMe } from "../preferences/usePreferences";
import type { GroupCardSet, Member, StudyGroup } from "./api";
import { Failed, Section } from "./parts";
import { useCardSetActions, useGroupCards, useGroupCardSets } from "./useGroupCardSets";
import { useNameOf } from "./useStudyGroups";

const DAY = { day: "numeric", month: "long", year: "numeric" } as const;

/** Adds a copy to the student's own cards, and goes to it. */
function AddToMine({
  groupId,
  set,
  variant,
}: {
  groupId: string;
  set: GroupCardSet;
  variant: "outline" | "primary";
}) {
  const t = useT();
  const intl = useIntl();
  const online = useOnline();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { copy } = useCardSetActions();
  const [pending, setPending] = useState(false);
  // One copy however often a failed request is tried again.
  const key = useRef(crypto.randomUUID());
  const add = async () => {
    setPending(true);
    try {
      const id = await copy({ groupId, setId: set.card_set_id, key: key.current });
      void refreshCards(queryClient);
      toast({ id: "groups-cards", status: "success", title: t("cards.group.added") });
      await navigate({ to: "/cards/$setId", params: { setId: id } });
    } catch (error) {
      toast(failureToast(error, intl, t("cards.group.addFailed"), null));
      setPending(false);
    }
  };
  return (
    <Button
      variant={variant}
      size={variant === "outline" ? "sm" : "md"}
      disabled={!online}
      loading={pending}
      loadingLabel={t("cards.group.adding")}
      onClick={() => void add()}
      aria-label={t("cards.group.addLabel", { title: isolate(set.title) })}
    >
      {t("cards.group.add")}
    </Button>
  );
}

/** A shared set's cards, to look through before adding them. */
function CardsModal({
  groupId,
  set,
  onClose,
}: {
  groupId: string;
  set: GroupCardSet;
  onClose: () => void;
}) {
  const t = useT();
  const cards = useGroupCards(groupId, set.card_set_id);
  return (
    <Modal open onOpenChange={(open) => (open ? undefined : onClose())}>
      <ModalContent>
        <ModalHeader>
          <ModalTitle>
            <bdi>{set.title}</bdi>
          </ModalTitle>
          <ModalDescription>{t("cards.group.copyNote")}</ModalDescription>
        </ModalHeader>
        <ModalBody>
          {cards.data === undefined ? (
            cards.isError ? (
              <Failed
                error={cards.error}
                onRetry={() => void cards.refetch()}
                title={t("cards.group.cardsFailed")}
              />
            ) : (
              <Placeholder variant="lines" count={4} />
            )
          ) : (
            <ol className="eulen-groups-list">
              {cards.data.map((card) => (
                <li key={card.id} className="eulen-groups-row">
                  <div className="eulen-groups-row-main">
                    <CardText text={card.prompt} />
                    <div className="eulen-groups-row-meta">
                      <CardText text={card.answer} />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </ModalBody>
        <ModalFooter>
          <AddToMine groupId={groupId} set={set} variant="primary" />
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/** Whoever shared the set, or the group's owner, stops sharing it: confirmed (G5). */
function StopSharing({ group, set }: { group: StudyGroup; set: GroupCardSet }) {
  const t = useT();
  const intl = useIntl();
  const online = useOnline();
  const { unshare } = useCardSetActions();
  return (
    <ConfirmModal
      trigger={
        <Button
          variant="ghost"
          size="sm"
          disabled={!online}
          aria-label={t("cards.group.stopLabel", { title: isolate(set.title) })}
        >
          {t("cards.group.stop")}
        </Button>
      }
      title={t("cards.group.stop.title", { title: isolate(set.title) })}
      description={t("cards.group.stop.body")}
      confirmLabel={t("cards.group.stop")}
      pendingLabel={t("cards.group.stopping")}
      onConfirm={() =>
        unshare({ groupId: group.id, setId: set.card_set_id }).then(
          () => {
            // Its row is gone: focus goes to the section's heading (24-study-groups.md §7).
            requestAnimationFrame(() => document.getElementById("eulen-group-cards")?.focus());
          },
          (error: unknown) => {
            toast(failureToast(error, intl, t("cards.group.stopFailed"), null));
            throw error;
          },
        )
      }
    />
  );
}

function SetRow({
  group,
  set,
  nameOf,
}: {
  group: StudyGroup;
  set: GroupCardSet;
  nameOf: (userId: string) => string;
}) {
  const t = useT();
  const intl = useIntl();
  const me = useMe().data;
  const [open, setOpen] = useState(false);
  const mine = me !== undefined && set.shared_by_user_id === me.id;
  const kind = kindWords(t, set.kind);
  return (
    <li className="eulen-groups-row">
      <div className="eulen-groups-row-main">
        {mine ? (
          <Link
            to="/cards/$setId"
            params={{ setId: set.card_set_id }}
            className="eulen-groups-row-title"
            dir="auto"
          >
            {set.title}
          </Link>
        ) : (
          <span>
            <LinkButton className="eulen-groups-row-title" onClick={() => setOpen(true)} dir="auto">
              {set.title}
            </LinkButton>
          </span>
        )}
        <span className="eulen-groups-row-meta">
          {[
            ...(kind === null ? [] : [kind]),
            t("cards.count", { count: set.card_count }),
            t("cards.group.sharedBy", {
              name: isolate(nameOf(set.shared_by_user_id)),
              date: intl.formatDate(new Date(set.shared_at), DAY),
            }),
          ].join(" · ")}
        </span>
      </div>
      <div className="eulen-groups-row-actions">
        {mine ? null : <AddToMine groupId={group.id} set={set} variant="outline" />}
        {mine || group.role === "owner" ? <StopSharing group={group} set={set} /> : null}
      </div>
      {open ? <CardsModal groupId={group.id} set={set} onClose={() => setOpen(false)} /> : null}
    </li>
  );
}

function CardSets({ group, members }: { group: StudyGroup; members: Member[] | undefined }) {
  const t = useT();
  const sets = useGroupCardSets(group.id);
  const nameOf = useNameOf(members);
  const list = sets.data?.pages.flatMap((page) => page.card_sets) ?? [];
  let content;
  if (sets.data === undefined) {
    content = sets.isError ? (
      <Failed
        error={sets.error}
        onRetry={() => void sets.refetch()}
        title={t("cards.group.failed")}
      />
    ) : (
      <Placeholder variant="rows" count={2} />
    );
  } else if (list.length === 0) {
    content = (
      <p className="eulen-groups-note">
        {t(group.role === "reader" ? "cards.group.empty.reader" : "cards.group.empty")}
      </p>
    );
  } else {
    content = (
      <>
        <ul className="eulen-groups-list">
          {list.map((set) => (
            <SetRow key={set.card_set_id} group={group} set={set} nameOf={nameOf} />
          ))}
        </ul>
        {sets.hasNextPage ? (
          <div>
            <Button
              variant="ghost"
              size="sm"
              loading={sets.isFetchingNextPage}
              onClick={() => void sets.fetchNextPage()}
            >
              {t("cards.more")}
            </Button>
          </div>
        ) : null}
      </>
    );
  }
  return (
    <Section id="eulen-group-cards" title={t("cards.group.heading")}>
      {content}
    </Section>
  );
}

/**
 * The card sets shared with the group (24-study-groups.md §4.8), in Flashcards' words. Members read
 * them, and study a copy of their own.
 */
export function SharedCardSets(props: { group: StudyGroup; members: Member[] | undefined }) {
  return (
    <CardsI18n>
      <CardSets {...props} />
    </CardsI18n>
  );
}
