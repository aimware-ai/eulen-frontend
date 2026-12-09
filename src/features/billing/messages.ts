import type { Locale } from "../../lib/i18n/locales";
import type { MessageId as AppMessageId } from "../../lib/i18n/messages";

/**
 * The plans pages' own words (22-plans-brief.md §9), in English and Arabic: Plans, Plan and usage and
 * their states. Kept apart from the app's catalog (`src/lib/i18n/messages.ts`) as the design playground's
 * are, so they load with these pages and not with the first page (FRONTEND_TECH_STACK.md §8.1 D). The
 * words the rest of the app shows about billing (the composer's block, the follower's toasts, the bar's
 * headings) stay in the app's catalog; these pages see both, merged at run time by `BillingI18n`. Nothing
 * here imports the app's catalog: a static import would draw it, and the message parser with it, into the
 * first page's script, where one long script costs the sign-in page its blocking-time budget (§8.1 B).
 */
const en = {
  "plans.lead.freeUsed": "You’ve used your free answer. Choose a plan to keep going.",
  "plans.lead.freeUnused": "You have one free answer. Here’s what each plan includes.",
  "plans.lead.paused": "Your {plan} plan is paused. Resume it to pick up where you left off.",
  "plans.lead.paying": "You’re on {plan}. To change your plan, open billing settings.",
  "plans.lead.institution":
    "You’re on {plan} through {institution}. A plan of your own replaces it while you pay for it, and your institution’s plan comes back when yours ends.",
  "plans.interval.label": "Billing period",
  "plans.interval.year": "Yearly",
  "plans.interval.month": "Monthly",
  "plans.price.year": "{amount} a year",
  "plans.price.month": "{amount} a month",
  "plans.daily": "About {daily} a day",
  "plans.choose": "Choose {plan}",
  "plans.resume": "Resume {plan}",
  "plans.current": "Your plan",
  "plans.notOffered.year": "Not available yearly right now.",
  "plans.notOffered.month": "Not available monthly right now.",
  "plans.payNote": "You’ll pay on a secure page, then come back here.",
  "plans.idleLine": "Idle includes one free answer, with the files it reads.",
  "plans.keyLink": "Have an activation key?",
  "plans.loading": "Loading plans",
  "plans.unavailable": "Plans can’t be bought right now. Try again later.",
  "plans.failed": "Plans couldn’t load.",
  "plans.offline": "You’re offline. Plans will appear when you’re back online.",
  "plans.cantConnect": "Can’t connect. Check your connection and try again.",
  "plans.refused.unavailable":
    "Payment isn’t available right now. Nothing was charged. Try again shortly.",
  "plans.refused.subscribed":
    "You already have a plan. Change it from billing settings. Nothing was charged.",
  "plans.includes": "What {plan} includes",
  "plans.row.messages": "Messages",
  "plans.row.webSearches": "Web searches",
  "plans.row.thinking": "Thinking",
  "plans.row.deepResearch": "Deep research",
  "plans.row.busy": "When it’s busy",
  "plans.row.cards": "Flashcards and quizzes",
  "plans.value.allowance.base": "{base}’s allowance",
  "plans.value.allowance.multiple": "{multiple, number}× {base}’s allowance",
  "plans.value.searches.base": "{base}’s web searches",
  "plans.value.searches.multiple": "{multiple, number}× {base}’s web searches",
  "plans.value.research.none": "Not included",
  "plans.value.cards.made": "Made from your material, or written by you",
  "plans.value.cards.written": "Written by you",
  "plans.value.research.runs":
    "{runs, plural, one {# run} other {# runs}} {days, plural, one {every day} other {every # days}}",
  "plans.value.research.full": "Within your allowance",
  "plans.value.busy.standard": "Your messages wait their turn",
  "plans.value.busy.priority": "Your messages go ahead of {base}’s",
  "plans.value.busy.highest": "Your messages go first",
  "plan.idle.unused": "You’re on Idle. You have one free answer.",
  "plan.idle.used": "You’re on Idle. You’ve used your free answer.",
  "plan.billed": "{interval, select, year {Billed yearly.} other {Billed monthly.}}",
  "plan.renews":
    "{interval, select, year {Billed yearly.} other {Billed monthly.}} Renews on {date}.",
  "plan.ends": "Ends on {date}. You keep it until then.",
  "plan.pastDue":
    "Your last payment didn’t go through. You keep {plan} while it’s tried again. Update your card in billing settings.",
  "plan.paused":
    "Your {plan} plan is paused. Everything you made is kept, and picks up where it left off when you resume.",
  "plan.institution": "{plan} through {institution}.",
  "plan.institution.until": "{plan} through {institution}. Paid through {date}.",
  "plan.seePlans": "See plans",
  "plan.allowance": "Allowance",
  "plan.pool.general": "Messages",
  "plan.pool.webSearch": "Web searches",
  "plan.window.hours": "{hours, plural, one {Last hour} other {Last # hours}}",
  "plan.window.days": "{days, plural, one {Last day} other {Last # days}}",
  "plan.credits": "Extra credits",
  "plan.credits.value": "{credits, plural, one {# credit} other {# credits}}",
  "plan.billing": "Billing settings",
  "plan.billing.line": "Change your plan, update your card, or cancel.",
  "plan.billing.open": "Open billing settings",
  "plan.institutionHeading": "Your institution",
  "plan.fallback.title": "Keep your plan with your own card",
  "plan.fallback.agree": "Agree and save a card",
  "plan.fallback.agreed": "Your card will keep {plan} if your institution’s plan isn’t renewed.",
  "plan.fallback.noCard": "You agreed, but no card is saved yet, so nothing will be charged.",
  "plan.fallback.saveCard": "Save a card",
  "plan.fallback.off": "Turn off",
  "plan.fallback.offDone": "Turned off. Nothing more is charged after any month already paid.",
  "plan.fallback.failed": "Couldn’t change this",
  "plan.key.disclosure": "Have an activation key?",
  "plan.key.label": "Activation key",
  "plan.key.hint": "From your institution",
  "plan.key.activate": "Activate",
  "plan.key.activating": "Activating…",
  "plan.key.empty": "Enter your activation key.",
  "plan.key.success": "You’re on {plan} through {institution}, paid through {date}.",
  "plan.key.invalid": "That key didn’t work. Check it with whoever gave it to you.",
  "plan.key.rateLimited":
    "Too many tries. Try again in {minutes, plural, one {# minute} other {# minutes}}.",
  "plan.key.cantConnect": "Can’t connect. Your key wasn’t used. Try again when you’re back online.",
  "plan.loading": "Loading your plan",
  "plan.failed": "Your plan couldn’t load.",
  "plan.offline": "You’re offline. Your plan will appear when you’re back online.",
  "billing.cardNotSaved": "No card was saved.",
  "billing.confirming": "Confirming your payment. You can keep using Eulen meanwhile.",
  "billing.slow":
    "Still confirming your payment. Your plan will update here as soon as it’s confirmed.",
  "billing.unconfirmed":
    "Your payment isn’t confirmed yet. If you were charged, your plan will update as soon as it is.",
} as const;

