# Study groups: design brief

- **Status:** written 2026-12-08 under the founders' instruction of 2026-12-07 to bring Study Groups to a complete, production-ready state, resolving every outstanding gap, design decision and dependency. `CLAUDE.md` §4.1 asks for the founders' approval of a brief before its UI is built; their instruction to complete the area is followed instead (`CLAUDE.md` §2: named once, here). Every decision below (G1–G14) was a lead decision; all are approved by the founders 2026-12-14 (D37), and G5, G8, G9 and G13 were put to them and kept as built.
- **Within:** "Quiet Editorial" (`02-direction.md`), the identity docs, the foundations (`05-layout.md`, `08-interaction.md`, `09-motion.md`, `15-sound.md`, `12-design-system.md`), the workspace (`19-workspace-architecture.md`) and Chat (`20-chat.md`), whose decisions it does not change. Presence and pictures are `components/Avatar.md`'s; the presence mode is set in Settings (`23-settings-account.md`).
- **Sources, read for this brief:** `eulen-backend` at `main`: `EULEN_UX_BLUEPRINT.md` §7.7; `EULEN_BACKEND_ARCHITECTURE.md` §16.5, §16.5.1, §16.6; `eulen/agent/router.py` (every `/v1/study-groups` route), `eulen/agent/study_groups.py`, `eulen/agent/schemas.py`, `eulen/accounts/entitlements.py` and `capabilities.py` (`study_groups`, `study_group_membership`), `eulen/accounts/errors.py` (`not_entitled`, `read_only`, `not_group_owner`, `study_group_full`, `study_group_limit`).

## 1. Why, how, what

- **Why.** Students study together: a group shares the conversations its members started, so everyone works from the same explanations and sources. A group is private by construction (invite-only, no discovery), so the screens must make three things unmistakable: who is in it, who can write, and what leaving or removing does to what was shared.
- **How.** One list of the student's groups, one page per group, and the group's actions where the student already is: sharing from the conversation's own menu, reporting from the message itself, joining from the link the owner sent.
- **What.** `/groups` (the list, and creating a group), `/groups/$groupId` (the group: its conversations, its members, and for the owner its invites, reports and settings), joining by invite, sharing and unsharing a conversation, reporting a message, and every state of each, in both languages and both directions.

## 2. Who can do what (the backend's rules, not the client's)

| | Idle | Plus | Pro | Max |
|---|---|---|---|---|
| Join by invite (`study_group_membership`) | no | yes | yes | yes |
| Create a group (`study_groups`) | no | no | no | yes |

Inside a group, the role fixed by the invite decides: the **owner** manages (invites, removes, reports, settings, rename, delete), a **contributor** posts and shares, a **reader** reads. A member whose plan no longer includes groups is *paused*, not removed: they still see their groups, may leave, and an owner may still moderate (`_participating`). The client shows every control the backend allows and none it refuses; when a refusal arrives anyway (a plan changed in another tab), it says why in the same words as below.

## 3. Places

| Address | What | Who |
|---|---|---|
| `/groups` | the student's groups, newest first; New group | anyone with groups or a plan that joins |
| `/groups/$groupId` | the group | its members |
| `/join#<token>` | an invite link; the token stays in the fragment, so it never reaches a server log or a `Referer` | anyone |
| `/groups/join` | the invite, shown before joining | signed in |

**G1, the invite link.** The owner copies a link `…/join#<token>`. Opening it stores the token in this browser (`localStorage`, removed on joining, refusing, or after 7 days) and goes to `/groups/join`; a signed-out student signs in or up first and lands there with the invite still waiting, a new tab from an email confirmation included. The token is never put in a query string.

## 4. Surfaces

### 4.1 The rail

A surface **Study groups** (the `Users` icon) after Chat, shown when the plan joins groups or the student has any (a paused member still finds theirs). Current on `/groups` and `/groups/$groupId`.

### 4.2 `/groups`

