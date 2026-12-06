/**
 * Date varieties grown in the UAE and commonly sold in Liwa.
 * Notes are kept short and modest: the farmer's own words always win.
 */
export type DateStage = "khalal" | "rutab" | "tamr";

export type DateVariety = {
  key: string;
  nameEn: string;
  nameAr: string;
  /** Other spellings a farmer or a transcriber may use. */
  aliases: string[];
  noteEn: string;
  noteAr: string;
  /** Colour of the ripe fruit, used for product art. */
  color: string;
};

export const DATE_VARIETIES: DateVariety[] = [
  {
    key: "khalas",
    nameEn: "Khalas",
    nameAr: "خلاص",
    aliases: ["khlas", "kholas", "خلاص", "الخلاص"],
    noteEn: "Soft and caramel-sweet. The one most families ask for.",
    noteAr: "طري بطعم الكراميل، وأكثر ما تطلبه البيوت.",
    color: "#b5651d",
  },
  {
    key: "dabbas",
    nameEn: "Dabbas",
    nameAr: "دبّاس",
    aliases: ["dabas", "dabbas", "دباس", "الدباس", "دبّاس"],
    noteEn: "Small and honeyed. A Liwa favourite.",
    noteAr: "صغير الحبة بحلاوة العسل، ومن أشهر تمور ليوا.",
    color: "#8a4b1e",
  },
  {
    key: "lulu",
    nameEn: "Lulu",
    nameAr: "لولو",
    aliases: ["lolo", "loulou", "لولو", "اللولو"],
    noteEn: "Small, round and mild.",
    noteAr: "حبة صغيرة مدوّرة بحلاوة خفيفة.",
    color: "#9c5a22",
  },
  {
    key: "fardh",
    nameEn: "Fardh",
    nameAr: "فرض",
    aliases: ["fard", "fardh", "فرض", "الفرض"],
    noteEn: "Dark and firm, less sweet. Keeps well.",
    noteAr: "داكن ومتماسك وأقل حلاوة، ويتحمّل التخزين.",
    color: "#4a2412",
  },
  {
    key: "khenaizi",
    nameEn: "Khenaizi",
    nameAr: "خنيزي",
    aliases: ["khunaizi", "khneizi", "خنيزي", "الخنيزي"],
    noteEn: "Deep red when fresh, rich when dried.",
    noteAr: "أحمر غامق وهو رطب، وغنيّ الطعم وهو تمر.",
    color: "#6b1f1a",
  },
  {
    key: "bu_maan",
    nameEn: "Bu Maan",
    nameAr: "بومعان",
    aliases: ["bumaan", "bu ma'an", "boumaan", "بومعان", "بو معان"],
    noteEn: "Large and golden, best as rutab.",
    noteAr: "حبة كبيرة ذهبية، وأطيب ما تكون رطباً.",
    color: "#c98a2b",
  },
  {
    key: "shishi",
    nameEn: "Shishi",
    nameAr: "شيشي",
    aliases: ["sheeshi", "shishi", "شيشي", "الشيشي"],
    noteEn: "Soft, with a two-tone skin.",
    noteAr: "طري بقشرة من لونين.",
    color: "#a8642a",
  },
  {
    key: "barhi",
    nameEn: "Barhi",
    nameAr: "برحي",
    aliases: ["barhee", "berhi", "برحي", "البرحي"],
    noteEn: "Eaten yellow and crunchy early in the season.",
    noteAr: "يؤكل أصفر مقرمشاً في أول الموسم.",
    color: "#e0a52e",
  },
  {
    key: "sukkari",
    nameEn: "Sukkari",
    nameAr: "سكّري",
    aliases: ["sukari", "sukkary", "سكري", "السكري", "سكّري"],
    noteEn: "Very sweet, melts in the mouth.",
    noteAr: "شديد الحلاوة ويذوب في الفم.",
    color: "#c9932f",
  },
  {
    key: "medjool",
    nameEn: "Medjool",
    nameAr: "مجدول",
    aliases: ["majdool", "medjoul", "majhool", "مجدول", "مجهول", "المجدول"],
    noteEn: "Large and soft, a gift-box date.",
    noteAr: "كبير وطري، ويليق بعلب الهدايا.",
    color: "#5c2f17",
  },
  {
    key: "naghal",
    nameEn: "Naghal",
    nameAr: "نغال",
    aliases: ["nagal", "naghal", "نغال", "النغال"],
    noteEn: "One of the first to ripen each summer.",
    noteAr: "من أوائل ما ينضج كل صيف.",
    color: "#b9772a",
  },
];

const byKey = new Map(DATE_VARIETIES.map((variety) => [variety.key, variety]));

export function getVariety(key: string | null | undefined): DateVariety | undefined {
  return key ? byKey.get(key) : undefined;
}

function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    // Strip Arabic diacritics and the tatweel so "دبّاس" matches "دباس".
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Find a variety from free text in either language. Returns undefined if unsure. */
export function matchVariety(text: string): DateVariety | undefined {
  const haystack = ` ${normalise(text)} `;
  for (const variety of DATE_VARIETIES) {
    const names = [variety.key.replace("_", " "), variety.nameEn, variety.nameAr, ...variety.aliases];
    for (const name of names) {
      const needle = normalise(name);
      if (needle && haystack.includes(` ${needle} `)) return variety;
    }
  }
  return undefined;
}

export const STAGE_LABELS: Record<DateStage, { en: string; ar: string; noteEn: string; noteAr: string }> = {
  khalal: {
    en: "Khalal",
    ar: "خلال",
    noteEn: "Crunchy and fresh, early summer.",
    noteAr: "مقرمش وطازج، في أول الصيف.",
  },
  rutab: {
    en: "Rutab",
    ar: "رطب",
    noteEn: "Soft and fresh from the palm, summer only.",
    noteAr: "طري من النخلة مباشرة، في الصيف فقط.",
  },
  tamr: {
    en: "Tamr",
    ar: "تمر",
    noteEn: "Dried on the farm, keeps all year.",
    noteAr: "مجفّف في المزرعة، ويبقى طوال السنة.",
  },
};