type BillingMessageId = keyof typeof en;

/** The Arabic catalog is typed against the English one, so a missing key fails the type check. */
const ar: Record<BillingMessageId, string> = {
  "plans.lead.freeUsed": "استخدمت إجابتك المجانية. اختر خطة لتتابع.",
  "plans.lead.freeUnused": "لديك إجابة مجانية واحدة. إليك ما تتضمنه كل خطة.",
  "plans.lead.paused": "خطة {plan} متوقفة مؤقتًا. استأنفها لتتابع من حيث توقفت.",
  "plans.lead.paying": "أنت على خطة {plan}. لتغيير خطتك، افتح إعدادات الفوترة.",
  "plans.lead.institution":
    "أنت على خطة {plan} عبر {institution}. إذا اشتركت في خطة خاصة بك، فإنها تحلّ محلها طوال مدة اشتراكك، وتعود خطة مؤسستك عند انتهاء خطتك.",
  "plans.interval.label": "مدة الفوترة",
  "plans.interval.year": "سنويًا",
  "plans.interval.month": "شهريًا",
  "plans.price.year": "{amount} في السنة",
  "plans.price.month": "{amount} في الشهر",
  "plans.daily": "نحو {daily} في اليوم",
  "plans.choose": "اختيار {plan}",
  "plans.resume": "استئناف {plan}",
  "plans.current": "خطتك",
  "plans.notOffered.year": "غير متاحة بالدفع السنوي حاليًا.",
  "plans.notOffered.month": "غير متاحة بالدفع الشهري حاليًا.",
  "plans.payNote": "ستدفع في صفحة آمنة، ثم تعود إلى هنا.",
  "plans.idleLine": "تتضمن خطة Idle إجابة مجانية واحدة، مع الملفات التي تقرؤها.",
  "plans.keyLink": "هل لديك مفتاح تفعيل؟",
  "plans.loading": "جارٍ تحميل الخطط",
  "plans.unavailable": "لا يمكن شراء الخطط حاليًا. حاول مرة أخرى لاحقًا.",
  "plans.failed": "تعذّر تحميل الخطط.",
  "plans.offline": "أنت غير متصل بالإنترنت. ستظهر الخطط عند عودة الاتصال.",
  "plans.cantConnect": "يتعذّر الاتصال. تحقّق من اتصالك وحاول مرة أخرى.",
  "plans.refused.unavailable": "الدفع غير متاح حاليًا. لم يُخصم أي مبلغ. حاول مرة أخرى بعد قليل.",
  "plans.refused.subscribed": "لديك خطة بالفعل. غيّرها من إعدادات الفوترة. لم يُخصم أي مبلغ.",
  "plans.includes": "ما تتضمنه خطة {plan}",
  "plans.row.messages": "الرسائل",
  "plans.row.webSearches": "عمليات البحث على الويب",
  "plans.row.thinking": "التفكير",
  "plans.row.deepResearch": "البحث المعمّق",
  "plans.row.busy": "عند الازدحام",
  "plans.row.cards": "البطاقات والاختبارات",
  "plans.value.allowance.base": "رصيد خطة {base}",
  "plans.value.allowance.multiple":
    "{multiple, plural, one {مثل رصيد خطة {base}} two {ضعف رصيد خطة {base}} few {# أضعاف رصيد خطة {base}} many {# ضعفًا من رصيد خطة {base}} other {# ضعف رصيد خطة {base}}}",
  "plans.value.searches.base": "عمليات بحث خطة {base} على الويب",
  "plans.value.searches.multiple":
    "{multiple, plural, one {مثل عمليات بحث خطة {base} على الويب} two {ضعف عمليات بحث خطة {base} على الويب} few {# أضعاف عمليات بحث خطة {base} على الويب} many {# ضعفًا من عمليات بحث خطة {base} على الويب} other {# ضعف عمليات بحث خطة {base} على الويب}}",
  "plans.value.research.none": "غير مشمول",
  "plans.value.cards.made": "تُصنع من موادك، أو تكتبها بنفسك",
  "plans.value.cards.written": "تكتبها بنفسك",
  "plans.value.research.runs":
    "{runs, plural, one {عملية واحدة} two {عمليتان} few {# عمليات} many {# عملية} other {# عملية}} كل {days, plural, one {يوم} two {يومين} few {# أيام} many {# يومًا} other {# يوم}}",
  "plans.value.research.full": "ضمن رصيدك",
  "plans.value.busy.standard": "تنتظر رسائلك دورها",
  "plans.value.busy.priority": "تتقدّم رسائلك على رسائل خطة {base}",
  "plans.value.busy.highest": "تأتي رسائلك أولًا",
  "plan.idle.unused": "أنت على خطة Idle. لديك إجابة مجانية واحدة.",
  "plan.idle.used": "أنت على خطة Idle. استخدمت إجابتك المجانية.",
  "plan.billed": "{interval, select, year {تُدفع سنويًا.} other {تُدفع شهريًا.}}",
  "plan.renews": "{interval, select, year {تُدفع سنويًا.} other {تُدفع شهريًا.}} تتجدّد في {date}.",
  "plan.ends": "تنتهي في {date}، وتبقى لك حتى ذلك اليوم.",
  "plan.pastDue":
    "لم تنجح عملية الدفع الأخيرة. تبقى على خطة {plan} أثناء إعادة المحاولة. حدّث بطاقتك من إعدادات الفوترة.",
  "plan.paused":
    "خطة {plan} متوقفة مؤقتًا. كل ما أنشأته محفوظ، ويُستأنف من حيث توقف عند استئناف الخطة.",
  "plan.institution": "خطة {plan} عبر {institution}.",
  "plan.institution.until": "خطة {plan} عبر {institution}. مدفوعة حتى {date}.",
  "plan.seePlans": "عرض الخطط",
  "plan.allowance": "الرصيد",
  "plan.pool.general": "الرسائل",
  "plan.pool.webSearch": "عمليات البحث على الويب",
  "plan.window.hours":
    "{hours, plural, one {آخر ساعة} two {آخر ساعتين} few {آخر # ساعات} many {آخر # ساعة} other {آخر # ساعة}}",
  "plan.window.days":
    "{days, plural, one {آخر يوم} two {آخر يومين} few {آخر # أيام} many {آخر # يومًا} other {آخر # يوم}}",
  "plan.credits": "الأرصدة الإضافية",
  "plan.credits.value":
    "{credits, plural, zero {لا أرصدة} one {رصيد واحد} two {رصيدان} few {# أرصدة} many {# رصيدًا} other {# رصيد}}",
  "plan.billing": "إعدادات الفوترة",
  "plan.billing.line": "غيّر خطتك، أو حدّث بطاقتك، أو ألغِ الاشتراك.",
  "plan.billing.open": "فتح إعدادات الفوترة",
  "plan.institutionHeading": "مؤسستك",
  "plan.fallback.title": "احتفظ بخطتك ببطاقتك الخاصة",
  "plan.fallback.agree": "الموافقة وحفظ بطاقة",
  "plan.fallback.agreed": "ستُبقي بطاقتك خطة {plan} إذا لم يُجدَّد اشتراكك عبر مؤسستك.",
  "plan.fallback.noCard": "وافقت، لكن لم تُحفظ أي بطاقة بعد، لذا لن يُخصم أي مبلغ.",
  "plan.fallback.saveCard": "حفظ بطاقة",
  "plan.fallback.off": "إيقاف",
  "plan.fallback.offDone": "أُوقف. لن يُخصم أي مبلغ بعد أي شهر مدفوع مسبقًا.",
  "plan.fallback.failed": "تعذّر تغيير هذا",
  "plan.key.disclosure": "هل لديك مفتاح تفعيل؟",
  "plan.key.label": "مفتاح التفعيل",
  "plan.key.hint": "من مؤسستك",
  "plan.key.activate": "تفعيل",
  "plan.key.activating": "جارٍ التفعيل…",
  "plan.key.empty": "أدخل مفتاح التفعيل.",
  "plan.key.success": "أصبحت على خطة {plan} عبر {institution}، مدفوعة حتى {date}.",
  "plan.key.invalid": "لم ينجح هذا المفتاح. راجِعه مع الجهة التي زوّدتك به.",
  "plan.key.rateLimited":
    "محاولات كثيرة. حاول مرة أخرى بعد {minutes, plural, one {دقيقة واحدة} two {دقيقتين} few {# دقائق} many {# دقيقة} other {# دقيقة}}.",
  "plan.key.cantConnect": "يتعذّر الاتصال. لم يُستخدم مفتاحك. حاول مرة أخرى عند عودة الاتصال.",
  "plan.loading": "جارٍ تحميل خطتك",
  "plan.failed": "تعذّر تحميل خطتك.",
  "plan.offline": "أنت غير متصل بالإنترنت. ستظهر خطتك عند عودة الاتصال.",
  "billing.cardNotSaved": "لم تُحفظ أي بطاقة.",
  "billing.confirming": "جارٍ تأكيد الدفع. يمكنك متابعة استخدام Eulen في هذه الأثناء.",
  "billing.slow": "ما زال تأكيد الدفع جاريًا. ستتحدّث خطتك هنا فور تأكيده.",
  "billing.unconfirmed": "لم يُؤكَّد الدفع بعد. إذا خُصم المبلغ، ستتحدّث خطتك فور تأكيده.",
};

/** Any message the plans pages can show: the app's and their own. */
export type MessageId = AppMessageId | BillingMessageId;

/** The plans pages' own words, merged over the app's by `BillingI18n`. */
export const BILLING_MESSAGES: Record<Locale, Record<BillingMessageId, string>> = { en, ar };
