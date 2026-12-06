import type { AgentKey } from "@/lib/db/schema";

/**
 * Who is on the team. This file has no server code in it, so pages and
 * client components can show the agents without pulling in their prompts or tools.
 */
export type RosterEntry = {
  key: AgentKey;
  name: { en: string; ar: string };
  role: { en: string; ar: string };
  /** Who the agent works for, which decides what it is allowed to do. */
  serves: "farmer" | "visitor";
};

export const ROSTER: Record<AgentKey, RosterEntry> = {
  majlis: {
    key: "majlis",
    name: { en: "Majlis", ar: "المجلس" },
    role: {
      en: "Listens to the farmer's voice notes, routes each job to the right agent, and answers him out loud.",
      ar: "يسمع رسائل المزارع الصوتية، ويوزّع كل مهمة على الوكيل المناسب، ويردّ عليه بصوت مسموع.",
    },
    serves: "farmer",
  },
  tajir: {
    key: "tajir",
    name: { en: "Tajir", ar: "التاجر" },
    role: {
      en: "Turns what the farmer says into listings: names, prices, stock, in Arabic and English.",
      ar: "يحوّل كلام المزارع إلى معروضات: الأسماء والأسعار والكميات، بالعربية والإنجليزية.",
    },
    serves: "farmer",
  },
  mandoob: {
    key: "mandoob",
    name: { en: "Mandoob", ar: "المندوب" },
    role: {
      en: "Watches every order and visit request, asks the farmer to accept it, and keeps the customer's order page true.",
      ar: "يتابع كل طلب وكل زيارة، ويسأل المزارع عن قبولها، ويُبقي صفحة طلب العميل صحيحة.",
    },
    serves: "farmer",
  },
  mawsim: {
    key: "mawsim",
    name: { en: "Mawsim", ar: "الموسم" },
    role: {
      en: "Keeps harvest news on the farm page and drafts the one message that brings past visitors back.",
      ar: "ينشر أخبار المحصول في صفحة المزرعة، ويجهّز الرسالة التي تعيد الزوار السابقين.",
    },
    serves: "farmer",
  },
  mudheef: {
    key: "mudheef",
    name: { en: "Mudheef", ar: "المضيّف" },
    role: {
      en: "Welcomes visitors on the farm page, answers in Arabic or English, and suggests a basket or a visit.",
      ar: "يرحّب بالزوار في صفحة المزرعة، ويجيب بالعربية أو الإنجليزية، ويقترح سلة أو زيارة.",
    },
    serves: "visitor",
  },
};

/** The order the team is shown in. */
export const AGENT_ORDER: AgentKey[] = ["majlis", "tajir", "mandoob", "mawsim", "mudheef"];