- `h1` "Study groups". A list of the groups: the name, the student's role ("Owner", "Can write", "Can read"), and for the owner a count of open reports in words ("2 reports to review"), never a coloured dot alone. At each row's end, beside the group's link and never inside it, its More menu (named "More options for {group}"): **Delete group** for its owner, **Leave group** for everyone else, with the confirmations, words and toasts of the group's own header (§4.3, §5), so neither needs the group opened first. Rename stays in the header, where the name is edited in place (G3). The row leaves once the backend has it, and the student stays on the list.
- **New group** (primary) when the plan creates groups: a modal with the name (1–200 characters, the backend's limit); on success, the new group's page. `study_group_limit` is said in the modal: "You own 10 groups, the most one account can. Delete one to make another."
- **Empty:** Eulen, ready (`idle`, large; `17-character.md` E6) above the line, then, when the plan joins but does not create: "No study groups yet. Groups are invite-only: ask a group's owner to send you a link." When it creates: the same line and New group. When the plan does not join (Idle) and there are no groups: "Study groups come with Plus, Pro and Max." (`G2`).
- Loading: placeholder rows; failure: `StateMessage` with Try again and the reference.

**G2, plan words.** Where a plan is the remedy, the copy names the plans that include the capability, read from what the backend says per tier above, and nothing more. A link to the plans page joins it once that page exists in the same build (eulen-frontend #63).

### 4.3 `/groups/$groupId`

Header: the group's name as the `h1` (cut at one line, as a thread title) and a More menu:
- owner: **Rename** (in place, as a thread title, G3), **Delete group**;
- anyone else: **Leave group**.

Then, in one reading column, sections in this order (serial position: what a member opens most, first; the owner's moderation last but always reachable):

1. **Shared conversations.** The threads shared through the group, newest first (by when each was started), paginated by the backend's cursor: title ("Untitled" when unnamed), who started it (by the member list), and the day of its last activity. Each opens in Chat. Empty: "Nothing shared yet. Share a conversation from its menu, and everyone here can read it." (for a reader: "Nothing shared yet.").
2. **Shared cards** (§4.8).
3. **Members.** Each with picture and presence (`PersonAvatar`), name (or "Member with no name"), role in words, and "You" for the student. The owner may **Remove** anyone else (confirmed, G5). The owner's primary action, **Invite**, sits at the head of this section.
4. **Invites** (owner). The invites still open: role, when it expires; **Revoke** each, at once, with no confirmation (the link stops working; a new one costs nothing). Empty: none listed and nothing said.
5. **Reports** (owner, when any exist). Each: the reported member, who reported, the message's words (or "This message was hidden"), the note, and when; open ones first. Actions on an open report: **Remove {name}** (confirmed, G5; it closes every open report against them) and **Keep them** (dismiss). Closed ones say how they ended.
6. **Settings** (owner). One switch: "Members can stop or redirect each other's answers" (`members_may_steer_others`, off by default; it binds the owner too, said in its description).

**Paused** (`not_entitled` on the group's conversations or members): the page says "This group is paused. Your plan no longer includes study groups. Nothing in it is lost, and it comes back when your plan does." with Leave group; an owner keeps Invites' revoke, Reports and Delete.

**Gone** (`not_found`: deleted, removed, or never theirs; the backend does not say which): "This group isn't available. It may have been deleted, or you're no longer a member." with a link to Study groups.

### 4.4 Inviting

**Invite** opens a modal: the role as two radios, **Can write** (contributor, the default) and **Can read** (reader), each with one line saying what it allows; **Create link**. Then, in the same modal: the link in a read-only field, **Copy link** (with "Copied" said in place and announced), and "Send this link to one person. It works once, until {date}." Closing the modal ends the only moment the link is shown: the backend keeps only its hash, so it is never listed again (G4). `study_group_full`: "This group has 50 places, counting open invites. Revoke an invite or remove a member to invite someone."

**G4, one link, one person.** The token is shown once, when it is made; the open invites list shows its role and expiry only.

### 4.5 Joining (`/groups/join`)

The invite is previewed (`POST /v1/study-groups/invites/preview`, G6) without being used: "Join {group}?", who owns it, how many members, the role in words, and when the invite expires. **Join group** (primary) and **Not now** (goes to Chat, keeps nothing). On joining: the group's page and a toast "You joined {group}." States:
- **already a member:** "You're already in {group}." with **Open group**;
- **invalid** (used, expired, revoked, the group deleted): "This invite doesn't work anymore. An invite works once and expires. Ask the group's owner for a new link.";
- **plan does not join:** the preview and, in place of Join, "Joining a study group needs Plus, Pro or Max." (G2);
- **no invite waiting** (the address opened directly): the invalid state's words without the first sentence.

**G6, a preview before joining.** Joining shows the student's picture and presence to everyone in the group and lets their posts be read by all of them; the student sees what they are joining before they do. The backend had no way to read an invite without using it: `eulen-backend` gains the preview, and `already_member` as its own refusal (with the group's id), in the same change (§8).

### 4.6 In a conversation

- **Share with a group…** in the thread's menu, for its creator, when the thread is private: a modal listing the groups where they may post (owner or contributor), one radio each; "Everyone in the group can read the whole conversation, and members who can write can add to it." **Share**. Toast "Shared with {group}."; the header then shows the members.
- **Stop sharing** for a shared thread, for its creator and for the group's owner: confirmed (G5), "Members who wrote in it keep a copy as it is now." The thread stays its creator's.
- **Report** on another member's message in a shared thread (not on the student's own, not on Eulen's): a modal with an optional note (what the owner should know; read by the owner only), **Send report**; toast "Report sent to the group's owner." Reporting the same message twice files one report, and is said the same way.
- A reader's composer: in place of the field, "You can read this conversation. Only members who can write can add to it." (the backend's `read_only` is never needed to learn this).

### 4.7 Confirmation (G5)

Undo is preferred (`08-interaction.md`), but leaving, removing, deleting and unsharing cannot be undone by the client (the backend has no restore, and an invite is needed to come back). Each is a `ConfirmModal` that names the group or person and states the consequence in one sentence; the destructive button names the action ("Leave group", "Remove {name}", "Delete group", "Stop sharing").

- Leave: "Your shared conversations and card sets become private again. You keep a copy of conversations you took part in. To come back, you'll need a new invite."
- Remove: "{name} leaves the group. Conversations and card sets they shared become private again, and any reports about them are closed."
- Delete: "Everyone leaves the group, and each shared conversation and card set goes back to the person who shared it. This can't be undone."

### 4.8 Shared card sets

- **Sharing** is in the set's own menu in Flashcards, "Share with a group…", for a student who may post in at least one group. It opens a switch for each such group, saved at once; a set may be in several. "Everyone in a group you turn on can read these cards and add a copy to their own. They don't see your answers, your schedule or the files the cards came from." Switching off is undone by switching on, so it is not confirmed there.
- **On the group's page**, after the conversations: each set's title, kind, number of cards, who shared it and when. The title opens its cards to read (one's own set opens in Flashcards). **Add to my cards**, for every member, makes a copy that is theirs alone, and goes to it. **Stop sharing**, for whoever shared it and the group's owner, is confirmed (G5): "The group no longer sees it. Copies members already added stay theirs."
- Empty: "Nothing shared yet. Share a set from its menu in Flashcards, and everyone here can study it." (for a reader: "Nothing shared yet.").
- Leaving, being removed and deleting the group end the sharing of that person's sets, or all of them; copies stay.

## 5. Decisions

| # | Decision | Why |
|---|---|---|
| G1 | The invite token travels in the URL fragment and waits in `localStorage` through sign-in | it never reaches a server log or `Referer`; it survives sign-up's email round trip in a new tab |
| G2 | Plan copy names the plans that include the capability, per the backend's tiers | honest and checkable; the plans page link follows #63 |
| G3 | Rename by the owner, in place, as a thread title | the same pattern for the same act; the backend gains `name` on `PATCH` (§8) |
| G4 | An invite link is shown once | the backend stores only its hash |
| G5 | Leave, remove, delete and unshare are confirmed | none can be undone; undo is preferred where it exists (`08-interaction.md`) |
| G6 | An invite is previewed before it is used | joining shows the student to the group; consent before consequence |
| G7 | Roles in words: "Owner", "Can write", "Can read" | what a role allows is what the student needs; "contributor" and "reader" are the backend's names |
| G8 | Reports show the reported words to the owner | the owner decides on what was said; the backend gains `message_text` and `thread_title` (§8) |
| G9 | Revoking an invite is immediate, without confirmation | nothing is lost; a new invite costs nothing |
| G10 | The rail's Study groups shows for a plan that joins, or anyone with groups | a paused member must still find and leave their groups |
| G11 | A reader's composer says so in place of the field | recognition over refusal (`CLAUDE.md` §4.2) |
| G12 | Report is on other students' messages only | the backend refuses one's own; an answer's author is the asker, so reporting an answer would report the asker for Eulen's words |
| G13 | The steering switch lives on the group page, for the owner | it is the group's setting, not the student's |
| G14 | A deleted or lost group is one state, "isn't available" | the backend answers `not_found` alike for each, by design (no discovery) |
| G15 | A shared card set is studied as a copy (2026-12-23) | a review schedule is one person's; a copy gives each member their own, and what the owner's cards were made from stays the owner's |

## 6. States

Every view: loading (placeholders where content will be), failure (`StateMessage`, Try again, reference), offline (writes disabled with the workspace's offline line; reads from cache), empty (above), paused and gone (§4.3), and success (toasts for joins, shares and reports; in place for the rest). Every write shows pending on its own control, keeps the student's input on failure, and says failures with the shared `failureToast` words.

## 7. Accessibility and language

- Every list is a list; every section has a heading (`h2`) under the page's one `h1`. Role and presence are words, never colour alone. The copied link is announced ("Link copied"). Every modal returns focus to its trigger; after leaving or deleting from a group's page, focus goes to the Study groups page's heading; from a row in the list, to the group that follows it (else the one before it, else the list's heading "Your groups"); after removing a member, to the Members heading.
- Names, group names, notes and message words are user content: isolated (`dir="auto"`), never concatenated with copy. Counts use plural rules in both languages; dates use the account's time zone and locale.

## 8. Backend contract added for this brief

`eulen-backend` PR (by a subagent, reviewed by the lead): `POST /v1/study-groups/invites/preview`; `409 already_member` on join with the group's id; `ReportResponse.message_text` and `thread_title`; `PATCH /v1/study-groups/{id}` accepts `name`. No migration.
