import type { QuestionsWords } from "../components/home/words";
import type { SiteLocale } from "../locales";

/*
 * Pricing's own words (docs/design/50-site-pricing.md §3): approved by the founders on 2026-12-26, from
 * their answers of 2026-12-21. Eulen speaks in its first person (38-site-structure.md Q3). Prices,
 * periods, plan names, "Choose {plan}", a period not on offer and Idle's free answer are the app's own
 * words (src/features/billing/messages.ts), so the site and the app say them alike; these are the rest.
 * No offer, urgency or savings line (22-plans-brief.md P7).
 */

export const PRICING_MESSAGES: Record<SiteLocale, Record<string, string>> = {
  en: {
    "site.pricing.heading": "Plans and prices",
    "site.pricing.lead.marked": "Start free",
    "site.pricing.lead.after": ", and choose a plan when you want more of me.",
    "site.pricing.plans": "Plans",
    "site.pricing.currency":
      "{currency, select, USD {Prices are in US dollars.} other {Prices are in {currency}.}}",
    "site.pricing.free": "Free",
    "site.pricing.startFree": "Start free",
    "site.pricing.adds": "Everything in {plan}, and:",
    "site.pricing.includes": "{plan} includes:",
    "site.pricing.noCard": "No card needed",
    "site.pricing.perMonth": "About {monthly} a month",
    "site.pricing.seeOther":
      "{interval, select, year {See its yearly price} other {See its monthly price}}",
    "site.pricing.loading": "Loading prices",
    "site.pricing.ready": "Prices loaded",
    "site.pricing.failed": "Prices can't be shown right now.",
    "site.pricing.offline":
      "You're offline. Prices need a connection, and will load once you're back.",
    "site.pricing.tryAgain": "Try again",
    "site.pricing.unpriced": "Paid plans aren't on sale right now. You can still start free.",
    "site.pricing.noScript": "Prices load with the page's scripts, which aren't running here.",
    "site.pricing.payNote": "You pay on a secure page, then come straight back to me.",
    "site.pricing.key": "Have an activation key?",
    "site.pricing.institutions": "Buying for your students?",
    "site.pricing.compare": "Every plan, side by side",
    "site.pricing.comparePlan": "Plan",
    "site.pricing.compareLoading": "The comparison appears with the prices.",
  },
  ar: {
    "site.pricing.heading": "الخطط والأسعار",
    "site.pricing.lead.marked": "ابدأ مجانًا",
    "site.pricing.lead.after": "، واختر خطة حين تريد المزيد مني.",
    "site.pricing.plans": "الخطط",
    "site.pricing.currency":
      "{currency, select, USD {الأسعار بالدولار الأمريكي.} other {الأسعار بعملة {currency}.}}",
    "site.pricing.free": "مجانية",
    "site.pricing.startFree": "ابدأ مجانًا",
    "site.pricing.adds": "كل ما في {plan}، ومعه:",
    "site.pricing.includes": "تتضمن {plan}:",
    "site.pricing.noCard": "دون بطاقة",
    "site.pricing.perMonth": "نحو {monthly} في الشهر",
    "site.pricing.seeOther":
      "{interval, select, year {اطّلع على سعرها السنوي} other {اطّلع على سعرها الشهري}}",
    "site.pricing.loading": "جارٍ تحميل الأسعار",
    "site.pricing.ready": "تم تحميل الأسعار",
    "site.pricing.failed": "لا يمكن عرض الأسعار الآن.",
    "site.pricing.offline": "أنت غير متصل. تحتاج الأسعار إلى اتصال، وستظهر حين تعود.",
    "site.pricing.tryAgain": "حاول مرة أخرى",
    "site.pricing.unpriced": "الخطط المدفوعة غير متاحة للشراء الآن. ما زال بإمكانك أن تبدأ مجانًا.",
    "site.pricing.noScript": "تظهر الأسعار مع نصوص الصفحة البرمجية، وهي لا تعمل هنا.",
    "site.pricing.payNote": "تدفع في صفحة آمنة، ثم تعود إليّ مباشرة.",
    "site.pricing.key": "لديك مفتاح تفعيل؟",
    "site.pricing.institutions": "تشتري لطلابك؟",
    "site.pricing.compare": "كل الخطط جنبًا إلى جنب",
    "site.pricing.comparePlan": "الخطة",
    "site.pricing.compareLoading": "تظهر المقارنة مع الأسعار.",
  },
};

