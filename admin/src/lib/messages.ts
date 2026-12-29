/**
 * The admin's words, in English: the founders' choice for the staff's own tool (docs/design/56-admin.md
 * §8). What staff write for people to read is still written in both languages. A name shared with the
 * app's catalog says here what it says in the admin.
 */
export const ADMIN_MESSAGES = {
  "app.documentTitle": "{page} | Eulen admin",
  "app.home": "Eulen admin, accounts",
  "app.place": "Admin",
  "app.signOut": "Sign out",
  "app.signOut.noAnswer": "No answer came back. You may still be signed in: try again.",
  "app.opening": "Opening the admin",
  "app.unreachable": "The admin did not open",

  "tier.idle": "Idle",
  "tier.plus": "Plus",
  "tier.pro": "Pro",
  "tier.max": "Max",

  /* ---------- Signing in ---------- */

  "signIn.page": "Sign in",
  "signIn.start": "Who's there?",
  "signIn.startNote":
    "This is where Eulen's own team works. Sign in with your staff Google account.",
  "signIn.google": "Continue with Google",
  "signIn.ended": "You were signed out",
  "signIn.endedNote": "Your session ended. Sign in again, and you start from Accounts.",
  "signIn.notAllowed": "That account isn't on the staff list",
  "signIn.notAllowedNote": "Sign in with the Google account you were given access with.",
  "signIn.another": "Try another account",
  "signIn.failed": "Google didn't sign you in",
  "signIn.failedNote": "Nothing was changed. Starting again usually settles it.",
  "signIn.again": "Try again",

  /* ---------- Acts, failures, states ---------- */

  "act.because": "because",
  "act.reason": "Reason",
  "act.reason.placeholder": "What led to this, for whoever reads the record later",
  "act.reason.missing": "Write a reason. It is kept with the record.",
  "act.cancel": "Cancel",
  "failed.noAnswer":
    "No answer came back, so this may or may not have happened. The page has been read again: check it before trying once more.",
  "failed.notFound": "Nothing was found at that address. It may have been removed.",
  "failed.refused": "Eulen refused this, and nothing was changed.",
  "failed.signedOut": "Your session ended before this was done. Sign in and try again.",
  "failed.unexpected": "Something went wrong and this was not confirmed. Try again in a moment.",
  "failed.read.noAnswer": "No answer came back. Try again in a moment.",
  "failed.read.unexpected": "Something went wrong. Try again in a moment.",
  "refused.card_plan_in_force":
    "They are paying for a plan by card, so a free one can't be given. Stop its renewal first; once it ends, you can give one.",
  "refused.seat_in_force":
    "An institution pays for their plan, so a free one can't be given while that seat is in use.",
  "refused.stripe_subscription_live":
    "Stripe still has a subscription open for them. Once it has ended there, you can give a free plan.",
  "refused.stripe_unavailable":
    "Stripe didn't answer, so nothing was changed. Try again in a moment.",
  "refused.no_card_plan": "They have no plan paid by card, so there is no renewal to stop.",
  "refused.expiry_not_in_future": "That end has already passed. Choose a later one.",
  "problem.gone": "There's nothing here",
  "problem.goneNote":
    "This address doesn't lead to anything. It may have been typed or copied in part.",
  "problem.title": "This page didn't load",
  "problem.retry": "Try again",

  /* ---------- Accounts ---------- */

  "accounts.title": "Accounts",
  "find.question": "Whose account?",
  "find.placeholder": "name@example.com",
  "find.hint": "Write the whole email address they sign in with.",
  "find.wholeAddress": "Write the whole address, with its @ and no spaces.",
  "find.look": "Look up",
  "find.looking": "Looking",
  "find.none": "No account signs in with {email}.",
  "find.several": "{count, plural, one {# account has} other {# accounts have}} used {email}.",
  "find.opened": "Opened {day}",
  "find.suspended": "Suspended {day}",
  "find.closed": "Closed {day}",
  "find.deleted": "Deleted {day}",

  "account.loading": "Opening the account",
  "account.facts":
    "{named, select, yes {{email}. } other {}}Joined {day}, uses Eulen in {language, select, ar {Arabic} other {English}}{confirmed, select, yes {} other {, and has not confirmed this address}}.",

  "plan.idle": "On Idle, with no paid plan",
  "plan.paused": "Their {plan} plan is paused, so they have what Idle has",
  "plan.free.open": "On {plan}, free, until someone ends it",
  "plan.free.until": "On {plan}, free, until {day}",
  "plan.seat": "On {plan}, paid by {institution}",
  "plan.pastDue": "On {plan}, but the last card payment failed",
  "plan.card": "On {plan}, paid by card",
  "plan.card.renews": "On {plan}, paid by card, renewing {day}",
  "plan.card.ends": "On {plan}, paid by card, ending {day}",
  "plan.deleted": "This account was deleted on {day}",
  "plan.none.note": "Choose a plan on the line to give it free. Nothing is charged.",
  "plan.free.by": "{who} gave it on {day}, because:",
  "plan.card.note":
    "They pay for this themselves, so a free plan can't replace it. You can stop it renewing: they keep it to the end of what they paid for.",
  "plan.card.endsNote":
    "It won't renew. They keep it to the end of what they paid for, and can turn renewal back on themselves.",
  "plan.seat.note": "This plan comes with a seat, so it is managed with the institution.",
  "plan.seat.open": "Go to {institution}",

  "line.past": "Plan history",
  "line.offers": "Plans you can give",
  "line.today": "Today",
  "offer.give": "Give {plan}",
  "offer.change": "Change to {plan}",
  "offer.again": "Give {plan} again",

  "period.now": "{plan} since {from}: {how}.",
  "period.past": "{plan} from {from} to {to}: {how}.",
  "period.pausedNow": "{plan}, paused since {from}: {how}.",
  "period.paused": "{plan}, paused from {from} to {to}: {how}.",
  "period.opened": "the account was opened",
  "period.checkout": "they bought it",
  "period.renewal": "it renewed",
  "period.upgrade": "they moved up",
  "period.downgrade": "they moved down",
  "period.payment_failed": "a card payment failed",
  "period.cancelled": "a paid plan ended",
  "period.seat_redeemed": "they took an institution's seat",
  "period.seat_lapsed": "their seat ran out",
  "period.seat_resumed": "their seat came back",
  "period.seat_fallback": "their seat ran out and their own card took over",
  "period.granted": "given free",
  "period.grant_revoked": "a free plan was ended",
  "period.grant_expired": "a free plan ran out",
  "period.other": "their plan changed",

  "give.title": "Give {name} {plan}",
  "give.note":
    "It starts at once, with everything the paid plan has. Nothing is charged, and it counts as no sale.",
  "give.noteReplace": "It takes the place of the free {plan} they have now, at once.",
  "give.lasting": "lasting",
  "give.lastingLabel": "How long it lasts",
  "give.open": "Until I end it",
  "give.month": "1 month",
  "give.months3": "3 months",
  "give.year": "1 year",
  "give.date": "Until a date",
  "give.dateLabel": "Last day",
  "give.dateMissing": "Choose the last day.",
  "give.submit": "Give {plan}",
  "give.pending": "Giving",
  "give.done": "{name} has {plan}, free.",

  "endGrant.open": "End it now",
  "endGrant.title": "End {name}'s free {plan}",
  "endGrant.note":
    "They lose the plan at once and go back to what they have without it. Everything they made stays.",
  "endGrant.submit": "End it now",
  "endGrant.pending": "Ending",
  "endGrant.done": "{name}'s free plan has ended.",

  "stopRenewal.open": "Stop renewal",
  "stopRenewal.title": "Stop {name}'s plan renewing",
  "stopRenewal.note":
    "They keep the plan to the end of what they paid for. Nothing is refunded here.",
  "stopRenewal.noteUntil":
    "They keep {plan} until {day}, and are not charged again. Refunds are made in Stripe.",
  "stopRenewal.submit": "Stop renewal",
  "stopRenewal.pending": "Stopping",
  "stopRenewal.done": "{name}'s plan will not renew. The page shows it once Stripe confirms.",

  "standing.open": "{name} can use Eulen",
  "standing.suspended": "Suspended since {day}",
  "standing.closed": "Closed on {day}",
  "standing.told":
    "{emailed, select, yes {They were told: “{words}”} other {They see “{words}” in Eulen. The email with it may not have gone out.}}",
  "standing.untold": "The email telling them they are back in may not have gone out.",
  "standing.resend": "Send the email again",
  "standing.resend.pending": "Sending",
  "standing.resend.done": "The email has gone out.",
  "standing.resend.failed":
    "Nobody can confirm that the email went out this time either. Try again in a few minutes.",
  "standing.resend.changed":
    "This changed while the page was open, so no email was sent. The page shows it as it is now.",
  "suspend.open": "Suspend",
  "suspend.title": "Suspend {name}",
  "suspend.note":
    "They can't use Eulen until someone lets them back in. Their plan and everything they made stay as they are.",
  "suspend.submit": "Suspend the account",
  "suspend.pending": "Suspending",
  "suspend.done":
    "{name}'s account is suspended.{emailed, select, yes {} other { The email telling them may not have gone out.}}",
  "close.open": "Close",
  "close.title": "Close {name}'s account",
  "close.note":
    "They can't use Eulen, and a plan they pay for stops renewing. Nothing they made is deleted, and it can be opened again.",
  "close.submit": "Close the account",
  "close.pending": "Closing",
  "close.done":
    "{name}'s account is closed.{emailed, select, yes {} other { The email telling them may not have gone out.}}",
  "reopen.open": "Let them back in",
  "reopen.title": "Let {name} back in",
  "reopen.note": "They can use Eulen again at once. A renewal that was stopped stays stopped.",
  "reopen.submit": "Let them back in",
  "reopen.pending": "Opening",
  "reopen.done":
    "{name} can use Eulen again.{emailed, select, yes {} other { The email telling them may not have gone out.}}",
  "shut.telling": "saying",
  "shut.english": "In English",
  "shut.arabic": "In Arabic",
  "shut.englishMissing": "Write what they are told in English.",
  "shut.arabicMissing": "Write what they are told in Arabic.",
  "shut.language":
    "They are emailed these words in {language, select, ar {Arabic} other {English}}, and see them when they open Eulen. The reason below is only for the record.",

  "usage.title": "What is left of their plan's use",
  "usage.messages": "Messages",
  "usage.search": "Web searches",
  "usage.hours": "{what}, 5 hours",
  "usage.days": "{what}, 5 days",
  "usage.share": "{share, number, ::percent}",
  "usage.credits": "They also have {count, plural, one {# extra credit} other {# extra credits}}.",
  "usage.free.unused": "Their free answer is still to be used",
  "usage.free.used": "They have used their free answer",

  "picture.upload": "{name} has a picture they uploaded",
  "picture.provider": "{name} has the picture from the account they sign in with",
  "picture.none": "{name} has no picture",
  "picture.stopped": "{name} can't have a picture",
  "picture.failed": "Their picture didn't load",
  "picture.pending": "Changing",
  "picture.remove.open": "Remove it",
  "picture.remove.title": "Remove {name}'s picture",
  "picture.remove.note": "It disappears for everyone. They can add another.",
  "picture.remove.submit": "Remove the picture",
  "picture.remove.done": "{name}'s picture is gone.",
  "picture.suspend.open": "Stop pictures",
  "picture.suspend.title": "Stop {name} having a picture",
  "picture.suspend.note": "Any picture they have goes, and they can't add one until you allow it.",
  "picture.suspend.submit": "Stop pictures",
  "picture.suspend.done": "{name} can't have a picture now.",
  "picture.restore.open": "Allow pictures",
  "picture.restore.title": "Allow {name} a picture",
  "picture.restore.note": "They can add one again. The one that was removed does not come back.",
  "picture.restore.submit": "Allow pictures",
  "picture.restore.done": "{name} can have a picture again.",

  /* ---------- Institutions ---------- */

  "institutions.title": "Institutions",
  "institutions.loading": "Opening the institutions",
  "institutions.open": "Open an institution",
  "institutions.empty": "No institutions yet",
  "institutions.emptyNote": "Open one when its agreement is signed. You get a key for every seat.",
  "institutions.sum":
    "{taken, number} of {seats, number} seats taken across {institutions, plural, one {# institution} other {# institutions}}",
  "institutions.taken": "{taken, number} of {seats, number} on {plan}",
  "institutions.until": "Until {day}",
  "institutions.lapsed": "Lapsed: no new seats can be taken",
  "institutions.noTerm": "No end date",
  "hall.each": "Each mark is {count, number} seats.",

  "institution.loading": "Opening the institution",
  "institution.until": "{plan} for {seats, plural, one {# person} other {# people}}, until {day}",
  "institution.noTerm": "{plan} for {seats, plural, one {# person} other {# people}}",
  "institution.lapsed": "{plan} for {seats, plural, one {# person} other {# people}}, lapsed",

  "seats.taken": "{taken, number} of {seats, number} seats are taken",
  "seats.openNote": "{count, plural, one {# key is} other {# keys are}} still unused.",
  "seats.add.open": "Add seats",
  "seats.add.title": "Add seats to {name}",
  "seats.add.word": "add",
  "seats.add.count": "Seats to add",
  "seats.add.total": "That makes {count, number} in all.",
  "seats.add.submit": "{count, plural, =0 {Add seats} one {Add # seat} other {Add # seats}}",
  "seats.add.pending": "Adding",
  "seats.add.done": "{name} has more seats. Their keys are on the page.",
  "seats.add.noAnswer":
    "No answer came back, so they may or may not have been added. Send this again as it is: they can't be added twice.",
  "seats.add.already":
    "Nothing was added: {name} already has {count, number} seats. To add more on top of those, send this again.",
  "seats.lost":
    "{count, plural, one {# seat was added, but its key never arrived. Get a new one for it alone.} other {# seats were added, but their keys never arrived. Get new ones for them alone.}}",
  "seats.lost.open": "Get their keys",
  "seats.lost.title":
    "Get {count, plural, one {a key for the seat} other {keys for the # seats}} just added",
  "seats.lost.note":
    "They take the place of the ones that never arrived. Keys you have given out keep working.",
  "seats.lost.submit": "Get {count, plural, one {# key} other {# keys}}",
  "seats.keys.open": "Replace unused keys",
  "seats.keys.title": "Replace {count, plural, one {# unused key} other {# unused keys}}",
  "seats.keys.note":
    "{count, plural, one {The unused key stops} other {All # unused keys stop}} working at once, and you get new ones. Seats already taken are not touched.",
  "seats.keys.submit": "Replace {count, plural, one {# key} other {# keys}}",
  "seats.keys.pending": "Replacing",
  "seats.batch.label": "Whose keys",
  "seats.batch.all": "All of them",
  "seats.batch.first": "The first {count, number}",
  "seats.batch.added": "{count, number} added {when}",
  "seats.batch.title":
    "Replace the unused keys of {count, plural, one {# seat} other {these # seats}}",
  "seats.batch.note":
    "The seats among them that nobody has taken get new keys, and the old ones stop working at once. Every other key keeps working.",
  "seats.batch.submit": "Replace their keys",
  "seats.keys.done": "The new keys are on the page.",
  "seats.keys.none": "Nothing was replaced: none of those keys is still unused.",
  "seats.keys.noAnswer":
    "No answer came back, so the old keys may have stopped working already. Send this again to get keys that work.",

  "term.until": "Paid until {day}",
  "term.none": "No end date is recorded",
  "term.lapsed": "This institution has lapsed",
  "term.lapsedNote":
    "Unused keys can't be redeemed. People who already took a seat keep it to the end they were given.",
  "term.renew.open": "Renew",
  "term.renew.title": "Renew {name}",
  "term.renew.note": "Everyone with a seat keeps it to the new end.",
  "term.renew.noteLapsed": "It opens again, and everyone with a seat keeps it to the new end.",
  "term.renew.submit": "Renew",
  "term.renew.pending": "Renewing",
  "term.renew.done": "{name} is renewed.",
  "term.lapse.open": "Mark as lapsed",
  "term.lapse.title": "Mark {name} as lapsed",
  "term.lapse.note":
    "Unused keys stop working at once. People who already took a seat keep it for now.",
  "term.lapse.noteUntil":
    "Unused keys stop working at once. People who already took a seat keep it until {day}.",
  "term.lapse.submit": "Mark as lapsed",
  "term.lapse.pending": "Marking",
  "term.lapse.done": "{name} is marked as lapsed.",

  "admin.none": "Nobody at the institution looks after its seats",
  "admin.is": "{email} looks after the seats",
  "admin.gone": "{email} looked after the seats, but that account was deleted",
  "admin.note": "That person sees who holds each seat and how much it is used, in their own Eulen.",
  "admin.name.open": "Name someone",
  "admin.change.open": "Name someone else",
  "admin.name.title": "Who looks after {name}'s seats?",
  "admin.name.note": "They need an Eulen account already.",
  "admin.change.note":
    "They need an Eulen account already, and take over from the person there now.",
  "admin.name.word": "name",
  "admin.name.email": "The email address they sign in with",
  "admin.name.submit": "Name them",
  "admin.name.pending": "Naming",
  "admin.name.done": "{name}'s seats have someone to look after them.",

  "open.title": "Open an institution",
  "open.for": "for",
  "open.name": "The institution's name",
  "open.namePlaceholder": "University, school or company",
  "open.nameMissing": "Write the institution's name.",
  "open.with": "with",
  "open.seats": "Seats",
  "open.seatsUnit": "{count, plural, one {seat} other {seats}}",
  "open.seatsMissing": "Write how many seats.",
  "open.plan": "The plan every seat has",
  "open.until": "until",
  "open.paidThrough": "Last day paid for",
  "open.paidThroughMissing": "Choose the last day paid for.",
  "open.untilNote": "Every seat ends with {day}.",
  "open.at": "at",
  "open.stripe": "Invoiced through Stripe",
  "open.stripeCustomer": "Stripe customer",
  "open.stripeNote":
    "The customer whose invoice pays for the seats. Leave it empty if they pay another way.",
  "open.stripeWrong": "Write the customer's id from Stripe: cus_, then letters and numbers.",
  "open.submit": "Open it and get the keys",
  "open.pending": "Opening",
  "open.noAnswer":
    "No answer came back, so this may or may not have happened. Send it again as it is: it can't be opened twice.",
  "open.lost": "{name} is open, but its keys never arrived",
  "open.lostNote":
    "The answer carrying them was lost, and they can't be read again. Replace the unused keys on its page to get new ones.",
  "open.lostGo": "Go to {name}",

  "discount.reading": "Reading the price list",
  "discount.failed": "The price list didn't load.",
  "discount.none": "full price: this many seats carry no discount",
  "discount.schedule": "{share, number, ::percent .#} off, for this many seats",
  "discount.agreed": "Agreed discount",
  "discount.agreedNote":
    "Only if you agreed on more than {share, number, ::percent .#}. Left empty, that is what applies.",

  "keys.title": "{count, plural, one {# key, shown only now} other {# keys, shown only now}}",
  "keys.note":
    "Each one opens one seat, for whoever enters it first. Copy or save them before you leave: Eulen can't show them again.",
  "keys.list": "Activation keys",
  "keys.copy": "Copy all",
  "keys.copied": "Copied",
  "keys.copyFailed": "Your browser didn't let the page copy. Save them as a file instead.",
  "keys.save": "Save as a file",
  "keys.saved": "Saved",
  "keys.file": "{institution} keys.txt",
  "keys.done": "Done",
  "keys.leave.title": "Leave without the keys?",
  "keys.leave.note":
    "They haven't been copied or saved, and can't be shown again. You would have to replace them.",
  "keys.leave.confirm": "Leave them",
  "keys.leave.stay": "Stay here",

  /* ---------- Announcements ---------- */

  "notices.title": "Announcements",
  "notices.loading": "Opening the announcements",
  "notices.showing":
    "{count, plural, =0 {Nothing is showing in Eulen now} one {# announcement is showing in Eulen now} other {# announcements are showing in Eulen now}}",
  "notices.since": "{who} published it on {day}.",
  "publish.title": "Tell everyone something",
  "publish.note":
    "Everyone sees it when they next open Eulen, in their own language, until they close it or you take it down. It can't be edited once it is out.",
  "publish.en.title": "Title in English",
  "publish.en.titlePlaceholder": "Say it in one line",
  "publish.en.titleMissing": "Write the title in English.",
  "publish.en.body": "Description in English",
  "publish.en.bodyPlaceholder": "And, if it needs it, a sentence or two more.",
  "publish.en.bodyMissing": "The Arabic page has a description, so this one needs it too.",
  "publish.ar.title": "Title in Arabic",
  "publish.ar.titlePlaceholder": "قلها في سطر واحد",
  "publish.ar.titleMissing": "Write the title in Arabic.",
  "publish.ar.body": "Description in Arabic",
  "publish.ar.bodyPlaceholder": "وإن لزم الأمر، جملة أو جملتان أخريان.",
  "publish.ar.bodyMissing": "The English page has a description, so this one needs it too.",
  "publish.left":
    "{count, plural, =0 {No characters left} one {# character left} other {# characters left}}",
  "publish.submit": "Publish to everyone",
  "publish.pending": "Publishing",
  "publish.done": "Published. Everyone sees it when they next open Eulen.",
  "withdraw.open": "Take it down",
  "withdraw.title": "Take this announcement down",
  "withdraw.note": "Nobody sees it from now on. It can't be put back up, only written again.",
  "withdraw.submit": "Take it down",
  "withdraw.pending": "Taking it down",
  "withdraw.done": "“{title}” is down.",

  /* ---------- The record ---------- */

  "record.title": "What happened",
  "record.all": "Show all {count, number}",
  "record.opened": "The account was opened.",
  "record.deleted": "The account was deleted.",
  "record.plan.checkout": "They bought {plan}.",
  "record.plan.renewal": "Their {plan} plan renewed.",
  "record.plan.upgrade": "They moved up to {plan}.",
  "record.plan.downgrade": "They moved down to {plan}.",
  "record.plan.payment_failed": "A card payment for {plan} failed.",
  "record.plan.cancelled": "Their paid plan ended, leaving them on {plan}.",
  "record.plan.seat_redeemed": "They took an institution's seat, with {plan}.",
  "record.plan.seat_lapsed": "Their seat ran out.",
  "record.plan.seat_resumed": "Their seat came back, with {plan}.",
  "record.plan.seat_fallback": "Their seat ran out, and their own card took over for {plan}.",
  "record.plan.other": "Their plan changed to {plan}.",
  "record.grant.open": "{who} gave them {plan}, free, with no end date.",
  "record.grant.until": "{who} gave them {plan}, free, until {day}.",
  "record.grant.revoked": "{who} ended their free {plan}.",
  "record.grant.expired": "Their free {plan} ran out.",
  "record.grant.replaced": "Their free {plan} was replaced.",
  "record.renewalStopped": "{who} stopped their plan renewing.",
  "record.standing.suspended":
    "{who} suspended the account{emailed, select, yes { and they were emailed} other {. The email may not have gone out}}.",
  "record.standing.closed":
    "{who} closed the account{emailed, select, yes { and they were emailed} other {. The email may not have gone out}}.",
  "record.standing.reopened":
    "{who} let them back in{emailed, select, yes { and they were emailed} other {. The email may not have gone out}}.",
  "record.standing.told": "They were told: “{words}”",
  "record.picture.removed": "{who} removed their picture.",
  "record.picture.suspended": "{who} stopped them having a picture.",
  "record.picture.restored": "{who} allowed them a picture again.",
  "record.institution.provisioned":
    "{who} opened it with {seats, plural, one {# seat} other {# seats}}, until {day}.",
  "record.institution.lapsed": "{who} marked it as lapsed.",
  "record.institution.renewed": "{who} renewed it until {day}.",
  "record.institution.admin": "{who} put {email} in charge of its seats.",
  "record.institution.seats": "{who} added {seats, plural, one {# seat} other {# seats}}.",
  "record.institution.keys":
    "{who} replaced {seats, plural, one {# unused key} other {# unused keys}}.",
  "record.institution.paid": "Stripe reported invoice {invoice} paid.",
  "record.institution.paymentFailed": "Stripe reported that invoice {invoice} was not paid.",
  "record.institution.other": "Something else was recorded.",
  "record.notice.published": "{who} published “{title}”.",
  "record.notice.withdrawn": "{who} took down “{title}”.",
} as const satisfies Readonly<Record<string, string>>;

export type AdminMessageId = keyof typeof ADMIN_MESSAGES;