/** Questions about paying, answered as the backend and the founders' decisions have it. */
export const PRICING_QUESTIONS: Record<SiteLocale, QuestionsWords> = {
  en: {
    heading: "Questions about paying",
    items: [
      {
        question: "Can I cancel? What happens to my work?",
        answer:
          "Yes, any time, from billing settings. Your plan runs to the end of the period you paid for and isn't charged again. Everything you made stays yours.",
      },
      {
        question: "Can I change my plan or billing period?",
        answer:
          "Yes. Billing settings let you change your plan or period, update your card, or cancel.",
      },
      {
        question: "Are payments refunded?",
        answer:
          "When you cancel, your plan runs to the end of the period you paid for, and isn't charged again. Payments aren't refunded.",
      },
      {
        question: "What if a payment doesn't go through?",
        answer:
          "You keep your plan while it's tried again. If it still doesn't go through, your plan pauses. Everything you made is kept, and picks up where it left off when you resume.",
      },
      {
        question: "What happens when I reach a limit?",
        answer:
          "I tell you when you can go on. I may also offer you extra credits then, with their price shown before you pay.",
      },
      {
        question: "What currency are prices in?",
        answer: "US dollars.",
      },
      {
        question: "My university gave me a plan. What do I do?",
        answer:
          "Open the key link you were given, or sign in and enter your activation key. Your plan starts right away.",
      },
    ],
  },
  ar: {
    heading: "أسئلة عن الدفع",
    items: [
      {
        question: "هل يمكنني الإلغاء؟ وماذا يحدث لعملي؟",
        answer:
          "نعم، في أي وقت، من إعدادات الفوترة. تستمر خطتك حتى نهاية المدة التي دفعت ثمنها، ولا تُحاسَب مرة أخرى. ويبقى كل ما صنعته لك.",
      },
      {
        question: "هل يمكنني تغيير خطتي أو مدة الفوترة؟",
        answer: "نعم. تتيح لك إعدادات الفوترة تغيير خطتك أو مدتها، وتحديث بطاقتك، أو الإلغاء.",
      },
      {
        question: "هل تُستردّ المدفوعات؟",
        answer:
          "حين تلغي، تستمر خطتك حتى نهاية المدة التي دفعت ثمنها، ولا تُحاسَب مرة أخرى. ولا تُستردّ المدفوعات.",
      },
      {
        question: "ماذا لو لم تنجح عملية دفع؟",
        answer:
          "تبقى خطتك معك بينما تُعاد المحاولة. وإن لم تنجح، تتوقف خطتك مؤقتًا، ويُحفظ كل ما صنعته، ويعود من حيث توقف حين تستأنفها.",
      },
      {
        question: "ماذا يحدث حين أبلغ حدًّا؟",
        answer: "أخبرك متى يمكنك المتابعة. وقد أعرض عليك حينها رصيدًا إضافيًا، مع سعره قبل أن تدفع.",
      },
      {
        question: "بأي عملة الأسعار؟",
        answer: "بالدولار الأمريكي.",
      },
      {
        question: "منحتني جامعتي خطة. ماذا أفعل؟",
        answer:
          "افتح رابط المفتاح الذي أُعطي لك، أو سجّل الدخول وأدخل مفتاح التفعيل. تبدأ خطتك فورًا.",
      },
    ],
  },
};
